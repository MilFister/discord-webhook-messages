# Rapport de test — lot 5 « Lot 4 — Fichiers, mentions, dates et options d'envoi (v0.4) »

## Résultats
| Suite | Résultat |
|---|---|
| Vitest (frontend), `npx vitest run` | **508 réussis / 0 échec** (23 fichiers ; 484 avant mon ajout) |
| PHP, `php tests/run.php` (PHP 8.5.4) | **31 réussis / 0 échec / 2 ignorés** (rejeu de schéma sur base réelle : variables DB_* absentes de l'atelier) |
| Bout en bout, `tests/e2e/apercu.sh` sur http://172.17.0.4:8080 | **tous réussis** (accueil, API, 403/404 des dossiers internes, en-têtes de sécurité) |
| `tests/securite/verifier-exposition.sh` | 1 point non conforme, **attendu** : `install.php` répond 200 car l'aperçu n'est pas installé (le script attend 403 une fois le site installé). Ce n'est pas un défaut. |

## Tests ajoutés (`frontend/tests/unit/recette-lot4.test.js`, 24 tests)
- **Limites** : 10 fichiers, 10 Mo, drapeau silencieux 4096.
- **Fichiers** :
  - refus d'un fichier vide, d'un 11e fichier et d'un dépassement de 1 octet ;
  - acceptation d'un fichier d'exactement 10 Mo ;
  - tailles lisibles ;
  - SVG et faux types jamais affichés comme image ;
  - numérotation des pièces jointes.
- **Mentions** : formes `<@&id>`, `<@id>` et `<#id>` ; identifiants de 16 et de 21 chiffres refusés ; détection de `@everyone` et `@here` en mot entier seulement.
- **Dates** : forme `<t:secondes:style>`.
- **Options** :
  - fil et forum exclusifs ;
  - titre de forum borné ;
  - `flags` 4096 pour l'envoi silencieux ;
  - protection des mentions cochée par défaut ;
  - chevrons des liens ajoutés à l'envoi seulement ;
  - `thread_id` seulement avec un fil valide, sans forum, et jamais injectable.
- **Envoi** :
  - requête multipart avec `payload_json` et `files[i]`, sans en-tête Content-Type, et pièces jointes cohérentes ;
  - JSON simple quand il n'y a pas de fichier ;
  - correspondance des codes Discord (413, 40005, 10003, 404, 220001, 220003, 50083, 429, 500) avec les erreurs de l'interface ;
  - annonce du succès d'un envoi dans un fil et d'un post de forum.

## Accessibilité et performance
Mesures de MilForge (navigateur de téléphone, axe-core WCAG 2 A et AA, 2 pages) :
- `/` : HTTP 200, 5 requêtes, 203 Ko, chargement 93 ms, plus grand affichage 100 ms. Accessibilité : aucun problème relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 16 ms, plus grand affichage 36 ms. Accessibilité : aucun problème relevé.

Aucun problème « serious » ou « critical », aucune page au-dessus de 1 Mo ou de 2 s.

## Ce que je n'ai pas pu tester
- L'envoi réel vers Discord : aucun webhook ni réseau externe dans l'atelier. Les réponses de Discord sont simulées (`fetch` simulé).
- Le rendu sur Safari iOS et Chrome Android réels, le sélecteur de date natif et le choix de fichiers du téléphone.
- Le rejeu du schéma sur une base réelle (2 tests PHP ignorés, variables DB_* absentes de l'atelier).
- Le flux complet de l'installeur : le site de l'aperçu n'est pas installé.
- Un détail d'environnement : `FormData` de happy-dom ne conserve pas le nom de fichier (celui de Node, oui). J'ai donc vérifié le nom passé à `append`.
