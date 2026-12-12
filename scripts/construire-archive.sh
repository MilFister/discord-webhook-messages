#!/usr/bin/env bash
# Construit les archives de livraison dans dist/ (ignoré par git) :
#   discord-webhook-messages-vX.Y.Z.zip                 installation complète
#   discord-webhook-messages-vX.Y.Z-mise-a-jour.zip     sans install.php, sans config locale, sans storage/
#   + un fichier .sha256 pour chacune.
# Usage : bash scripts/construire-archive.sh
set -euo pipefail

RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RACINE"
# shellcheck source=scripts/lib-livraison.sh
. scripts/lib-livraison.sh

erreur() { echo "ERREUR : $*" >&2; exit 1; }
info()   { echo "==> $*"; }

for outil in git php composer unzip sha256sum tar; do
    command -v "$outil" >/dev/null || erreur "outil manquant : $outil"
done
php -r 'exit(class_exists("ZipArchive") ? 0 : 1);' || erreur "l'extension PHP zip est absente"

[ -f VERSION ] || erreur "fichier VERSION introuvable"
VERSION="$(tr -d '[:space:]' < VERSION)"
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || erreur "VERSION invalide : « $VERSION » (attendu X.Y.Z)"
NOM="discord-webhook-messages-v$VERSION"
[ -f INSTALLATION.md ] || erreur "INSTALLATION.md est absent de la racine"

# --- 1. Interface compilée à jour ------------------------------------------
if command -v node >/dev/null && command -v npm >/dev/null && [ -f frontend/package.json ]; then
    info "Compilation de l'interface (npm ci && npm run build)"
    (cd frontend && npm ci --no-audit --no-fund && npm run build)
    if [ -n "$(git status --porcelain -- public)" ]; then
        git status --short -- public >&2
        erreur "public/ ne correspond pas à la dernière compilation : valider (commit) les fichiers ci-dessus puis relancer"
    fi
else
    info "Node absent : on suppose public/ à jour (compilation suivie par git)"
fi
[ -f public/index.html ] && [ -d public/assets ] || erreur "interface compilée absente de public/"

# --- 2. Copie propre dans un dossier temporaire -----------------------------
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
STAGE="$TMP/complet"
mkdir -p "$STAGE"

info "Copie des fichiers de scripts/fichiers-livres.txt (suivis par git)"
mapfile -t ENTREES < <(entrees_livrees complet)
[ "${#ENTREES[@]}" -gt 0 ] || erreur "scripts/fichiers-livres.txt est vide"
git ls-files -z --cached --others --exclude-standard -- "${ENTREES[@]}" \
    | tar --null -T - -cf - \
    | tar -xf - -C "$STAGE"

# Exclusions : ce qui ne part jamais chez l'hébergeur.
cd "$STAGE"
rm -rf .git .githooks docs tests frontend node_modules scripts dist
rm -f .editorconfig .gitattributes .gitignore config/config.local.php .env .env.*
# storage/ : seulement .gitkeep et les fichiers de protection
if [ -d storage ]; then
    find storage -mindepth 1 ! -name .gitkeep ! -name .htaccess ! -name index.html -delete 2>/dev/null || true
    find storage -mindepth 1 -type d -empty -delete
fi
mkdir -p storage

info "composer install --no-dev --optimize-autoloader"
composer install --no-dev --optimize-autoloader --no-interaction --no-progress >/dev/null
rm -rf vendor/bin/.gitkeep
cd "$RACINE"

# --- 3. Archive de mise à jour : sans install.php, config locale, storage/ ---
MAJ="$TMP/maj"
cp -a "$STAGE" "$MAJ"
# Ce qui n'est que de portée « complet » dans scripts/fichiers-livres.txt n'est pas dans la mise à jour.
mapfile -t COMMUNS < <(entrees_livrees)
while IFS= read -r e; do
    printf '%s\n' "${COMMUNS[@]}" | grep -qxF "$e" || rm -rf "${MAJ:?}/${e%/}"
done < <(entrees_livrees complet)
rm -f "$MAJ/config/config.local.php"
rm -rf "$MAJ/storage"

# --- 4. ZIP + vérifications -------------------------------------------------
mkdir -p dist
COMPLET_ZIP="dist/$NOM.zip"
MAJ_ZIP="dist/$NOM-mise-a-jour.zip"
rm -f "$COMPLET_ZIP" "$MAJ_ZIP" "$COMPLET_ZIP.sha256" "$MAJ_ZIP.sha256"

info "Création de $COMPLET_ZIP"
php scripts/creer-zip.php "$STAGE" "$COMPLET_ZIP"
info "Création de $MAJ_ZIP"
php scripts/creer-zip.php "$MAJ" "$MAJ_ZIP"

verifier() { # $1 = zip, $2 = "maj" ou "complet"
    local zip="$1" type="$2" liste interdits
    liste="$(unzip -Z1 "$zip")"
    interdits="$(grep -E '(^|/)(\.git|\.githooks|\.env[^/]*|node_modules|docs|tests|frontend|scripts)(/|$)|^config/config\.local\.php$|^storage/install\.lock$' <<<"$liste" || true)"
    if [ "$type" = maj ]; then
        interdits+="$(grep -E '^public/install\.php$|^storage(/|$)|^config/config\.local\.php$' <<<"$liste" || true)"
    else
        interdits+="$(grep -E '^storage/[^/]+$' <<<"$liste" | grep -v -E '^storage/(\.gitkeep|\.htaccess)$' || true)"
    fi
    if [ -n "$interdits" ]; then
        echo "$interdits" >&2
        rm -f "$COMPLET_ZIP" "$MAJ_ZIP"
        erreur "fichier(s) interdit(s) dans $zip (liste ci-dessus) : archives supprimées"
    fi
    for requis in public/index.html public/api/index.php public/.htaccess vendor/autoload.php \
                  database/schema.sql config/config.example.php VERSION INSTALLATION.md .htaccess; do
        grep -qx "$requis" <<<"$liste" || erreur "$requis manque dans $zip"
    done
    if [ "$type" = complet ]; then
        grep -qx 'public/install.php' <<<"$liste" || erreur "public/install.php manque dans $zip"
    fi
}
verifier "$COMPLET_ZIP" complet
verifier "$MAJ_ZIP" maj

# --- 5. Empreintes -----------------------------------------------------------
(cd dist && sha256sum "$NOM.zip" > "$NOM.zip.sha256" && sha256sum "$NOM-mise-a-jour.zip" > "$NOM-mise-a-jour.zip.sha256")

info "Terminé :"
ls -l dist/
