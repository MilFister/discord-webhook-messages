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
verif "API route inconnue 404" 404 "$(code "$base/api/index.php/nimporte")"
verif "API POST sur état refusé (405)" 405 "$(code -X POST "$base/api/index.php/etat")"
for p in config/ src/ vendor/autoload.php database/schema.sql docs/ tests/ composer.json composer.lock .git/config storage/ ; do
  c=$(code "$base/$p"); case "$c" in 403|404) r=ok;; *) r="$c";; esac; verif "non exposé : $p" ok "$r"; done
h=$(curl -sI "$base/")
for e in X-Frame-Options Content-Security-Policy X-Content-Type-Options Referrer-Policy; do
  verif "en-tête $e sur l'accueil" 1 "$(echo "$h" | grep -ci "^$e:")"; done
[ $ko -eq 0 ] && echo "Tous les tests réussis" || echo "$ko échec(s)"; exit $ko
