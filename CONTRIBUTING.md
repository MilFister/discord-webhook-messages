# Contribuer

Merci de votre intérêt ! Le projet est rédigé en français : tickets, commits et documentation aussi.

## Poste de développement

Prérequis : **PHP 8.2+** (extensions `json`, `pdo`, `pdo_mysql`, `sodium`), **Composer**, **Node.js et npm**, `git`, `unzip`, `sha256sum`. Une base MariaDB est facultative : sans elle, les scénarios qui en demandent une sont ignorés.

```bash
git clone <adresse-du-dépôt>
cd <dossier>
composer install               # produit vendor/ (non suivi par git)
cd frontend && npm ci && cd .. # outils de l'interface
bash scripts/installer-hooks.sh # active le hook de commit (voir plus bas)
```

- Interface : `frontend/` (Vue 3 + Vite). `npm run dev` la sert en développement ; `npm run build` compile vers `public/` (le résultat **est suivi par git**).
- API : `src/` (PHP, espace de noms `App\`), point d'entrée `public/api/index.php`.
- Aperçu rapide du site : `php -S 127.0.0.1:8080 -t public`. Sans installation, les routes de compte répondent 503 et les contrôles `.htaccess` ne s'appliquent pas.

## Tests

```bash
composer test            # php tests/run.php : tests du site
composer lint            # php -l sur chaque fichier PHP suivi
cd frontend && npm test  # vitest : tests de l'interface
```

Tout changement de comportement s'accompagne d'un test. Les tests n'utilisent **que des liens de webhook et des jetons fictifs** : n'en ajoutez jamais de réels (voir [`SECURITY.md`](SECURITY.md)).

## Modifier le code : passer par `livrer.sh --corriger`

Le code et les fichiers livrés à l'hébergeur (`src/`, `public/`, `frontend/src/`, `INSTALLATION.md`, `LICENSE`, `composer.json`… : liste dans `scripts/fichiers-livres.txt`) sont **protégés** : le hook `.githooks/pre-commit` refuse un commit ordinaire qui les touche.

1. Faites votre modification dans le dossier de travail, **sans la valider**.
2. Lancez :
   ```bash
   bash scripts/livrer.sh --corriger docs/avancement/lot-N.md "fix: description du correctif"
   ```
   Le script compile l'interface, lance tous les tests, reconstruit les archives ZIP et leurs empreintes (`dist/`), met à jour les chiffres dans le point d'avancement, puis fait **un seul commit** ; il termine par `scripts/controle-livraison.sh`.
3. Le message commence par `fix:`, `docs:`, `test:`, `refactor:`, `perf:`, `style:`, `build:` ou `chore:`.

La documentation (`docs/`, `README.md`…) et les tests hors liste se valident par un commit normal.

## Règles

- Pas de secret dans le dépôt : `config/config.local.php`, `.env*` et `storage/*` sont ignorés.
- Respectez la charte et les critères d'accessibilité (zones tactiles de 44 px, contrastes WCAG AA, pas de glisser-déposer obligatoire).
- Aucune dépendance sous licence GPL ou AGPL ; toute nouvelle dépendance met à jour `docs/legal/licences.md` et `public/licences.txt`.
- En contribuant, vous acceptez que votre contribution soit publiée sous la licence [MIT](LICENSE) du projet.
