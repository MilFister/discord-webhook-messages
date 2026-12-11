# Revue du lot 3 : « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) » (version 11)

Branche relue : `main..HEAD`, soit 71 commits jusqu'à `fd580cd`. La revue précédente (version 10) s'arrêtait à `4bbb1b8`. Elle avait bloqué le lot parce que la v0.3 (embeds) avait été livrée sur la branche de la v0.2. Cette version vérifie donc d'abord que ce point est corrigé, puis reprend les critères.

## Contrôles relancés

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✔ 31 réussis, 0 échec, 2 ignorés (ils demandent une vraie base) |
| `cd frontend && npm test` | ✔ 185 réussis dans 11 fichiers |
| `npm run build` | ✔ `public/` identique au contenu commité (`index-CBomqQrs.css`, `index-DghAt5Gf.js`) |
| `node tests/maquettes/contrastes.mjs --strict` | ✔ 0 paire en échec, 0 écart de variables |
| `bash scripts/controle-livraison.sh docs/avancement/lot-2.md` | ✔ **CONTRÔLE FINAL RÉUSSI** : dépôt propre ; empreintes = `.sha256` = archives ; aucun fichier compilé périmé ; chiffres des tests conformes |
| Version | ✔ 0.2.0 dans `VERSION`, `package.json` et `package-lock.json` ; le JS compilé affiche « Version 0.2.0 » |
| Contenu des archives v0.2.0 | ✔ Ni `docs/`, ni `tests/`, ni `frontend/`, ni `config.local.php`. Pas d'`install.php` dans l'archive de mise à jour. `INSTALLATION.md`, `VERSION`, `public/index.html` et `theme-init.js` sont identiques à ceux de `HEAD` |
| `dist/` | ✔ Ignoré par git |
| `v-html`, `innerHTML`, `console.`, `eval(` dans `frontend/src` | ✔ Aucun |
| `npm audit` | ✔ 0 vulnérabilité |
| `database/`, `config/`, `src/`, `public/.htaccess` | ✔ Aucun changement : `schema.sql` reste rejouable, la CSP est inchangée (`connect-src 'self' https://discord.com`) |
| Analyseur face à des textes piégés (10 000 à 18 000 caractères : marqueurs non fermés, crochets, parenthèses, accents graves) | ✔ 200 ms au pire, aucun blocage |

## Point bloquant de la version 10 : corrigé

- **Retrait de la v0.3.** Les six commits de la v0.3 sont annulés par `git revert` (`72d546f` à `f0e5707`), sans réécriture de l'historique. Entre `27dc36c` (validation des maquettes) et `HEAD`, il ne reste que :
  - la correction des noms accessibles ;
  - les `overrides` de dépendances ;
  - la décision « plan B inutile » dans l'architecture ;
  - la mise à jour du point d'avancement et des documents.

  Plus aucun fichier d'embed dans `frontend/src`. Les seules mentions d'embeds restantes sont les limites de `limits.js` et des commentaires prévus depuis le début.
- **Noms accessibles (WCAG 2.5.3).** « H1, titre niveau 1 », « H2, titre niveau 2 », « H3, titre niveau 3 » et « 1. Liste numérotée » commencent bien par le texte visible. Le test vérifie aussi, de façon générale, tous les boutons dont le texte visible est un mot.
- **Point d'avancement.** Il est fidèle :
  - les chiffres (185 dans 11 fichiers ; 31/0/2) sont vérifiés par le script ;
  - les empreintes sont à jour ;
  - les maquettes sont validées et l'envoi réel est confirmé par MilFister le 11 décembre 2026 ;
  - la liste « Ce que l'on attend de toi » est réduite au seul test non bloquant.
- **Licences.** `docs/architecture.md` §5.3 cite maintenant BlueOak-1.0.0 (`glob`, `minimatch`) et précise que ces paquets ne servent qu'au développement.

## Critères du lot : récapitulatif

- **Charte dans les feuilles de style.**
  - Six feuilles importées par `main.css` : variables, base, composants, mise en page, éditeur, aperçu Discord.
  - Variables du §2.1 et `--d-*` en clair et en sombre.
  - Bascules à 768 et 1 200 px conformes au §6.
  - Une seule ombre, celle de `.btn.pri` ; elle est retirée sur `aria-disabled`.
  - Contrastes vérifiés.
- **Thèmes.** `theme-init.js` est chargé avant le CSS, sans script en ligne. L'aperçu a son propre thème, mémorisé.
- **Brouillon.**
  - Seuls `content`, `username` et `avatar_url` passent, via une liste blanche ;
  - un brouillon corrompu ou d'une version inconnue est ignoré ;
  - le lien du webhook n'est jamais stocké, et un test le vérifie.
- **« Nouveau message ».** `alertdialog`, focus sur « Annuler », Échap, retour du focus ; le lien est vidé aussi.
- **Aperçu.**
  - Arbre de jetons rendu par `h()`, sans aucun HTML injecté ;
  - liens limités à `http(s)` ;
  - titres rendus en `div` ;
  - spoiler utilisable au clavier ;
  - mention « Aperçu indicatif ».
- **Webhook.**
  - Analyse stricte du lien, avec quatre hôtes Discord ;
  - lien affiché tronqué (`…` + 4 caractères) ;
  - jeton retiré des détails d'erreur renvoyés par Discord ;
  - `credentials: 'omit'` et `no-referrer` ;
  - POST `?wait=true` avec `allowed_mentions: {parse: []}` ;
  - pas de double envoi (garde sur l'état `envoi` / `ok`) ;
  - messages en français pour 400, 401/404, 413, 429, erreur réseau et autres codes.
- **Documents.** `INSTALLATION.md` (0.2.0 et « Mettre à jour depuis la v0.1 ») et le guide de test v0.2 (20 lignes, « Ce qu'on doit voir », « Pas encore dans cette version », « À signaler ») sont conformes.

## Limite connue (déjà signalée honnêtement)

Le contrôle visuel de l'éditeur dans un navigateur n'a pas pu être fait : pas de défilement horizontal de 320 à 1 440 px, cibles de 44 px mesurées. Il n'y a toujours aucun navigateur dans l'atelier, ce que j'ai vérifié de mon côté. Le point d'avancement et la charte §7.4 le disent clairement. Le guide de test v0.2 fait faire ce contrôle par MilFister. Ce n'est pas un blocage.

## Point mineur

### 1. `INSTALLATION.md` renvoie à un document qui n'est pas livré

La remarque « Attention aux `.htaccess` » (section « Mettre à jour plus tard ») renvoie à `docs/securite.md` §3.1. Or `docs/` n'est pas dans l'archive : MilFister, qui lit ce fichier dans l'archive, ne peut pas ouvrir la référence. Le défaut existait déjà en v0.1, mais ce fichier est livré avec ce lot. Il suffit d'écrire les lignes à décommenter (ou de renvoyer seulement à l'option cPanel « Forcer la redirection HTTPS »).

## Remarques (aucune correction demandée)

- `docs/recette/lot-3-revue.md` est encore la version 10 : elle décrit l'état avec la v0.3. Le présent rapport la remplace.
- `Compteurs.vue` garde une liaison `:style` (`--p` de la jauge). L'architecture (§10.3) l'autorise explicitement, car elle passe par le DOM et non par un attribut en ligne, et la CSP n'est pas touchée. Au lot de la v0.3, il faudra trancher une fois pour toutes entre cette règle et la préférence de l'équipe pour les classes ou les attributs `data-`.
- Après une erreur 429 à l'envoi, « ↻ Réessayer » est actif tout de suite, alors que le message demande d'attendre N secondes. Discord refusera simplement à nouveau. On pourra désactiver le bouton pendant ce délai dans un lot suivant.

## Points forts

- Le retrait de la v0.3 est propre et traçable : tout passe par des `revert`, et le travail des embeds reste dans l'historique pour le lot suivant.
- Le contrôle final automatique de livraison empêche désormais tout écart entre le point d'avancement et les archives réelles.
- La sécurité du lien du webhook est tenue de bout en bout : mémoire seule, troncature, jeton retiré des messages d'erreur, tests dédiés.
