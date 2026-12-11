import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readFileSync } from 'node:fs'

const version = readFileSync(new URL('../VERSION', import.meta.url), 'utf8').trim()

export default defineConfig({
  root: import.meta.dirname,
  base: './', // chemins relatifs : racine de domaine ou sous-dossier
  publicDir: 'static', // copié tel quel dans public/ (theme-init.js)
  plugins: [vue()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    outDir: '../public',
    emptyOutDir: false, // NE PAS vider public/ (api/, install.php, .htaccess)
    assetsDir: 'assets',
    sourcemap: false,
  },
  test: { environment: 'happy-dom', include: ['tests/unit/**/*.test.js'], globals: false },
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } }, // dev : php -S sur le port 8000
})
