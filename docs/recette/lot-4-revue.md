# Revue du lot 4 : « Lot 3 — Embeds complets et aperçu fidèle (v0.3) », 3ᵉ passage

**Verdict : à corriger.** Deux points bloquent la livraison, et ils sont liés :
- l'interface compilée (`public/`) n'est plus à jour ;
- les archives et le point d'avancement sont périmés.

Le code source, lui, est correct.

## Ce que j'ai vérifié moi-même

| Contrôle | Résultat |
|---|---|
| `cd frontend && npm test` | **375 réussis**, 18 fichiers, 0 échec |
| `php tests/run.php` (PHP 8.5.4) | **31 réussis**, 0 échec, 2 ignorés (pas de base dans l'atelier) |
| Recompilation dans un clone à part (`npm run build`) | Elle donne `index-JQwdQye2.js` et `index-BKWtfHxy.css`. Le dépôt contient encore `index-r_587OYp.js` et `index-xt5YBo_g.css` : **`public/` est périmé**. |
| `bash scripts/controle-livraison.sh docs/avancement/lot-3.md` | **ÉCHEC** (détail plus bas) |
| `database/schema.sql`, CSP de `public/.htaccess` | Inchangés |
| `public/` | Aucun `console.log`, aucune page de démonstration, version 0.3.0 présente |
| Messages de référence | 10 messages, sans lien de webhook ni donnée personnelle |
| Corrections de la revue précédente | Les quatre sont faites **dans les sources** : guide de test, zone live permanente (`#why-envoi` et `#why-envoi-bar` restent dans le DOM), embed réduit à une date, phrase visible `.hint` aux bornes. Des tests les couvrent. |

## Points bloquants

### 1. `public/` n'a pas été recompilé après le dernier commit

Le commit `dd23d5d` (phrase visible aux bornes de Monter et Descendre) modifie trois fichiers sans recompiler `public/` :
- `ChampEmbed.vue` ;
- `EmbedCarte.vue` ;
- `embeds.css` (règles `.body > .hint`, `details.fld .in > .hint`).

Le site livré n'afficherait donc pas la phrase « Déjà en première position » ni « Déjà en dernière position ». Il garderait l'ancien texte réservé aux lecteurs d'écran. La correction serait faite dans les sources, mais absente chez MilFister.

### 2. Les archives et le point d'avancement sont périmés

Les archives de `dist/` ont été construites avant les commits `68e44d3`, `9eac69e` et `dd23d5d`. Elles contiennent même `index-vlwx_Tfc.js`, plus ancien que le `public/` actuel. Voici la sortie du contrôle :

```
✘ discord-webhook-messages-v0.3.0.zip ne contient pas public/assets/index-r_587OYp.js
✘ discord-webhook-messages-v0.3.0-mise-a-jour.zip ne contient pas public/assets/index-r_587OYp.js
✘ … contiennent des fichiers compilés périmés : public/assets/index-vlwx_Tfc.js
✘ interface : réel = 375 tests dans 18 fichiers ; docs/avancement/lot-3.md annonce autre chose
CONTRÔLE FINAL EN ÉCHEC
```

Trois critères de la livraison ne sont donc pas remplis :
- les empreintes doivent être celles des archives construites en dernier ;
- les nombres de tests doivent être exacts (371 annoncés, 375 en réalité) ;
- `controle-livraison.sh` doit passer.

De plus, `docs/avancement/lot-3.md` ne parle que des « six corrections ». Il ne mentionne pas les quatre corrections suivantes :
- guide de test remis en accord avec l'interface ;
- zone live permanente pour la raison d'envoi grisé ;
- embed réduit à une date, aligné sur la validation ;
- phrase visible aux bornes.

Les points 1 et 2 se corrigent ensemble, dans cet ordre : recompiler, enregistrer, reconstruire les archives, mettre à jour le document, enregistrer, contrôler.

## Points mineurs

1. **Indentation** dans `frontend/src/components/EditeurMessage.vue`, lignes 329 à 331. Le bloc `#why-envoi-bar` est indenté de 8 à 10 espaces au lieu de 4 et 6, comme s'il était copié de la `sendbox`. C'est sans effet, mais peu lisible.
2. **Phrase « Seul élément : rien à déplacer. »** (`EmbedCarte.vue`, `ChampEmbed.vue`). « Élément » est vague pour MilFister. « Seul embed : rien à déplacer. » ou « Seul champ : rien à déplacer. » serait plus clair, comme les autres phrases qui nomment l'embed ou le champ.
3. **Paramètre inutile** : dans `ChampEmbed.vue`, `agir(e, ok, nomEvent)` reçoit `$event` sans s'en servir.

## Remarques, sans correction demandée

- La raison d'envoi grisé (`role="status"`, polie) est relue à chaque frappe tant qu'un dépassement est en cours, car le nombre de caractères change. C'est acceptable en mode poli, mais à surveiller lors d'un test au lecteur d'écran.
- Sur mobile comme sur ordinateur, une seule des deux zones `#why-envoi` et `#why-envoi-bar` est visible (`.pv .sendbox` est masqué sous 768 px, `.bar` au-dessus). Il n'y a donc pas de double annonce.
- La couleur libre passe par `:style` avec `--ec`. Vue l'applique par `style.setProperty` (CSSOM), ce que la CSP `style-src 'self'` permet. Il n'y a pas d'attribut `style` dans le HTML.
- Le point d'avancement dit bien ce qui n'a pas pu être vérifié :
  - le rendu dans un vrai navigateur, de 320 à 1 440 px ;
  - l'envoi réel d'embeds ;
  - l'outil de comparaison ;
  - un vrai compte o2switch.
