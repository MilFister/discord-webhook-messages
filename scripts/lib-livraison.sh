#!/usr/bin/env bash
# Fonctions communes lues (source) par construire-archive.sh, controle-livraison.sh et .githooks/pre-commit.
# Source de vérité : scripts/fichiers-livres.txt. Ne rien exécuter ici.
LISTE_LIVRES="${LISTE_LIVRES:-$(git rev-parse --show-toplevel)/scripts/fichiers-livres.txt}"

# entrees_livrees [complet] : chemins (fichiers ou dossiers/) de la liste.
# Sans argument : ceux de l'archive de mise à jour (portée « tous »). Avec « complet » : tous.
entrees_livrees() {
    local portee chemin
    [ -f "$LISTE_LIVRES" ] || { echo "liste introuvable : $LISTE_LIVRES" >&2; return 1; }
    while read -r portee chemin; do
        case "$portee" in
            tous) echo "$chemin" ;;
            complet) [ "${1:-}" = complet ] && echo "$chemin" ;;
            *) echo "ligne invalide dans $LISTE_LIVRES : $portee $chemin" >&2; return 1 ;;
        esac
    done < <(sed -E 's/[[:space:]]*#.*$//; /^[[:space:]]*$/d' "$LISTE_LIVRES")
}

# est_livre chemin : succès si le chemin est un fichier livré (entrée exacte, ou sous un dossier/ de la liste).
est_livre() {
    local e
    while IFS= read -r e; do
        case "$e" in
            */) [[ "$1" == "$e"* ]] && return 0 ;;
            *) [ "$1" = "$e" ] && return 0 ;;
        esac
    done < <(entrees_livrees complet)
    return 1
}

# fichiers_attendus complet|maj : fichiers que l'archive doit contenir (hors vendor/), d'après le COMMIT HEAD.
# Mise à jour = fichiers des entrées « tous », moins les fichiers de portée « complet » (même sous un dossier « tous »).
fichiers_attendus() {
    local type="$1" ent exclus
    if [ "$type" = maj ]; then mapfile -t ent < <(entrees_livrees); else mapfile -t ent < <(entrees_livrees complet); fi
    exclus="$(comm -13 <(entrees_livrees | LC_ALL=C sort) <(entrees_livrees complet | LC_ALL=C sort))"
    git ls-tree -r -z --name-only HEAD -- "${ent[@]}" | tr '\0' '\n' | LC_ALL=C sort | {
        if [ "$type" = maj ] && [ -n "$exclus" ]; then grep -vxF -f <(printf '%s\n' "$exclus") || true; else cat; fi
    }
}
