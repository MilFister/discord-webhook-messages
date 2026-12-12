#!/usr/bin/env bash
# =============================================================================
#  Vérifie, depuis l'extérieur, qu'une installation n'expose ni le code ni la
#  configuration, et qu'elle envoie bien ses en-têtes de sécurité.
#  (Critère d'acceptation 24 ; docs/securite.md, § 6.)
#
#  Usage :
#    tests/securite/verifier-exposition.sh [--avant-installation] [--insecure] URL_DE_BASE
#
#  Exemples :
#    tests/securite/verifier-exposition.sh https://test.exemple.fr/
#    tests/securite/verifier-exposition.sh http://127.0.0.1:8000/projet/
#
#  --avant-installation : n'exige pas que install.php réponde 403 (site pas encore installé).
#  --insecure           : accepte un certificat HTTPS non valide (site de test neuf).
#
#  Code de sortie : 0 si tout est conforme, 1 sinon, 2 en cas d'usage incorrect.
#  Le script ne fait que des requêtes GET, plus des POST au corps vide « {} »
#  que l'API refuse AVANT tout traitement (autre origine, pas de session, pas
#  de JSON) : aucun compte n'est créé, aucun essai de connexion n'est compté,
#  aucun cookie n'est gardé.
# =============================================================================
set -u

AVANT_INSTALLATION=0
CURL_OPTS=(--silent --show-error --max-time 10)
BASE=""
for arg in "$@"; do
    case "$arg" in
        --avant-installation) AVANT_INSTALLATION=1 ;;
        --insecure) CURL_OPTS+=(--insecure) ;;
        -h|--help) sed -n '2,20p' "$0" | sed 's/^#  \{0,1\}//'; exit 0 ;;
        -*) echo "Option inconnue : $arg" >&2; exit 2 ;;
        *) BASE="$arg" ;;
    esac
done
if [ -z "$BASE" ]; then
    echo "Usage : $0 [--avant-installation] [--insecure] URL_DE_BASE" >&2
    exit 2
fi
case "$BASE" in */) ;; *) BASE="$BASE/" ;; esac

if [ -t 1 ]; then VERT=$'\e[32m'; ROUGE=$'\e[31m'; JAUNE=$'\e[33m'; RAZ=$'\e[0m'; else VERT=""; ROUGE=""; JAUNE=""; RAZ=""; fi
ECHECS=0
ok()     { printf '  %sOK%s      %s\n' "$VERT" "$RAZ" "$1"; }
echec()  { printf '  %sÉCHEC%s   %s\n' "$ROUGE" "$RAZ" "$1"; ECHECS=$((ECHECS + 1)); }
info()   { printf '  %sinfo%s    %s\n' "$JAUNE" "$RAZ" "$1"; }

code_http() { curl "${CURL_OPTS[@]}" --output /dev/null --write-out '%{http_code}' "$1" 2>/dev/null || true; }
entetes()   { curl "${CURL_OPTS[@]}" --output /dev/null --dump-header - "$1" 2>/dev/null | tr -d '\r'; }
# Télécharge le corps de $1 dans le fichier $2 et affiche le code HTTP (GET, rien d'envoyé).
corps_http() { curl "${CURL_OPTS[@]}" --output "$2" --write-out '%{http_code}' "$1" 2>/dev/null || true; }

# Corps de la page d'accueil, pour reconnaître un serveur qui renvoie l'accueil
# pour toute adresse inconnue (php -S, réécriture vers index) : ce n'est pas une exposition.
TMP=$(mktemp -d) || exit 2
trap 'rm -rf "$TMP"' EXIT
ACCUEIL="$TMP/accueil"
CODE_ACCUEIL=$(corps_http "$BASE" "$ACCUEIL")
[ "$CODE_ACCUEIL" = "200" ] && [ -s "$ACCUEIL" ] || ACCUEIL=""
entete()    { printf '%s\n' "$1" | grep -i "^$2:" | head -n1 | cut -d: -f2- | sed 's/^ *//'; }

echo "Vérification de l'exposition : $BASE"
echo

echo "1. Fichiers et dossiers internes (attendu : 403 ou 404)"
CHEMINS=(
    config/config.local.php
    config/config.example.php
    config/
    src/Config.php
    src/bootstrap.php
    src/
    database/schema.sql
    storage/install.lock
    storage/logs/
    storage/.gitkeep
    vendor/autoload.php
    vendor/composer/installed.json
    composer.json
    composer.lock
    VERSION
    .git/HEAD
    .git/config
    .env
    .htaccess
    .user.ini
    frontend/package.json
    tests/run.php
    docs/architecture.md
    public/.htaccess
    public/.user.ini
)
for chemin in "${CHEMINS[@]}"; do
    code=$(corps_http "$BASE$chemin" "$TMP/corps")
    case "$code" in
        403|404) ok "/$chemin → $code" ;;
        200)
            if [ -n "$ACCUEIL" ] && cmp -s "$TMP/corps" "$ACCUEIL"; then
                info "/$chemin → 200, renvoyé vers la page d'accueil : non exposé"
            else
                echec "/$chemin → 200 (attendu 403 ou 404)"
            fi ;;
        000|"") echec "/$chemin → aucune réponse (serveur injoignable ?)" ;;
        *) echec "/$chemin → $code (attendu 403 ou 404)" ;;
    esac
done
echo

echo "2. Page d'accueil : en-têtes de sécurité"
H=$(entetes "$BASE")
code=$(printf '%s\n' "$H" | awk 'toupper($1) ~ /^HTTP\// {c=$2} END {print c}')
if [ "$code" = "200" ]; then ok "page d'accueil → 200"; else echec "page d'accueil → ${code:-aucune réponse} (attendu 200)"; fi
CSP=$(entete "$H" 'Content-Security-Policy')
if [ -z "$CSP" ]; then
    echec "Content-Security-Policy absente"
else
    ok "Content-Security-Policy présente"
    case "$CSP" in *unsafe-eval*) echec "la CSP autorise 'unsafe-eval'" ;; *) ok "pas de 'unsafe-eval'" ;; esac
    case "$CSP" in *unsafe-inline*) echec "la CSP autorise 'unsafe-inline'" ;; *) ok "pas de 'unsafe-inline'" ;; esac
    case "$CSP" in *"frame-ancestors 'none'"*) ok "frame-ancestors 'none'" ;; *) echec "frame-ancestors 'none' absent" ;; esac
    case "$CSP" in *"object-src 'none'"*) ok "object-src 'none'" ;; *) echec "object-src 'none' absent" ;; esac
    CONNECT=$(printf '%s' "$CSP" | tr ';' '\n' | grep -i 'connect-src' | sed 's/^ *//')
    if [ "$CONNECT" = "connect-src 'self' https://discord.com" ]; then ok "$CONNECT"; else echec "connect-src inattendu : « $CONNECT »"; fi
fi
[ "$(entete "$H" 'X-Content-Type-Options')" = "nosniff" ] && ok "X-Content-Type-Options: nosniff" || echec "X-Content-Type-Options: nosniff absent"
[ -n "$(entete "$H" 'Referrer-Policy')" ] && ok "Referrer-Policy: $(entete "$H" 'Referrer-Policy')" || echec "Referrer-Policy absent"
[ -n "$(entete "$H" 'Permissions-Policy')" ] && ok "Permissions-Policy présent" || echec "Permissions-Policy absent"
case "$BASE" in
    https://*) [ -n "$(entete "$H" 'Strict-Transport-Security')" ] && ok "Strict-Transport-Security présent" || echec "Strict-Transport-Security absent (site en HTTPS)" ;;
    *) info "site en HTTP : Strict-Transport-Security non attendu" ;;
esac
ROBOTS=$(entete "$H" 'X-Robots-Tag')
[ -n "$ROBOTS" ] && info "X-Robots-Tag: $ROBOTS (attendu seulement en 0.x)" || info "pas de X-Robots-Tag (normal à partir de la v1.0)"
echo

echo "3. API : en-têtes posés par PHP"
H=$(entetes "${BASE}api/?route=etat")
case "$(entete "$H" 'Cache-Control')" in *no-store*) ok "API : Cache-Control: no-store" ;; *) echec "API : Cache-Control: no-store absent" ;; esac
[ -n "$(entete "$H" 'Content-Security-Policy')" ] && ok "API : Content-Security-Policy présente" || echec "API : Content-Security-Policy absente"
[ "$(entete "$H" 'X-Content-Type-Options')" = "nosniff" ] && ok "API : nosniff" || echec "API : nosniff absent"
echo

echo "4. Installeur"
H=$(entetes "${BASE}install.php")
code=$(printf '%s\n' "$H" | awk 'toupper($1) ~ /^HTTP\// {c=$2} END {print c}')
case "$(entete "$H" 'Cache-Control')" in *no-store*) ok "install.php : Cache-Control: no-store" ;; *) [ "$code" = "404" ] || echec "install.php : Cache-Control: no-store absent" ;; esac
if [ "$AVANT_INSTALLATION" = "1" ]; then
    info "install.php → $code (vérification du verrou ignorée : --avant-installation)"
else
    case "$code" in
        403) ok "install.php → 403 (installeur verrouillé)" ;;
        404) ok "install.php → 404 (fichier supprimé)" ;;
        *) echec "install.php → ${code:-aucune réponse} (attendu 403 une fois le site installé)" ;;
    esac
fi
echo

echo "5. API des comptes (lots 5 et 6) : refus sans session, anti-falsification, no-store"
# Requête vers l'API ; en-têtes dans $TMP/h, corps dans $TMP/c ; affiche le code HTTP. Aucun cookie envoyé ni gardé.
api() {
    local methode=$1 route=$2; shift 2
    curl "${CURL_OPTS[@]}" -X "$methode" --output "$TMP/c" --dump-header "$TMP/h" --write-out '%{http_code}' "$@" \
        "${BASE}api/index.php?route=$route" 2>/dev/null || true
}
# Contrôles communs à toute réponse de l'API des comptes : no-store, JSON, ni CORS ni cookie.
api_entetes() {
    local H; H=$(tr -d '\r' < "$TMP/h")
    case "$(entete "$H" 'Cache-Control')" in *no-store*) ;; *) echec "$1 : Cache-Control: no-store absent" ;; esac
    case "$(entete "$H" 'Content-Type')" in application/json*) ;; *) echec "$1 : réponse non JSON" ;; esac
    [ -z "$(entete "$H" 'Access-Control-Allow-Origin')" ] || echec "$1 : en-tête CORS présent"
    [ -z "$(entete "$H" 'Set-Cookie')" ] || echec "$1 : cookie posé pour un visiteur anonyme"
}
COMPTES=1
code=$(api GET moi)
api_entetes "GET moi"
if [ "$code" = "200" ] && grep -q '"authenticated":false' "$TMP/c"; then
    ok "GET moi → 200, anonyme, no-store, sans cookie"
    if grep -q '"accounts_available":false' "$TMP/c"; then
        COMPTES=0
        info "comptes indisponibles (site non installé ou base injoignable) : les refus ci-dessous seront des 503"
    fi
else
    echec "GET moi → $code (attendu 200 et « authenticated »: false)"
fi
# Lot 7 : route publique « legal » (nom de l'éditeur et contact), 200 même avant l'installation, ni CORS ni cookie.
code=$(api GET legal)
api_entetes "GET legal"
if [ "$code" = "200" ] && grep -q '"publisher_name"' "$TMP/c" && grep -q '"contact_email"' "$TMP/c"; then
    ok "GET legal → 200, publique, no-store, sans cookie"
else
    echec "GET legal → ${code:-aucune réponse} (attendu 200 avec publisher_name et contact_email)"
fi
# Refus sans session : 401 attendu (503 si les comptes sont indisponibles).
refus_sans_session() {
    local libelle=$1 code=$2
    api_entetes "$libelle"
    case "$code" in
        401) ok "$libelle → 401 sans session, no-store" ;;
        503) if [ "$COMPTES" = "0" ]; then info "$libelle → 503 (comptes indisponibles : refus, session non testée)"; else echec "$libelle → 503"; fi ;;
        *) echec "$libelle → ${code:-aucune réponse} (attendu 401)" ;;
    esac
}
for route in webhooks messages suivis; do
    refus_sans_session "GET $route" "$(api GET "$route")"
done
refus_sans_session "GET message&id=1" "$(api GET 'message&id=1')"
# Lot 6 (messages suivis) : suivi-ajout, suivi-renommage, suivi-retrait, suivi-verification, suivi-lien.
ECRITURES_COMPTE=(compte-mot-de-passe compte-theme compte-export compte-suppression webhook-ajout webhook-renommage
    webhook-suppression webhook-lien message-creation message-modification message-duplication message-renommage message-suppression
    suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien)
for route in "${ECRITURES_COMPTE[@]}"; do
    refus_sans_session "POST $route (sans jeton)" "$(api POST "$route" -H 'Content-Type: application/json' --data '{}')"
done
# Anti-falsification : une requête venue d'un autre site est refusée (403) avant tout traitement, y compris
# la connexion, l'inscription et la déconnexion : rien n'est créé ni compté.
for route in compte-inscription compte-connexion compte-deconnexion "${ECRITURES_COMPTE[@]}"; do
    code=$(api POST "$route" -H 'Content-Type: application/json' -H 'Origin: https://site-malveillant.example' \
        -H 'Sec-Fetch-Site: cross-site' --data '{}')
    api_entetes "POST $route (autre site)"
    if [ "$code" = "403" ] && grep -q 'csrf_failed' "$TMP/c"; then ok "POST $route depuis un autre site → 403"; else echec "POST $route depuis un autre site → $code (attendu 403 csrf_failed)"; fi
done
# Lot 6 : les routes des suivis n'acceptent que la méthode prévue (POST pour les écritures, GET pour la liste).
for route in suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien; do
    code=$(api GET "$route")
    api_entetes "GET $route"
    [ "$code" = "405" ] && ok "GET $route → 405 (écriture en POST seulement)" || echec "GET $route → $code (attendu 405)"
done
code=$(api POST suivis -H 'Content-Type: application/json' -H 'Origin: https://site-malveillant.example' -H 'Sec-Fetch-Site: cross-site' --data '{}')
[ "$code" = "405" ] && ok "POST suivis → 405 (liste en lecture seule)" || echec "POST suivis → $code (attendu 405)"
for methode in DELETE PATCH PUT; do
    code=$(api "$methode" suivi-retrait -H 'Content-Type: application/json' --data '{}')
    [ "$code" = "405" ] && ok "$methode suivi-retrait → 405" || echec "$methode suivi-retrait → $code (attendu 405)"
done
code=$(api POST compte-connexion -H 'Content-Type: text/plain' --data '{}')
[ "$code" = "415" ] && ok "POST en text/plain (formulaire d'un autre site) → 415" || echec "POST en text/plain → $code (attendu 415)"
code=$(api OPTIONS compte-connexion -H 'Origin: https://site-malveillant.example' -H 'Access-Control-Request-Method: POST')
H=$(tr -d '\r' < "$TMP/h")
if [ "$code" = "405" ] && [ -z "$(entete "$H" 'Access-Control-Allow-Origin')" ]; then ok "OPTIONS (requête préalable CORS) → 405, sans autorisation"; else echec "OPTIONS → $code (attendu 405 sans en-tête CORS)"; fi
echo

if [ "$ECHECS" -eq 0 ]; then
    printf '%sTout est conforme.%s\n' "$VERT" "$RAZ"
    exit 0
fi
printf '%s%d point(s) non conforme(s).%s\n' "$ROUGE" "$ECHECS" "$RAZ"
exit 1
