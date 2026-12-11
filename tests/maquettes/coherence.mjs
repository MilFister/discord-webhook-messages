#!/usr/bin/env node
// Cohérence des maquettes de docs/maquettes/ : liens, thème, variables de couleur, pied de page, page d'entrée.
// Usage : node tests/maquettes/coherence.mjs   (code de sortie 1 au premier écart)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dossier = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'maquettes');
const lire = (f) => readFileSync(join(dossier, f), 'utf8');
const pages = readdirSync(dossier).filter((f) => f.endsWith('.html')).sort();
const erreurs = [];
const ko = (f, m) => erreurs.push(`${f} : ${m}`);

// --- Variables de la charte (§2.1 et §2.2) : « | `--x` | … | `clair` | `sombre` | »
const charte = lire('charte.md');
const attendu = { clair: {}, sombre: {} };
for (const l of charte.split('\n')) {
  const m = l.match(/^\|\s*`--([a-z0-9-]+)`\s*\|.*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*`(#[0-9A-Fa-f]{6})`\s*\|\s*$/);
  if (m) { attendu.clair[m[1]] = m[2].toUpperCase(); attendu.sombre[m[1]] = m[3].toUpperCase(); }
}
if (Object.keys(attendu.clair).length < 30) ko('charte.md', `seulement ${Object.keys(attendu.clair).length} variables lues`);

const bloc = (css, sel) => {
  const i = css.indexOf(sel + '{');
  if (i < 0) return null;
  const v = {};
  for (const m of css.slice(i + sel.length + 1, css.indexOf('}', i)).matchAll(/--([a-z0-9-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2].toUpperCase();
  return v;
};
const ids = {};
for (const f of pages) ids[f] = new Set([...lire(f).matchAll(/\bid=(['"])(.*?)\1/g)].map((m) => m[2]));

const piedRef = lire('editeur-mobile.html').match(/<footer.*?<\/footer>/s)?.[0];
let nbVars = 0;

for (const f of pages) {
  const s = lire(f);
  const css = s.slice(0, s.indexOf('</style>'));
  // Ni script ni ressource externe
  if (/<script/i.test(s)) ko(f, 'contient <script>');
  if (/(src|href)=['"]\s*(https?:)?\/\//i.test(s) || /url\(\s*['"]?(https?:)?\/\//i.test(s) || /@import/i.test(s) || /<link\b/i.test(s)) ko(f, 'ressource externe');
  // Liens
  for (const m of s.matchAll(/href=(['"])(.*?)\1/g)) {
    const h = m[2];
    if (h === '#' || /^mailto:/.test(h)) { if (h === '#') ko(f, 'lien vide href="#"'); continue; }
    const [p, a] = h.split('#');
    const cible = p || f;
    if (!existsSync(join(dossier, cible))) { ko(f, `lien cassé : ${h}`); continue; }
    if (a && cible.endsWith('.html') && !ids[cible].has(a)) ko(f, `ancre absente : ${h}`);
  }
  // Variables de couleur
  const clair = bloc(css, ':root');
  const sombre = bloc(css, ':root:has(#th-dark:checked)');
  const auto = bloc(css.slice(css.indexOf('@media(prefers-color-scheme:dark)')), ':root:has(#th-auto:checked)');
  for (const [nom, b, ref] of [['clair', clair, attendu.clair], ['sombre', sombre, attendu.sombre], ['automatique', auto, attendu.sombre]]) {
    if (!b) { ko(f, `bloc ${nom} introuvable`); continue; }
    for (const [k, v] of Object.entries(b)) {
      nbVars++;
      if (!ref[k]) ko(f, `variable --${k} absente de la charte`);
      else if (ref[k] !== v) ko(f, `--${k} (${nom}) = ${v}, la charte dit ${ref[k]}`);
    }
  }
  for (const k of Object.keys(attendu.clair).filter((k) => !k.startsWith('d-'))) if (!(clair && k in clair)) ko(f, `variable --${k} non déclarée`);
  // Sélecteur de thème
  if (!/id='th-auto'/.test(s) || !/id='th-light'/.test(s) || !/id='th-dark'/.test(s)) ko(f, 'sélecteur de thème incomplet');
  if (!s.includes('◐') || !s.includes('☀') || !s.includes('☾')) ko(f, 'symboles ◐ ☀ ☾ manquants');
  if (f === 'index.html') continue;
  // « Toutes les maquettes »
  if (!/<div class='mq'><a href='index\.html'>‹ Toutes les maquettes<\/a>/.test(s)) ko(f, 'lien « Toutes les maquettes » absent');
  if (!/\.mq a\{[^}]*min-height:44px/.test(s)) ko(f, 'lien « Toutes les maquettes » sans 44 px');
  // Pied de page légal (tous les écrans applicatifs ; l'installation n'en a pas)
  if (f !== 'installation.html') {
    const p = s.match(/<footer.*?<\/footer>/s)?.[0];
    if (p !== piedRef) ko(f, 'pied de page différent de editeur-mobile.html');
  }
}
// Page d'entrée : un lien vers chaque autre maquette
const index = lire('index.html');
for (const f of pages.filter((p) => p !== 'index.html')) if (!index.includes(`href='${f}'`)) ko('index.html', `pas de lien vers ${f}`);
if (!index.includes('Maquettes : les textes et les données sont des exemples')) ko('index.html', 'mention des exemples absente');
// État des lieux : plus de ligne « manquant » ni « à corriger »
const etat = charte.slice(charte.indexOf('## 7. État des lieux'), charte.indexOf('## 8. Historique'));
for (const l of etat.split('\n')) if (l.startsWith('|') && /\*\*(Manquant|À corriger)\*\*/i.test(l)) ko('charte.md', `ligne restante : ${l.slice(0, 80)}`);

console.log(`${pages.length} maquettes, ${nbVars} valeurs de variables comparées à la charte.`);
if (erreurs.length) { console.log(erreurs.map((e) => '✗ ' + e).join('\n')); process.exit(1); }
console.log('✓ Liens, thème, variables, pied de page et page d’entrée cohérents.');
