# Rapport de test — lot 7 « Lot 6 — Messages suivis, modification seule (v0.6) »

## Résultats
| Suite | Résultat |
|---|---|
| `php tests/run.php` (unitaires PHP) | 143 réussis, 0 échec, 56 ignorés (tests MariaDB : `DB_*` non défini dans l'atelier) |
| `npm test` dans `frontend/` (vitest) | 841 réussis sur 40 fichiers, 0 échec |
| `tests/e2e/apercu.sh` (aperçu http://172.17.0.4:8080) | 73 contrôles OK, « Tous les tests réussis » |
| `tests/securite/verifier-exposition.sh` | 1 point non conforme, attendu : `install.php` répond 200 car l'aperçu n'est pas installé. Ce n'est pas une régression. |

Les tests existants couvrent déjà le lot : `TrackedMessageTest`, `GardeFousSuivisTest` et les contrôles des routes `suivi-*` dans `apercu.sh`. Il n'y avait rien à ajouter ni à committer, et l'arbre de travail reste propre.

Contrôles de bout en bout sur les routes `suivi-*` :
- refus sans session ni jeton ;
- 403 depuis un autre site ;
- 405 pour les mauvaises méthodes ;
- en-tête `no-store` sur les réponses d'API.

## Accessibilité et performance (mesures MilForge, navigateur de téléphone, axe-core WCAG 2 A et AA)
- `/` : HTTP 200, 5 requêtes, 272 Ko, chargement 91 ms, plus grand affichage 96 ms. Aucun problème d'accessibilité relevé.
- `/install.php` : HTTP 200, 1 requête, 11 Ko, chargement 16 ms, plus grand affichage 40 ms. Aucun problème d'accessibilité relevé.

Aucune page ne dépasse 1 Mo ni 2 s. Aucun problème « serious » ou « critical ».

## Ce que je n'ai pas pu tester
- Les 56 tests MariaDB sont ignorés : l'atelier n'a pas de MariaDB ni les variables `DB_*`. Seules les versions « mémoire » de ces tests ont tourné.
- L'aperçu n'est pas installé (les API répondent 503, « comptes indisponibles »). Le parcours connecté de bout en bout n'a donc pas été testé : déclaration, rechargement, renommage, retrait et modification d'un message suivi.
- Aucun essai sur un vrai salon Discord (le cahier des charges demande un webhook de test).
- Les tests de navigateur (`tests/navigateur`, `tests/maquettes`) n'ont pas été lancés ici.
