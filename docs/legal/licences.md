# Licences des dépendances livrées — Webhook Messages (v1.0)

> ⚠️ Ce n'est pas un avis juridique. Inventaire établi le 12 décembre 2026 à partir des fichiers du dépôt (`composer.lock`, `frontend/package-lock.json`, fichiers `LICENSE` de `frontend/node_modules/`, bundle `public/assets/`).

## Résultat

- **Aucune licence GPL ou AGPL n'est livrée**, ni dans les dépendances de production ni dans les outils de construction.
- Composants tiers **livrés** (tous MIT) : **Vue 3**, compilée dans `public/assets/` ; la petite **aide de préchargement de Vite** (`modulepreload`), incluse dans le bundle ; l'**autoloader de Composer** (`vendor/composer/`).
- **Aucune police embarquée** : les piles de polices du site (`--font-texte`, `--font-titre`, `--font-mono` dans `public/assets/index-*.css`) ne nomment que des polices du système (system-ui, Palatino, Georgia, ui-monospace…). Aucun `@font-face`, aucun fichier de police dans `frontend/static/` ni `public/assets/`.
- **Aucun paquet Composer** livré (seul l'autoloader généré par Composer l'est, voir §1).
- `public/licences.txt` reprend ce résultat en texte brut, avec le texte de la licence MIT, et part chez l'hébergeur.

## 1. PHP (Composer)

`composer.lock` : liste `packages` vide (et `packages-dev` vide). `vendor/` ne contient que l'autoloader généré, **qui est lui-même un composant tiers livré** : `vendor/composer/` (`ClassLoader.php`, `InstalledVersions.php`, `autoload_*.php`, `platform_check.php`) est du code de Composer, sous licence MIT (le fichier `vendor/composer/LICENSE` est inclus dans l'archive). Extensions PHP requises (`json`, `pdo`, `pdo_mysql`, `sodium`) : fournies par PHP lui-même (licence PHP), non livrées avec le site.

| Nom | Version | Licence | Copyright | Livré |
|---|---|---|---|---|
| (aucun paquet de production) | — | — | — | — |
| Autoloader de Composer (`vendor/composer/`) | généré à l'installation | MIT | © Nils Adermann, Jordi Boggiano | oui (`vendor/composer/LICENSE` inclus ; texte aussi dans `public/licences.txt`) |

## 2. Front-end livré (dépendances de production)

`frontend/package.json` : une seule dépendance de production, `vue ^3.5.47`. Vérification du bundle `public/assets/index-*.js` : il embarque le **moteur d'exécution** de Vue (pas le compilateur de modèles : les composants sont précompilés), donc les paquets ci-dessous.

| Nom | Version | Licence | Copyright | Texte à joindre |
|---|---|---|---|---|
| vue | 3.5.47 | MIT | © 2018-présent Yuxi (Evan) You | oui (`public/licences.txt`) |
| @vue/runtime-dom | 3.5.47 | MIT | idem | idem |
| @vue/runtime-core | 3.5.47 | MIT | idem | idem |
| @vue/reactivity | 3.5.47 | MIT | idem | idem |
| @vue/shared | 3.5.47 | MIT | idem | idem |

Licences lues dans `frontend/node_modules/<paquet>/LICENSE` (texte MIT identique pour les cinq).

Le bundle contient aussi, hors paquets Vue, l'**aide de préchargement de Vite** (polyfill `modulepreload`), reconnaissable à `modulepreload` dans `public/assets/index-*.js` :

| Nom | Version | Licence | Copyright | Texte à joindre |
|---|---|---|---|---|
| vite (aide `modulepreload`) | voir `frontend/package-lock.json` | MIT | © 2019-présent VoidZero Inc. et contributeurs de Vite | oui (`public/licences.txt`) |

## 3. Outils de construction et de test (non livrés)

Utilisés pour fabriquer `public/assets/`, absents de l'archive de livraison. Indiqués pour mémoire ; aucune licence copyleft.

| Nom | Version installée | Licence |
|---|---|---|
| @vue/compiler-sfc, compiler-dom, compiler-core, server-renderer | 3.5.47 | MIT |
| @babel/parser, @babel/types, helper-string-parser, helper-validator-identifier | 7.29.x | MIT |
| estree-walker | 2.0.2 | MIT |
| magic-string | 0.30.21 | MIT |
| @jridgewell/sourcemap-codec | 1.6.0 | MIT |
| csstype | 3.2.4 | MIT |
| postcss | 8.5.34 | MIT |
| nanoid | 3.3.20 | MIT |
| picocolors | 1.1.1 | ISC |
| source-map-js | 1.3.0 | BSD-3-Clause |
| entities | 7.0.1 | BSD-2-Clause |
| vite, @vitejs/plugin-vue, vitest, @vue/test-utils, happy-dom | voir `package-lock.json` | non relevée une à une ; arbre complet sans GPL/AGPL (voir ci-dessous) |

**Contrôle de tout l'arbre** (`frontend/package-lock.json`, champ `license` des 109 entrées) : 83 MIT, 12 MPL-2.0, 6 ISC, 4 BlueOak-1.0.0, 2 Apache-2.0, 1 BSD-2-Clause, 1 BSD-3-Clause. **Aucune GPL, LGPL ni AGPL.** Les paquets MPL-2.0 (copyleft faible, par fichier) sont des binaires de construction (par exemple lightningcss, outil de vite) : ils ne sont **pas livrés** et leur code n'est pas dans `public/assets/`. Les paquets vite, vitest, @vitejs/plugin-vue, @vue/test-utils et happy-dom n'ont pas été relus un par un : ils sont absents de la livraison.

## 4. Autres éléments

| Élément | Statut |
|---|---|
| Logos, icônes, polices de Discord | Aucun repris : l'aperçu reproduit la mise en page seulement. « Service non affilié à Discord » est indiqué dans le pied de page. |
| Images et illustrations | Aucune ressource tierce chargée par le site. |
| Code PHP et Vue du projet | MIT (`LICENSE`, `composer.json` : `MIT`), © 2026 MilFister. Le fichier `LICENSE` part dans les archives. |

## 5. Mise à jour de l'inventaire

À refaire à chaque ajout de dépendance : `composer.lock`, `frontend/package.json`, puis `public/licences.txt`. Toute licence GPL ou AGPL est à **refuser sans accord de MilFister**.
