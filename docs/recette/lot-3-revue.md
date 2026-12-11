# Revue du lot 3 : « Lot 2 — Thèmes, éditeur de texte et envoi (v0.2) »

Branche relue : `main..HEAD`, soit 73 commits jusqu'à `670b060`. La revue précédente s'arrêtait à `fd580cd` et ne demandait qu'une correction mineure. Depuis, deux commits ont été ajoutés :
- `c4f6bd7` : le rapport de revue ;
- `670b060` : la correction de `INSTALLATION.md` et les nouvelles empreintes des archives.

J'ai relancé moi-même tous les contrôles et relu le code et les documents sans m'appuyer sur la revue précédente.

## Contrôles relancés

| Contrôle | Résultat |
|---|---|
| `php tests/run.php` (PHP 8.5.4) | ✔ 31 réussis, 0 échec, 2 ignorés (ils demandent une vraie base) |
| `cd frontend && npm test` | ✔ 185 réussis dans 11 fichiers |
| `npm run build` | ✔ `public/` reste identique à ce qui est commité (`index-CBomqQrs.css`, `index-DghAt5Gf.js`) : le dépôt est propre après le build |
| `node tests/maquettes/contrastes.mjs --strict` | ✔ 0 paire de couleurs en échec, 0 écart de variables |
| `bash scripts/controle-livraison.sh docs/avancement/lot-2.md` | ✔ **CONTRÔLE FINAL RÉUSSI** : les empreintes correspondent aux fichiers `.sha256` et aux archives ; aucun fichier compilé périmé ; les chiffres des tests sont ceux du point d'avancement |
| Archives v0.2.0 | ✔ Ni `docs/`, ni `tests/`, ni `frontend/`, ni configuration locale. Aucun `install.php` dans l'archive de mise à jour (il n'est que dans l'archive complète). Le `INSTALLATION.md` des deux archives est identique à celui de `HEAD` |
| `dist/` | ✔ Ignoré par git |
| `v-html`, `innerHTML`, `console.`, `eval(` dans `frontend/src` | ✔ Aucun |
| `public/index.html` | ✔ Aucun style ni script en ligne. `theme-init.js` est chargé avant le module et le CSS. Chemins relatifs (`./`) |
| Ombres | ✔ Une seule, celle de `.btn.pri`, retirée quand le bouton porte `aria-disabled` |
| `database/`, `config/`, `src/`, `public/.htaccess` | ✔ Aucun changement : `schema.sql` reste rejouable ; la CSP est inchangée (`connect-src 'self' https://discord.com`) |
| Secrets | ✔ Aucun fichier de configuration locale ni secret suivi par git |

## Correction depuis la revue précédente

- **`INSTALLATION.md`** ne renvoie plus à `docs/securite.md`, qui n'est pas livré dans l'archive. L'encadré « Attention aux `.htaccess` » dit en clair :
  - qu'une modification faite à la main dans `public/.htaccess` disparaît à la mise à jour ;
  - qu'il vaut mieux utiliser l'option « Forcer la redirection HTTPS » de cPanel.

  Les archives ont été reconstruites et les empreintes du point d'avancement sont à jour : le script de contrôle le confirme.

## Critères du lot : vérifiés dans le code

- **Charte dans les feuilles de style.**
  - `main.css` importe six feuilles : variables, base, composants, mise en page, aperçu Discord, éditeur.
  - Les bascules à 768 px et à 1 200 px suivent le §6 :
    - sous 768 px : onglets Éditer/Aperçu et barre `.bar` collée en bas ;
    - à partir de 768 px : deux colonnes, avec l'aperçu collant et `.sendbox` ;
    - à partir de 1 200 px : sommaire `nav.rail`.
  - Les grilles utilisent `minmax(0, 1fr)` et `min-width: 0`, ce qui évite le défilement horizontal.
- **Thèmes.**
  - `theme-init.js` est un script bloquant chargé dans le `<head>`, avant le CSS.
  - Le sélecteur du site est un `fieldset` avec légende.
  - L'aperçu a son propre thème : attribut `data-d-theme` sur `.dc`, choix mémorisé.
- **Brouillon.**
  - Il est versionné (`v: 1`) et ne garde qu'une liste fixe de champs : texte, nom, avatar.
  - Un brouillon illisible ou d'une version inconnue est ignoré.
  - La navigation privée est signalée.
  - Le lien du webhook ne passe jamais par `localStorage`.
- **« Nouveau message ».**
  - La confirmation est une vraie boîte `alertdialog` : `aria-modal`, focus sur « Annuler », focus piégé dans la boîte, Échap pour fermer, retour du focus sur le bouton.
  - Le bouton reste utile même quand le message est vide : il vide alors le lien du webhook.
- **Barre d'outils.**
  - Les 15 actions sont réparties en quatre groupes nommés, dans un `role="toolbar"`, avec les flèches, Début et Fin.
  - Les noms accessibles commencent par le texte visible (WCAG 2.5.3).
  - L'assistant de lien masqué refuse les adresses qui ne sont pas `http(s)`, avec un message en français.
  - Les crochets du texte du lien sont échappés.
- **Aperçu.**
  - L'aperçu est construit avec `h()` à partir d'un arbre de jetons : aucun HTML n'est injecté.
  - Les liens sont limités à `http(s)`, avec `rel="noopener noreferrer"`.
  - Les titres du message sont rendus en `div`, pas en vrais titres de page.
  - Le spoiler s'utilise au clavier.
  - La mention « Aperçu indicatif » est toujours présente.
  - La zone défilante est atteignable au clavier (`tabindex="0"`, `role="region"`).
- **Webhook et envoi.**
  - Le lien est analysé strictement : quatre hôtes Discord, ramenés à `discord.com`. Un lien sans `https://` est accepté s'il commence par un de ces hôtes.
  - Le lien n'est affiché que tronqué (`…` suivi des 4 derniers caractères).
  - Le jeton est retiré des détails d'erreur renvoyés par Discord.
  - Les requêtes partent avec `credentials: 'omit'` et `no-referrer`.
  - L'envoi est un POST `?wait=true` avec `allowed_mentions: {parse: []}`.
  - Il n'y a pas de double envoi : l'envoi est bloqué tant qu'un envoi est en cours ou a réussi.
  - Les messages en français couvrent 400, 401/404, 413, 429, l'erreur réseau et les autres codes. Le brouillon est conservé dans tous les cas.
  - Après un envoi réussi, le focus va sur le bandeau du résultat.
- **Compteurs.**
  - Le groupe s'appelle « Limites de Discord ».
  - Les limites viennent toutes de `limits.js` et sont comptées en points de code.
  - Au-delà de la limite, le compteur affiche ✖ avec la classe `.over`.
  - Le bouton passe en `aria-disabled` et son explication `.why` lui est reliée par `aria-describedby`.
- **Pied de page.**
  - Il affiche « Version 0.2.0 », lue dans `VERSION` au moment du build.
  - La place réservée sous la barre collante suit sa hauteur réelle (ResizeObserver, sans style en ligne).
- **Documents.**
  - `INSTALLATION.md` (0.2.0, « Mettre à jour depuis la v0.1 ») et le guide de test v0.2 sont complets : 20 lignes avec « Ce qu'on doit voir », plus « Pas encore dans cette version » et « À signaler ».
  - Le point d'avancement est fidèle (185 tests, 31/0/2, empreintes à jour), en français simple, et dit honnêtement ce qui n'a pas pu être vu dans un navigateur.

## Limite connue (déjà signalée honnêtement)

Personne n'a encore contrôlé l'éditeur dans un vrai navigateur : absence de défilement horizontal de 320 à 1 440 px, cibles de 44 px mesurées. L'atelier n'a pas de navigateur qui fonctionne. Le point d'avancement et la charte §7.4 le disent, et le guide de test fait faire ce contrôle par MilFister. Ce n'est pas un blocage.

## Remarques (aucune correction demandée pour ce lot)

1. **Annonces répétées de l'explication `.why`.** La charte veut un `role="alert"` sur `.why`, et le code le respecte. Mais quand le texte dépasse 2 000 caractères, l'explication change à chaque frappe (« dépasse de N caractères »). Un lecteur d'écran la relit donc à chaque touche, ce qui coupe la saisie. À arbitrer avec la designer au lot suivant, par exemple :
   - garder `role="alert"` pour le passage au-dessus de la limite seulement ;
   - ou annoncer une phrase stable, sans le nombre exact.
2. **429 à l'envoi.** « ↻ Réessayer » est actif tout de suite, alors que le message demande d'attendre N secondes. Discord refusera simplement une nouvelle fois. On pourra désactiver le bouton pendant ce délai plus tard.
3. **Liens de l'aperçu.** Ils s'ouvrent dans un nouvel onglet (`target="_blank"`) sans le signaler aux lecteurs d'écran. On pourra ajouter une mention masquée, comme « (nouvel onglet) ».

## Points forts

- Le lien du webhook est protégé de bout en bout : il reste en mémoire, n'est montré que tronqué, son jeton est retiré des erreurs, et des tests le vérifient.
- L'aperçu n'interprète jamais le texte comme du HTML : il passe par un arbre de jetons rendu avec `h()`.
- Le script de contrôle final empêche tout écart entre le point d'avancement, les archives et les résultats réels des tests.
- L'accessibilité est soignée : toolbar avec navigation au clavier, `alertdialog` complète, focus géré entre les écrans, noms accessibles cohérents avec le texte visible.
