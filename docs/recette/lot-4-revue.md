# Revue du lot 4 : « Lot 3 — Embeds complets et aperçu fidèle (v0.3) »

**Verdict : à corriger.** Un point bloque la livraison : les archives et le point d'avancement ne correspondent plus au code. Il y a aussi quatre points mineurs.

## Ce que j'ai vérifié moi-même

| Contrôle | Résultat |
|---|---|
| `cd frontend && npm test` | **371 réussis**, 18 fichiers, 0 échec |
| `php tests/run.php` (PHP 8.5.4) | **31 réussis**, 0 échec, 2 ignorés (pas de base dans l'atelier) |
| Recompilation de l'interface dans un dossier à part | Elle donne exactement `index-vlwx_Tfc.js` et `index-xt5YBo_g.css`, les fichiers de `public/` : `public/` est à jour. |
| `bash scripts/construire-archive.sh` dans un clone à part | Construit sans erreur les deux ZIP et leurs `.sha256`. Ni `docs/`, ni `tests/`, ni `frontend/`, ni `scripts/`, ni `.vite`, ni `config.local.php`. `storage/` ne garde que `.gitkeep` et `.htaccess`. L'archive de mise à jour ne contient pas `install.php`. |
| **`bash scripts/controle-livraison.sh docs/avancement/lot-3.md`** | **ÉCHEC**, détaillé plus bas |
| `database/schema.sql`, `public/.htaccess` (CSP) | Inchangés |
| VERSION, `package.json`, `package-lock.json`, JS compilé | 0.3.0 partout. Aucun `console.log` dans `public/`, aucune page de démonstration. |
| Limites | Aucun nombre de limite répété hors de `limits.js` (seulement dans des commentaires). |
| Six corrections de la revue précédente | Toutes faites et couvertes par un test chacune : explication des bornes de Monter et Descendre en `aria-describedby`, ordre des pastilles, `role="status"`, « ✖ » retiré, auteur réduit à son icône non affiché, commentaire CSS corrigé. |

## Point bloquant

### Les archives et le point d'avancement sont périmés

Les archives et `docs/avancement/lot-3.md` datent du commit 8d7d12e (00:24). Six commits de correction ont suivi, et chacun a recompilé `public/`. Résultat du contrôle de livraison :

```
✘ discord-webhook-messages-v0.3.0.zip ne contient pas public/assets/index-vlwx_Tfc.js
✘ discord-webhook-messages-v0.3.0-mise-a-jour.zip ne contient pas public/assets/index-vlwx_Tfc.js
✘ … contiennent des fichiers compilés périmés : public/assets/index-DUw5qX-X.js
✘ interface : réel = 371 tests dans 18 fichiers ; docs/avancement/lot-3.md annonce autre chose (366)
CONTRÔLE FINAL EN ÉCHEC
```

Si on livre en l'état, MilFister reçoit une interface **sans les six corrections**, et le point d'avancement donne un nombre de tests faux. Le lot ne remplit donc pas trois critères de la livraison :

- les empreintes doivent être identiques à celles des archives construites en dernier ;
- le point d'avancement doit donner les nombres exacts ;
- les contrôles de `controle-livraison.sh` doivent passer.

## Points mineurs

1. **Le guide de test n'est plus à jour** (`docs/livraisons/v0.3-guide-de-test.md`) :
   - **Test 10** : il donne l'ancien ordre des pastilles (Orange, Bleu, Vert, Rouge…). Le bon ordre est Orange, Rouge, Jaune, Vert, Bleu, Violet, Gris.
   - **Test 8** : il parle d'un bouton « Supprimer (✕) ». Le vrai bouton s'appelle « 🗑 Supprimer l'embed N ».
   - **Test 15** : il dit que la limite de 6 000 caractères porte sur « tout le message : texte et embeds ». C'est faux : le total ne compte que les embeds, et le texte a sa propre limite de 2 000. MilFister risque de tester la mauvaise limite.
   - **Test 21** : il propose d'envoyer un embed vide pour voir le refus de Discord. Or le site bloque cet envoi avant Discord. Et Discord accepte une adresse d'image qui n'existe pas. Le test ne peut donc pas montrer ce qu'il annonce.
2. **`role="status"` sur un élément créé à la volée** (`#why-envoi`, `#why-envoi-bar` dans `EditeurMessage.vue`) : le paragraphe est créé avec `v-if` en même temps que son texte. Or beaucoup de lecteurs d'écran n'annoncent pas une zone `status` insérée déjà remplie. La première raison risque donc de ne jamais être lue. Elle reste heureusement reliée au bouton par `aria-describedby`.
3. **Embed qui n'a qu'une date** : l'aperçu le dessine, car `embedAffichable` compte la date. Mais la validation le déclare vide (`embedEstVide` ne compte pas la date) et `construireEmbeds` le retirerait. L'aperçu montre donc une carte qui ne partira pas. C'est le même genre d'écart que celui corrigé pour l'auteur réduit à son icône.
4. **L'explication des bornes est invisible** : « Déjà en première position » et « Déjà en dernière position » ne sont lus que par les lecteurs d'écran (`.vh`). Les autres limites ont une phrase visible (« Limite atteinte… »). Les boutons Monter et Descendre grisés n'ont rien à l'écran.

## Remarques, sans correction demandée

- L'avatar du message accepte encore `http://`. Ce n'est pas nouveau (déjà en v0.2), et la CSP `img-src https:` le bloque de toute façon.
- Le serveur de l'outil de comparaison (`vite.navigateur.config.js`) part de la racine du dépôt et sert tous ses fichiers, mais seulement sur `localhost`. Il faut éviter de le lancer avec `--host`.
- Ce qui n'a pas pu être vérifié est bien dit dans le point d'avancement : rendu dans un vrai navigateur, envoi réel d'embeds, outil de comparaison, de 320 à 1 440 px.
