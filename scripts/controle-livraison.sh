#!/usr/bin/env bash
# Contrôle final de livraison : les chiffres du point d'avancement correspondent-ils aux archives ?
# À lancer en DERNIER, après construire-archive.sh et la mise à jour du document.
# Vérifie : empreintes (document = fichiers .sha256 = archives réelles), fichiers compilés
# (ceux de public/assets/ sont dans les deux ZIP), nombre de tests (document = résultat réel),
# dépôt propre (aucun changement non enregistré).
# Usage : bash scripts/controle-livraison.sh docs/avancement/lot-N.md
set -uo pipefail
RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RACINE"
DOC="${1:-}"
[ -f "$DOC" ] || { echo "Usage : bash scripts/controle-livraison.sh docs/avancement/lot-N.md" >&2; exit 2; }

echec=0
ok()  { echo "  ✔ $*"; }
ko()  { echo "  ✘ $*" >&2; echec=1; }

VERSION="$(tr -d '[:space:]' < VERSION)"
NOM="discord-webhook-messages-v$VERSION"

echo "==> Dépôt"
[ -z "$(git status --porcelain)" ] && ok "aucun changement non enregistré" || ko "changements non enregistrés (git status)"

echo "==> Archives et empreintes"
for zip in "dist/$NOM.zip" "dist/$NOM-mise-a-jour.zip"; do
    [ -f "$zip" ] && [ -f "$zip.sha256" ] || { ko "$zip ou son .sha256 manque"; continue; }
    reel="$(sha256sum "$zip" | cut -d' ' -f1)"
    fichier="$(cut -d' ' -f1 < "$zip.sha256")"
    [ "$reel" = "$fichier" ] && ok "$(basename "$zip.sha256") correspond au ZIP" || ko "$(basename "$zip.sha256") ne correspond pas au ZIP"
    grep -q "$reel" "$DOC" && ok "$(basename "$zip") : empreinte présente dans $DOC" || ko "$(basename "$zip") : l'empreinte réelle ($reel) est absente de $DOC"
    liste="$(unzip -Z1 "$zip")"
    for f in public/assets/*; do
        grep -qx "$f" <<<"$liste" || ko "$(basename "$zip") ne contient pas $f"
    done
    # aucune empreinte du document ne doit être périmée : on repère les suites de 64 hexadécimaux
done
for h in $(grep -oE '\b[0-9a-f]{64}\b' "$DOC" | sort -u); do
    for zip in "dist/$NOM.zip" "dist/$NOM-mise-a-jour.zip"; do
        [ -f "$zip" ] && [ "$(sha256sum "$zip" | cut -d' ' -f1)" = "$h" ] && continue 2
    done
    ko "empreinte périmée dans $DOC : $h"
done
for zip in "dist/$NOM.zip" "dist/$NOM-mise-a-jour.zip"; do
    n=0; for f in public/assets/*; do unzip -Z1 "$zip" | grep -qx "$f" && n=$((n+1)); done
    anciens="$(unzip -Z1 "$zip" | grep -E '^public/assets/' | grep -vxF "$(ls public/assets/* )" || true)"
    [ -z "$anciens" ] && ok "$(basename "$zip") : aucun fichier compilé périmé" || ko "$(basename "$zip") contient des fichiers compilés périmés : $anciens"
done

echo "==> Tests"
php_sortie="$(php tests/run.php 2>&1 | tail -1)"
js_sortie="$(cd frontend && npm test 2>&1 | sed 's/\x1b\[[0-9;]*m//g')"
js_tests="$(grep -E '^\s*Tests\s' <<<"$js_sortie" | grep -oE '[0-9]+ passed' | grep -oE '[0-9]+' | head -1)"
js_fich="$(grep -E '^\s*Test Files\s' <<<"$js_sortie" | grep -oE '[0-9]+ passed' | grep -oE '[0-9]+' | head -1)"
if grep -qE '[0-9]+ failed' <<<"$js_sortie"; then ko "des tests de l'interface échouent"; fi
if [ -z "$js_tests" ]; then ko "résultat des tests de l'interface illisible"; else
    grep -qE "\b$js_tests réussis, 0 échec, 0 ignoré \($js_fich fichiers" "$DOC" \
        && ok "interface : $js_tests tests dans $js_fich fichiers, comme dans $DOC" \
        || ko "interface : réel = $js_tests tests dans $js_fich fichiers ; $DOC annonce autre chose"
fi
read -r p_ok p_ko p_ig <<<"$(grep -oE '[0-9]+' <<<"$php_sortie" | tr '\n' ' ')"
if [ -n "${p_ok:-}" ] && [ "${p_ko:-1}" = 0 ]; then
    grep -qE "\b$p_ok réussis, 0 échec, $p_ig ignorés" "$DOC" \
        && ok "site : $p_ok réussis, $p_ig ignorés, comme dans $DOC" \
        || ko "site : réel = $php_sortie ; $DOC annonce autre chose"
else ko "des tests du site échouent ou sont illisibles : $php_sortie"; fi

echo
[ "$echec" = 0 ] && echo "CONTRÔLE FINAL RÉUSSI : le document correspond aux archives." || { echo "CONTRÔLE FINAL EN ÉCHEC : corriger le document ou reconstruire (voir architecture.md §11)." >&2; exit 1; }
