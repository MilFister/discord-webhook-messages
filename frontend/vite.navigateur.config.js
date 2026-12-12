// Serveur de développement de l'outil de comparaison tests/navigateur/apercu-reference.html (jamais livré, jamais compilé).
// Lancer : cd frontend && npm run navigateur, puis ouvrir http://localhost:5174/tests/navigateur/apercu-reference.html
// La racine est celle du dépôt pour que la page, hors de frontend/, serve les vrais composants et les vraies feuilles de style.
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  root: new URL('..', import.meta.url).pathname,
  publicDir: false,
  plugins: [vue()],
  resolve: { alias: [{ find: /^vue$/, replacement: new URL('./node_modules/vue/dist/vue.runtime.esm-bundler.js', import.meta.url).pathname }] },
  optimizeDeps: { entries: ['tests/navigateur/apercu-reference.js'] },
  // Sans HMR : la page a une CSP stricte (script-src 'self'), sans connexion WebSocket ni style en ligne.
  server: { port: 5174, strictPort: true, hmr: false, fs: { allow: [new URL('..', import.meta.url).pathname] } },
})
