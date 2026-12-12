#!/usr/bin/env bash
# Installe les hooks Git versionnés du dépôt (dossier .githooks/). À lancer une fois après un clone.
# Usage : bash scripts/installer-hooks.sh
set -euo pipefail
RACINE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$RACINE"
[ -d .githooks ] || { echo "ERREUR : dossier .githooks introuvable" >&2; exit 1; }
chmod +x .githooks/*
git config core.hooksPath .githooks
echo "Hooks installés (core.hooksPath = .githooks) :"
ls .githooks
