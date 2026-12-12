#!/usr/bin/env bash
# Vérifie que chaque fichier de public/assets/ (sur le disque ET dans git) est dans les DEUX archives
# (installation complète et mise à jour), et qu'aucun fichier compilé périmé n'y traîne.
# À lancer EN PREMIER à chaque revue (docs/architecture.md §11) ; aussi appelé en tête de
# scripts/controle-livraison.sh.
# Usage : bash scripts/verifier-assets.sh
set -uo pipefail
RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RACINE"

VERSION="$(tr -d '[:space:]' < VERSION)"
NOM="discord-webhook-messages-v$VERSION"
echec=0
ok() { echo "  ✔ $*"; }
ko() { echo "  ✘ $*" >&2; echec=1; }

echo "==> Fichiers de public/assets/ dans les deux archives"
mapfile -t disque < <(find public/assets -type f | LC_ALL=C sort)
mapfile -t suivis < <(git ls-files -- public/assets | LC_ALL=C sort)
[ "${#disque[@]}" -gt 0 ] || ko "public/assets/ est vide ou absent"
[ "$(printf '%s\n' "${disque[@]}")" = "$(printf '%s\n' "${suivis[@]}")" ] \
    || ko "public/assets/ sur le disque et dans git ne sont pas identiques (compilation non enregistrée ?)"

for zip in "dist/$NOM.zip" "dist/$NOM-mise-a-jour.zip"; do
    [ -f "$zip" ] || { ko "$zip manque"; continue; }
    liste="$(unzip -Z1 "$zip")"
    manque=0
    for f in "${disque[@]}"; do
        grep -qxF "$f" <<<"$liste" || { ko "$(basename "$zip") ne contient pas $f"; manque=1; }
    done
    perimes="$(grep -E '^public/assets/' <<<"$liste" | grep -vxF "$(printf '%s\n' "${disque[@]}")" || true)"
    [ -z "$perimes" ] || { ko "$(basename "$zip") contient des fichiers compilés périmés : $perimes"; manque=1; }
    [ "$manque" = 0 ] && ok "$(basename "$zip") : les ${#disque[@]} fichiers de public/assets/ y sont, aucun en trop"
done

[ "$echec" = 0 ] || { echo "VÉRIFICATION DES ASSETS EN ÉCHEC : relancer scripts/livrer.sh (architecture.md §11)." >&2; exit 1; }
echo "VÉRIFICATION DES ASSETS RÉUSSIE."
