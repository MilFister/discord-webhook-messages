#!/usr/bin/env bash
# Test de bout en bout, en lecture seule, d'un site déjà en ligne (aperçu MilForge).
# Usage : tests/e2e/apercu.sh [URL_DE_BASE]   (défaut : http://172.17.0.4:8080)
base="${1:-http://172.17.0.4:8080}"; base="${base%/}"; ko=0
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
verif() { # description attendu obtenu
  if [ "$2" = "$3" ]; then echo "  OK      $1"; else echo "  ÉCHEC   $1 (attendu $2, obtenu $3)"; ko=$((ko+1)); fi; }
verif "accueil 200" 200 "$(code "$base/")"
verif "install.php 200 (site non installé)" 200 "$(code "$base/install.php")"
verif "install.php étape 1 : formulaire" 1 "$(curl -s "$base/install.php" | grep -c 'Étape 1 sur 6' | awk '{print ($1>0)?1:0}')"
verif "API état 200" 200 "$(code "$base/api/index.php/etat")"
verif "API état : JSON ok" true "$(curl -s "$base/api/index.php/etat" | php -r 'echo json_decode(stream_get_contents(STDIN),true)["ok"]?"true":"false";')"
verif "API état : pas de version PHP exposée" 0 "$(curl -s "$base/api/index.php/etat" | grep -ci 'php')"
verif "API legal 200 (publique, même avant l'installation)" 200 "$(code "$base/api/index.php?route=legal")"
verif "API legal : publisher_name et contact_email présents" true "$(curl -s "$base/api/index.php?route=legal" | php -r '$d=json_decode(stream_get_contents(STDIN),true)["data"]??[];echo (array_key_exists("publisher_name",$d)&&array_key_exists("contact_email",$d))?"true":"false";')"
verif "API POST sur legal refusé (405)" 405 "$(code -X POST "$base/api/index.php?route=legal")"
verif "API route inconnue 404" 404 "$(code "$base/api/index.php/nimporte")"
verif "API POST sur état refusé (405)" 405 "$(code -X POST "$base/api/index.php/etat")"
for p in config/ src/ vendor/autoload.php database/schema.sql docs/ tests/ composer.json composer.lock .git/config storage/ ; do
  c=$(code "$base/$p"); case "$c" in 403|404) r=ok;; *) r="$c";; esac; verif "non exposé : $p" ok "$r"; done
h=$(curl -sI "$base/")
for e in X-Frame-Options Content-Security-Policy X-Content-Type-Options Referrer-Policy; do
  verif "en-tête $e sur l'accueil" 1 "$(echo "$h" | grep -ci "^$e:")"; done
# Lot 5 : API des comptes, sans rien créer (POST au corps « {} » refusés avant tout traitement, aucun cookie gardé).
api="$base/api/index.php?route="
entete_api() { curl -s -o /dev/null -D - "$@" | tr -d '\r' | grep -ci "$ENTETE"; }
ENTETE='^cache-control:.*no-store'; verif "API moi : no-store" 1 "$(entete_api "${api}moi")"
ENTETE='^set-cookie:'; verif "API moi : aucun cookie pour un anonyme" 0 "$(entete_api "${api}moi")"
ENTETE='^access-control-allow-origin:'; verif "API moi : aucun en-tête CORS" 0 "$(entete_api "${api}moi")"
refus() { case "$1" in 401|503) echo refus;; *) echo "$1";; esac; } # 503 : comptes indisponibles (site non installé)
for r in webhooks messages suivis 'message&id=1'; do
  verif "API GET $r sans session : refus (401, ou 503 si non installé)" refus "$(refus "$(code "$api$r")")"
  ENTETE='^cache-control:.*no-store'; verif "API GET $r : no-store" 1 "$(entete_api "$api$r")"; done
json=(-X POST -H 'Content-Type: application/json' --data '{}')
autre=(-H 'Origin: https://site-malveillant.example' -H 'Sec-Fetch-Site: cross-site')
# Lot 6 : routes des messages suivis comprises.
for r in compte-theme compte-export compte-suppression webhook-ajout webhook-lien message-creation message-suppression \
         suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien; do
  verif "API POST $r sans session ni jeton : refus" refus "$(refus "$(code "${json[@]}" "$api$r")")"; done
for r in compte-inscription compte-connexion compte-deconnexion compte-mot-de-passe compte-export compte-suppression \
         webhook-ajout webhook-renommage webhook-suppression webhook-lien message-creation message-modification message-duplication message-renommage message-suppression \
         suivi-ajout suivi-renommage suivi-retrait suivi-verification suivi-lien; do
  verif "API POST $r depuis un autre site : 403" 403 "$(code "${json[@]}" "${autre[@]}" "$api$r")"; done
ENTETE='^cache-control:.*no-store'; verif "API POST refusé : no-store" 1 "$(entete_api "${json[@]}" "${autre[@]}" "${api}webhook-lien")"
ENTETE='^cache-control:.*no-store'; verif "API POST suivi-lien refusé : no-store" 1 "$(entete_api "${json[@]}" "${autre[@]}" "${api}suivi-lien")"
for r in suivi-ajout suivi-retrait suivi-lien; do verif "API GET $r : 405 (POST seulement)" 405 "$(code "$api$r")"; done
for m in DELETE PATCH; do verif "API $m suivi-retrait : 405" 405 "$(code -X "$m" -H 'Content-Type: application/json' --data '{}' "${api}suivi-retrait")"; done
verif "API POST en text/plain : 415" 415 "$(code -X POST -H 'Content-Type: text/plain' --data '{}' "${api}compte-connexion")"
[ $ko -eq 0 ] && echo "Tous les tests réussis" || echo "$ko échec(s)"; exit $ko
