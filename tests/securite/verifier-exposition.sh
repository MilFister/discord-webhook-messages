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
#  Le script ne fait que des requêtes GET et n'envoie aucune donnée.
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
[ -n "$ROBOTS" ] && info "X-Robots-Tag: $ROBOTS (à retirer en v1.0)" || info "pas de X-Robots-Tag (normal à partir de la v1.0)"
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

if [ "$ECHECS" -eq 0 ]; then
    printf '%sTout est conforme.%s\n' "$VERT" "$RAZ"
    exit 0
fi
printf '%s%d point(s) non conforme(s).%s\n' "$ROUGE" "$ECHECS" "$RAZ"
exit 1
