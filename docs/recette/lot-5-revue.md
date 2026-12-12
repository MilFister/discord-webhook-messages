# Revue du lot 5 : « Lot 4 — Fichiers, mentions, dates et options d'envoi (v0.4) »

## Ce que j'ai vérifié moi-même

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✔ 31 réussis, 0 échec, 2 ignorés |
| `cd frontend && npm test` | ✔ 467 réussis, 21 fichiers |
| Recompilation dans un dossier temporaire | ✔ mêmes fichiers que `public/` (`index-CE3O_9Vp.js`, `index-Bzh8QJUF.css`, `index.html`) |
| `bash scripts/controle-livraison.sh docs/avancement/lot-4.md` | ✔ CONTRÔLE FINAL RÉUSSI, `git status` propre |
| Empreintes `.sha256` | ✔ elles correspondent aux ZIP et aux valeurs de `lot-4.md` |
| Contenu des archives | ✔ ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`. L'archive de mise à jour n'a ni `install.php` ni `storage/`. Seul `config.example.php` y figure, comme en v0.3. |
| Archive = dépôt | ✔ `public/`, `.htaccess`, `INSTALLATION.md` et `VERSION` sont identiques |
| CSP | ✔ `img-src 'self' data: blob: https:`, et `SecuriteTest` est adapté |
| Limites Discord écrites en dur | ✔ aucune hors de `limits.js` (le motif `\d{17,20}` de `webhook.js` existait déjà) |
| `v-html` | ✔ aucun |
| Erreurs Discord (scripts Node avec un `fetch` simulé) | ✔ 10003, 404 avec fil, 10015, 220001, 220003 et 50083 sont bien traduits. Avec des fichiers : `FormData` sans Content-Type, `thread_id` à côté de `wait=true`. |

Les critères des quatre tâches sont dans l'ensemble remplis :
- **Assistants** : section 4 et sommaire à jour, protection cochée par défaut, `allowed_mentions` testé dans les deux états, identifiants 17 à 20 chiffres avec erreur reliée au champ, `<t:…>` à l'heure locale, rendu `.mn` et `.dt` hors code et hors zones brutes, brouillon v3 et migration v1/v2.
- **Fichiers** : section 6, ✕ nommé de 44 px, compteur juste, alertes `role=alert` au texte de la maquette, envoi multipart direct vers Discord, rien dans le brouillon, URL `blob:` libérées.
- **Options d'envoi** : état partagé, exclusion fil/forum, `flags` 4096 sans le bit 4, `thread_id` et `thread_name`, blocages en français.
- **Livraison** : version 0.4.0, archives, `INSTALLATION.md`, guide de test et point d'avancement.

## Points bloquants

### 1. « Masquer l'aperçu des liens » casse les liens qui contiennent des parenthèses
Fichier : `frontend/src/discord/liens.js`. Je l'ai reproduit avec Node :

```
"voir https://fr.wikipedia.org/wiki/Paris_(France) ici"
  => "voir <https://fr.wikipedia.org/wiki/Paris_(France>) ici"
"[plan](https://fr.wikipedia.org/wiki/X_(Y))"
  => "[plan](<https://fr.wikipedia.org/wiki/X_(Y>))"
```

- **Lien brut** : `FIN_PONCTUATION` retire toujours le `)` final, même quand il ferme une parenthèse ouverte dans l'adresse.
- **Lien masqué** : `[^\s)]+` s'arrête à la première `)`.

Résultat : l'adresse envoyée à Discord n'est plus la bonne (page introuvable). L'utilisateur ne le voit pas, puisque l'éditeur et l'aperçu montrent le texte d'origine. Les liens Wikipédia avec parenthèses sont courants. Le cas `https://x.fr/*a*` donne lui aussi `<https://x.fr/*a>*`.

### 2. Le sélecteur de fichiers n'a pas le même nom à l'écran et pour l'accessibilité (WCAG 2.5.3, niveau A)
Fichier : `frontend/src/components/FichiersEditeur.vue`.
- **Texte visible** : « ＋ Ajouter une photo ou un fichier ».
- **Nom accessible** (`aria-label`) : « Choisir des photos ou des fichiers sur cet appareil ».

Une personne qui pilote son téléphone à la voix et dit « Ajouter une photo » ne trouve pas le bouton. La maquette contient la même erreur, mais c'est un défaut d'accessibilité. Le guide de test en hérite : son test 2 demande de toucher « Choisir des photos ou des fichiers sur cet appareil », un texte qui n'apparaît nulle part à l'écran.

## Points mineurs

1. **`docs/architecture.md` §5.7 est incomplet.**
   - La liste des modules oublie `discord/fichiers.js`, `discord/options.js`, `discord/liens.js`, `state/fichiers.js`, ainsi que les composants `FichiersEditeur` et `OptionsEnvoi`.
   - Le paragraphe « Compteurs » ne cite pas la jauge Fichiers (nombre et Mo).
   - Le titre de la section dit encore « (v0.3) ».
2. **`docs/securite.md` §2.2 est ambigu.** La phrase « ces images révèlent l'adresse IP du visiteur » vient maintenant juste après le passage sur `blob:`. On peut croire qu'elle vise les photos de l'appareil, alors qu'elle concerne les images `https:` (réserve R1).
3. **Le guide de test a trois écarts avec l'application.**
   - Test 3 : il attend « Envoyé », alors que le bandeau dit « Message envoyé ».
   - Test 4 : il annonce « le total dépasserait 10 Mo ». Ce texte n'apparaît que si un fichier est déjà joint ; seul, un gros fichier donne « il dépasse à lui seul 10 Mo ».
   - Test 2 : voir le point bloquant n° 2.
4. **L'heure de référence n'est pas transmise aux dates de l'aperçu.** `ApercuMessage.vue` reçoit `maintenant` mais ne le passe pas à `TexteDiscord` (texte du message). `ApercuEmbed.vue` ne le passe pas non plus à ses `TexteDiscord` (description, valeur de champ). Une date `R` dans l'aperçu ne peut donc pas être figée dans un test de rendu : elle dépend de l'heure réelle.

## Ce qui est bien fait
- Le texte transformé par le masquage des liens n'existe qu'au moment de l'envoi : l'éditeur et le brouillon ne changent pas, et c'est testé.
- La règle « 404 avec fil, sauf 10015 » est fine et testée.
- Les fichiers restent bien en mémoire seulement, avec un test sur `localStorage`.
- L'interrupteur commun éditeur/envoi, l'exclusion fil/forum annoncée et les erreurs reliées par `aria-describedby` sont propres.
- La documentation de fidélité de l'aperçu est soignée, avec les marques ⚠ là où il faut vérifier sur Discord.
