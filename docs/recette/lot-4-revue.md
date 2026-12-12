# Revue du lot 4 : « Lot 3 — Embeds complets et aperçu fidèle (v0.3) »

**Verdict : approuvé.** Aucun point bloquant. Six corrections mineures restent à faire.

## Ce que j'ai vérifié moi-même

| Contrôle | Résultat |
|---|---|
| `cd frontend && npm test` | **366 tests réussis**, 18 fichiers, 0 échec |
| `php tests/run.php` | **31 réussis**, 0 échec, 2 ignorés (pas de base dans l'atelier) |
| `bash scripts/construire-archive.sh` (dans un clone à part) | Construit sans erreur les deux ZIP et leurs `.sha256`. La compilation redonne exactement les fichiers de `public/` (`index-DUw5qX-X.js`, `index-xt5YBo_g.css`). |
| Contenu des archives | Pas de `docs/`, `tests/`, `frontend/`, `scripts/` ni configuration locale. `storage/` ne garde que `.gitkeep` et `.htaccess`. `install.php` est absent de l'archive de mise à jour. |
| `bash scripts/controle-livraison.sh docs/avancement/lot-3.md` dans `/work` | **CONTRÔLE FINAL RÉUSSI** : empreintes et nombres de tests identiques au document |
| `database/schema.sql`, `public/.htaccess` (CSP) | Inchangés. `img-src https:` existait déjà (réserve R1), et c'est écrit dans `architecture.md` §5.7. |
| `public/` | Aucun `console.log`, aucune page de démonstration, version 0.3.0 présente dans le JS compilé. Chemins relatifs (`./assets/…`). |
| Secrets | Aucun lien de webhook réel ni mot de passe dans le diff. Les messages de référence n'utilisent que `example.com`/`example.org`, `placehold.co` et des identifiants inventés. |
| Outil `tests/navigateur/apercu-reference.html` | Le serveur `npm run navigateur` répond bien (page et module servis). Le lien du webhook n'est jamais enregistré et l'outil n'a aucune fonction de suppression. Le rendu à l'écran n'a pas été vérifié : pas de navigateur dans l'atelier, et le lot l'admet honnêtement. |

## Critères, tâche par tâche

- **Messages de référence, fidélité de l'aperçu, styles** : conforme.
  - `docs/apercu-fidelite.md` est complet : ordre des blocs, grille 3 ou 2 colonnes, miniature, image, pied et date, mise en forme par zone, clair et sombre. Les points incertains sont signalés (⚠) et repris dans un tableau au §12.
  - Les 10 messages ont tous la forme `{ id, titre, but, corps }`.
  - `embeds.css` est importé dans `main.css`.
  - Les seules couleurs écrites en dur sont celles de la charte §2.3.
  - Les cibles tactiles font au moins 44 px.
- **Modèle** : conforme.
  - Toutes les actions respectent les plafonds, et l'annulation de la dernière suppression de champ existe.
  - Toutes les limites viennent de `limits.js`.
  - Le total est compté en points de code, sur titre, description, champs, pied et nom d'auteur.
  - `raisonIndisponible` couvre les 5 cas demandés, et un message fait seulement d'embeds est envoyable (vérifié).
  - `construireCorps` envoie la couleur en entier, la date en ISO, sans identifiants locaux, avec `allowed_mentions {parse: []}`.
  - L'aller-retour `corpsVersEtat` → `construireCorps` est testé sur les 10 messages.
  - Brouillon v2 : migration de la v1, brouillon corrompu ignoré, embeds nettoyés à la lecture.
- **Éditeur** : conforme à la maquette (classes, libellés, ordre des réglages).
  - Les identifiants sont uniques, dérivés de l'identifiant local de chaque embed.
  - Une annonce `aria-live` suit chaque action, et le focus est géré à chaque fois.
  - La suppression d'un embed demande une confirmation nommée (Échap annule).
  - Les erreurs s'affichent près du champ, avec `aria-invalid` et `aria-describedby`.
  - Aucun glisser-déposer.
- **Aperçu** : conforme.
  - Ni `v-html` ni `innerHTML`.
  - Liens en http(s) seulement, avec `rel="noopener noreferrer nofollow"`.
  - Images en https seulement, avec `referrerpolicy="no-referrer"`, texte alternatif et repli en cas d'erreur.
  - Grille en 12 colonnes : `sp4` / `sp6` / `f`.
  - Le bloc « Comparer » existe et la mention « aperçu indicatif » reste visible.
- **Intégration** : conforme.
  - Les compteurs Embeds et Total sont dans la barre, le bloc d'envoi et l'écran d'envoi.
  - Un test simule l'envoi de 2 embeds complets.
  - En cas de refus (erreur 400), le message est en français et désigne l'embed et le champ en cause.
  - VERSION et package.json valent 0.3.0.
- **Livraison** : conforme.
  - `INSTALLATION.md` contient « Mettre à jour depuis la v0.2 ».
  - Le guide de test couvre tous les thèmes demandés.
  - Le point d'avancement donne les nombres réels et des empreintes exactes.

## Points mineurs

1. **Monter et Descendre aux bornes, sans explication** (`EmbedCarte.vue`, `ChampEmbed.vue`) : les boutons sont bien en `aria-disabled`, mais rien n'explique pourquoi. Avec un lecteur d'écran, on entend seulement « Monter, indisponible ». La maquette n'en montre pas, mais le critère demande une explication aux bornes. La limite de 10 et de 25 en a déjà une.
2. **Ordre des pastilles différent de la maquette et de la charte** : la maquette et la charte §2.3 donnent Orange, Rouge, Jaune, Vert, Bleu, Violet, Gris. Le code (`COULEURS` dans `embeds.js`) donne Orange, Bleu, Vert, Rouge, Jaune, Violet, Gris.
3. **`role="alert"` sur la raison d'envoi** (`#why-envoi`, `EditeurMessage.vue`) : avec les embeds, cette raison change sans cesse pendant la saisie. Elle s'affiche dès l'ajout d'un embed vide, puis à chaque champ à moitié rempli. Au-delà d'une limite, le nombre de caractères en trop change à chaque frappe. Le lecteur d'écran est donc interrompu en permanence. Le défaut existait déjà en v0.2, mais ce lot l'aggrave.
4. **Préfixe « ✖ » incohérent** : `raisonEmbeds` ajoute « ✖ » seulement pour les problèmes globaux (total dépassé, trop d'embeds). Aucune autre raison de `raisonIndisponible` n'en a.
5. **Auteur sans nom affiché dans l'aperçu** : `ApercuEmbed` (`aAuteur`) et `embedAffichable` affichent un auteur réduit à son icône. Or `construireEmbed` retire cet auteur à l'envoi, et Discord ne l'afficherait pas. L'envoi est bien bloqué par la validation, mais l'aperçu montre un rendu qui n'existera jamais.
6. **Commentaire faux dans `apercu-discord.css`** : il décrit le marquage `.em > .ea + .top3`, alors que `.ea` est placé dans `.top3` (et doit y rester pour que la miniature couvre aussi l'auteur).

## Remarques, sans correction demandée

- Les ZIP ne sont pas reproductibles d'un clone à l'autre, car les dates des fichiers changent. Les empreintes ne valent donc que pour les archives de `/work/dist`. C'est cohérent avec le contrôle de livraison.
- `isoVersDate` perd les secondes d'une date relue. C'est sans effet pour la v0.3 ; à garder en tête pour le rechargement des messages suivis (v0.6).
- Il reste à confirmer en vrai l'envoi d'embeds, l'outil de comparaison et le rendu de 320 à 1 440 px. Le point d'avancement le dit clairement.
