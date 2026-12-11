// Supprime uniquement les fichiers générés par le build précédent.
// Ne touche jamais à public/api, public/install.php, public/.htaccess, etc.
import { rmSync } from 'node:fs'

const pub = new URL('../../public/', import.meta.url)
rmSync(new URL('index.html', pub), { force: true })
rmSync(new URL('assets/', pub), { recursive: true, force: true })
