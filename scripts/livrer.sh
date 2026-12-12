#!/usr/bin/env bash
# Livraison d'un lot, de bout en bout, dans l'ordre figé (docs/architecture.md §11) :
#   1. dépôt propre (le code et ses tests sont déjà enregistrés dans git)
#   2. compilation de l'interface (public/ doit rester identique à ce qui est enregistré)
#   3. tous les tests (PHP, puis interface)
#   4. archives ZIP + empreintes (scripts/construire-archive.sh)
#   5. chiffres réels écrits dans docs/avancement/chiffres-vX.Y.Z.md, repris dans le point d'avancement
#      entre les repères <!-- CHIFFRES:DEBUT/FIN --> et <!-- EMPREINTES:DEBUT/FIN --> (aucune recopie à la main),
#      puis enregistrement de ces seuls fichiers de documentation dans git
#   6. contrôle final (scripts/controle-livraison.sh)
# S'arrête à la première erreur. Ne touche jamais au code après les tests : si la revue demande un
# correctif du code ou d'un fichier livré, on le laisse non enregistré et on lance
# bash scripts/livrer.sh --corriger docs/avancement/lot-N.md "fix: …" (le hook refuse tout autre commit qui les touche).
# Usage : bash scripts/livrer.sh docs/avancement/lot-N.md
#
# Mode correctif : bash scripts/livrer.sh --corriger docs/avancement/lot-N.md "fix: message du commit"
#   Pour un correctif de revue (frontend/src/, src/, tests, public/) laissé NON enregistré dans le dossier
#   de travail. Même enchaînement (compilation, tests, archives, chiffres), puis UN SEUL commit qui contient
#   le correctif, public/ recompilé et les chiffres. C'est le seul chemin autorisé pour modifier
#   frontend/src/, src/ et tout fichier livré (scripts/fichiers-livres.txt, INSTALLATION.md compris) : .githooks/pre-commit refuse tout autre commit qui les touche.
set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RACINE"
CORRIGER=0
if [ "${1:-}" = "--corriger" ]; then CORRIGER=1; shift; fi
DOC="${1:-}"
MESSAGE="${2:-}"
if [ "$CORRIGER" = 1 ]; then RELANCE="bash scripts/livrer.sh --corriger $DOC \"fix: …\""; else RELANCE="bash scripts/livrer.sh $DOC"; fi
erreur() {
    echo "ERREUR : $*" >&2
    if [ "$CORRIGER" = 1 ]; then echo "Correctif interrompu : rien n'a été enregistré. Corrige dans le dossier de travail, puis relance $RELANCE" >&2
    else echo "Livraison interrompue : corrige, enregistre dans git, puis relance $RELANCE" >&2; fi
    exit 1
}
etape()  { echo; echo "==> [$1/6] $2"; }

[ -f "$DOC" ] || { echo "Usage : bash scripts/livrer.sh [--corriger] docs/avancement/lot-N.md [\"fix: message\"]" >&2; exit 2; }
if [ "$CORRIGER" = 1 ]; then
    [ -n "$MESSAGE" ] || { echo "Usage : bash scripts/livrer.sh --corriger docs/avancement/lot-N.md \"fix: message du commit\"" >&2; exit 2; }
    [[ "$MESSAGE" =~ ^(fix|docs|test|refactor|perf|style|build|chore):\  ]] || { echo "Le message doit commencer par « fix: », « docs: », « test: », etc." >&2; exit 2; }
elif [ "$#" -gt 1 ]; then
    echo "Un message de commit n'a de sens qu'avec --corriger." >&2; exit 2
fi
for repere in CHIFFRES EMPREINTES; do
    grep -q "<!-- $repere:DEBUT -->" "$DOC" && grep -q "<!-- $repere:FIN -->" "$DOC" \
        || erreur "$DOC n'a pas les repères <!-- $repere:DEBUT --> et <!-- $repere:FIN --> (voir docs/architecture.md §11)"
done
for outil in git php composer node npm unzip sha256sum; do
    command -v "$outil" >/dev/null || erreur "outil manquant : $outil"
done
VERSION="$(tr -d '[:space:]' < VERSION)"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || erreur "VERSION invalide : « $VERSION »"
NOM="discord-webhook-messages-v$VERSION"
CHIFFRES="docs/avancement/chiffres-v$VERSION.md"

# --- 1. Dépôt propre ---------------------------------------------------------
if [ "$CORRIGER" = 1 ]; then
    etape 1 "Correctif non enregistré présent, index vide"
    [ -n "$(git status --porcelain)" ] || erreur "aucun changement à livrer : le mode --corriger sert à enregistrer un correctif, en un seul commit"
    [ -z "$(git diff --cached --name-only)" ] || erreur "des fichiers sont déjà indexés (git add) : annule avec git restore --staged . ; le script fait l'ajout lui-même"
else
    etape 1 "Dépôt propre"
    [ -z "$(git status --porcelain)" ] || { git status --short >&2; erreur "changements non enregistrés : le code (et public/) doivent être dans git avant de livrer (ou utilise --corriger)"; }
fi
# Empreinte de l'état du dossier de travail : ne doit plus bouger après la compilation (sauf public/, étape 2)
etat() { { git status --porcelain; git diff HEAD; git ls-files --others --exclude-standard -z | xargs -0 -r sha256sum; } | sha256sum | cut -d' ' -f1; }

# --- 2. Compilation ----------------------------------------------------------
etape 2 "Compilation de l'interface"
(cd frontend && npm ci --no-audit --no-fund && npm run build)
if [ "$CORRIGER" = 0 ]; then
    [ -z "$(git status --porcelain -- public)" ] || { git status --short -- public >&2; erreur "public/ n'était pas à jour : la compilation a changé des fichiers (à valider dans git, puis relancer)"; }
fi
ETAT_COMPILE="$(etat)"

# --- 3. Tests ----------------------------------------------------------------
etape 3 "Tous les tests"
php_sortie="$(php tests/run.php 2>&1)" || { echo "$php_sortie" | tail -30 >&2; erreur "des tests du site échouent"; }
echo "$php_sortie" | tail -1
php_ligne="$(tail -1 <<<"$php_sortie")"
[[ "$php_ligne" =~ ^([0-9]+)\ réussi\(s\),\ ([0-9]+)\ échec\(s\),\ ([0-9]+)\ ignoré\(s\)$ ]] || erreur "résultat des tests du site illisible : $php_ligne"
p_ok="${BASH_REMATCH[1]}"; p_ko="${BASH_REMATCH[2]}"; p_ig="${BASH_REMATCH[3]}"
[ "$p_ko" = 0 ] || erreur "des tests du site échouent : $php_ligne"
php_version="$(php -r 'echo PHP_VERSION;')"

js_sortie="$(cd frontend && npm test 2>&1)" || { echo "$js_sortie" | tail -40 >&2; erreur "des tests de l'interface échouent"; }
js_sortie="$(sed 's/\x1b\[[0-9;]*m//g' <<<"$js_sortie")"
js_tests_ligne="$(grep -E '^\s*Tests\s' <<<"$js_sortie" | head -1)"
js_fich_ligne="$(grep -E '^\s*Test Files\s' <<<"$js_sortie" | head -1)"
j_ok="$(grep -oE '[0-9]+ passed' <<<"$js_tests_ligne" | grep -oE '[0-9]+' | head -1 || true)"
j_ko="$(grep -oE '[0-9]+ failed' <<<"$js_tests_ligne" | grep -oE '[0-9]+' | head -1 || true)"
j_ig="$(awk '{for (i = 2; i <= NF; i++) if ($i == "skipped" || $i == "todo") s += $(i-1)} END {print s+0}' <<<"$js_tests_ligne")"
j_fich="$(grep -oE '[0-9]+ passed' <<<"$js_fich_ligne" | grep -oE '[0-9]+' | head -1 || true)"
[ -n "$j_ok" ] && [ -n "$j_fich" ] || erreur "résultat des tests de l'interface illisible"
[ -z "$j_ko" ] || erreur "des tests de l'interface échouent : $js_tests_ligne"
j_ig="${j_ig:-0}"
echo "$js_tests_ligne"

# --- 4. Archives et empreintes -----------------------------------------------
etape 4 "Archives ZIP et empreintes"
bash scripts/construire-archive.sh
# construire-archive.sh recompile : le dossier de travail doit être strictement le même qu'après l'étape 2
if [ "$CORRIGER" = 1 ]; then
    [ "$(etat)" = "$ETAT_COMPILE" ] || erreur "le dossier de travail a changé pendant les tests ou la construction des archives"
else
    [ -z "$(git status --porcelain)" ] || { git status --short >&2; erreur "le dépôt a changé pendant la construction des archives"; }
fi

# --- 5. Chiffres réels -> fichier -> point d'avancement ----------------------
etape 5 "Chiffres réels dans $CHIFFRES et $DOC"
COMPLET="dist/$NOM.zip"; MAJ="dist/$NOM-mise-a-jour.zip"
for z in "$COMPLET" "$MAJ"; do
    [ -f "$z" ] && [ -f "$z.sha256" ] || erreur "$z ou son .sha256 manque"
    [ "$(sha256sum "$z" | cut -d' ' -f1)" = "$(cut -d' ' -f1 < "$z.sha256")" ] || erreur "$z.sha256 ne correspond pas au ZIP"
done
h_complet="$(sha256sum "$COMPLET" | cut -d' ' -f1)"; t_complet="$(stat -c %s "$COMPLET")"
h_maj="$(sha256sum "$MAJ" | cut -d' ' -f1)"; t_maj="$(stat -c %s "$MAJ")"

bloc_chiffres="### Tests automatiques (résultats réels, après la dernière construction)

- **Site (PHP $php_version)** : $p_ok réussis, $p_ko échec, $p_ig ignorés. Les ignorés sont les scénarios qui demandent une vraie base MariaDB : l'atelier n'en a pas.
- **Interface (tests automatiques)** : $j_ok réussis, ${j_ko:-0} échec, $j_ig ignoré ($j_fich fichiers de tests).

### Empreintes des archives (SHA-256)

- Installation complète : \`$NOM.zip\` ($t_complet octets)
  - \`$h_complet\`
- Mise à jour : \`$NOM-mise-a-jour.zip\` ($t_maj octets)
  - \`$h_maj\`

Les fichiers \`.sha256\` correspondants sont dans \`dist/\` (non suivi par git)."
bloc_empreintes="- Installation complète : \`$NOM.zip\` (empreinte : \`…zip.sha256\`)
  - \`$h_complet\`
- Mise à jour : \`$NOM-mise-a-jour.zip\`
  - \`$h_maj\`"

{
    echo "# Chiffres réels de la livraison v$VERSION"
    echo
    echo "*Fichier écrit automatiquement par \`scripts/livrer.sh\` (ne pas modifier à la main). Repris dans \`$DOC\`.*"
    echo
    echo "$bloc_chiffres"
    echo
    echo "## Empreintes seules (section « Comment tester »)"
    echo
    echo "$bloc_empreintes"
} > "$CHIFFRES"

CHIFFRES_BLOC="$bloc_chiffres" EMPREINTES_BLOC="$bloc_empreintes" php -r '
$doc = $argv[1]; $t = file_get_contents($doc);
foreach (["CHIFFRES" => "CHIFFRES_BLOC", "EMPREINTES" => "EMPREINTES_BLOC"] as $nom => $var) {
    $re = "/<!-- $nom:DEBUT -->.*?<!-- $nom:FIN -->/s";
    $rempl = "<!-- $nom:DEBUT -->\n" . getenv($var) . "\n<!-- $nom:FIN -->";
    $t = preg_replace_callback($re, fn() => $rempl, $t, -1, $n);
    if ($n < 1) { fwrite(STDERR, "repère $nom introuvable\n"); exit(1); }
}
file_put_contents($doc, $t);
' "$DOC" || erreur "remplacement des chiffres dans $DOC impossible"

if [ "$CORRIGER" = 1 ]; then
    # Un seul commit : le correctif, public/ recompilé et les chiffres. LIVRER_CORRIGER=1 est lu par .githooks/pre-commit.
    git add -A
    LIVRER_CORRIGER=1 git commit -q -m "$MESSAGE

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
    echo "Correctif, public/ et chiffres enregistrés en un seul commit."
# Seuls les fichiers de documentation changent : les archives (sans docs/) ne bougent pas.
elif [ -n "$(git status --porcelain)" ]; then
    autres="$(git status --porcelain | grep -v -E " ($CHIFFRES|$DOC)\$" || true)"
    [ -z "$autres" ] || { echo "$autres" >&2; erreur "autres fichiers modifiés que les chiffres : le code ne doit pas bouger après les tests"; }
    git add -- "$CHIFFRES" "$DOC"
    git commit -q -m "docs: chiffres réels de la livraison v$VERSION écrits par livrer.sh (tests, empreintes, tailles)

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
    echo "Chiffres enregistrés dans git."
else
    echo "Chiffres inchangés."
fi

# --- 6. Contrôle final -------------------------------------------------------
etape 6 "Contrôle final"
bash scripts/controle-livraison.sh "$DOC"
