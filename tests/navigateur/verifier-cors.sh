#!/usr/bin/env bash
# Vérifie, sans webhook réel, ce que Discord répond aux requêtes cross-origin (CORS)
# sur les adresses de webhook. Identifiant et jeton sont factices : des erreurs 401/404
# sont normales ; ce qui compte, ce sont les en-têtes Access-Control-*.
# Usage : bash tests/navigateur/verifier-cors.sh [origine]   (défaut : https://exemple.fr)
set -u

ORIGINE="${1:-https://exemple.fr}"
BASE="https://discord.com/api/webhooks/123456789012345678/JETON_BIDON_POUR_TEST"
FIL="?thread_id=123456789012345678"

if ! command -v curl >/dev/null 2>&1; then
  echo "curl est introuvable." >&2
  exit 2
fi

entete() { # $1 = en-têtes bruts, $2 = nom
  local v
  v=$(printf '%s\n' "$1" | tr -d '\r' | grep -i "^$2:" | head -n1 | cut -d: -f2- | sed 's/^ *//')
  printf '    %-32s %s\n' "$2" "${v:-(absent)}"
}

lancer() { # $1 = titre, puis arguments curl
  local titre="$1"; shift
  local tmp code
  tmp=$(mktemp)
  code=$(curl -sS -m 20 -D "$tmp" -o /dev/null -w '%{http_code}' "$@" 2>&1)
  echo "== $titre"
  if [[ ! "$code" =~ ^[0-9]{3}$ ]]; then
    echo "    Pas de réponse HTTP : $code"
    ECHECS=$((ECHECS + 1))
  else
    echo "    Code HTTP : $code"
    local h; h=$(cat "$tmp")
    entete "$h" "Access-Control-Allow-Origin"
    entete "$h" "Access-Control-Allow-Methods"
    entete "$h" "Access-Control-Allow-Headers"
    if printf '%s\n' "$h" | tr -d '\r' | grep -qi '^access-control-allow-origin:'; then
      AUTORISE=$((AUTORISE + 1))
    fi
  fi
  rm -f "$tmp"
  echo
}

ECHECS=0
AUTORISE=0
echo "Origine simulée : $ORIGINE"
echo "Adresse factice : https://discord.com/api/webhooks/123456789012345678/(jeton bidon)"
echo

for methode in POST GET PATCH; do
  if [ "$methode" = POST ]; then url="$BASE?wait=true"; else url="$BASE/messages/123456789012345678"; fi
  lancer "Préliminaire OPTIONS pour $methode" -X OPTIONS \
    -H "Origin: $ORIGINE" \
    -H "Access-Control-Request-Method: $methode" \
    -H "Access-Control-Request-Headers: content-type" "$url"
done

lancer "POST réel (JSON, ?wait=true)" -X POST -H "Origin: $ORIGINE" \
  -H "Content-Type: application/json" --data '{"content":"test"}' "$BASE?wait=true"
lancer "POST réel dans un fil (?wait=true&thread_id=)" -X POST -H "Origin: $ORIGINE" \
  -H "Content-Type: application/json" --data '{"content":"test"}' "$BASE?wait=true&thread_id=123456789012345678"
lancer "GET réel (lecture d'un message)" -X GET -H "Origin: $ORIGINE" \
  "$BASE/messages/123456789012345678"
lancer "PATCH réel (modification d'un message)" -X PATCH -H "Origin: $ORIGINE" \
  -H "Content-Type: application/json" --data '{"content":"test"}' "$BASE/messages/123456789012345678"
lancer "Préliminaire OPTIONS pour PATCH dans un fil" -X OPTIONS -H "Origin: $ORIGINE" \
  -H "Access-Control-Request-Method: PATCH" -H "Access-Control-Request-Headers: content-type" \
  "$BASE/messages/123456789012345678$FIL"

echo "Requêtes sans réponse : $ECHECS ; requêtes avec Access-Control-Allow-Origin : $AUTORISE"
[ "$ECHECS" -eq 0 ] || exit 1
