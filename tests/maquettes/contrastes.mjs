#!/usr/bin/env node
// Calcul des contrastes WCAG 2.1 de la charte (docs/maquettes/charte.md).
// Lit les variables CSS directement dans les maquettes (docs/maquettes/*.html) : rien n'est recopié à la main.
// Usage : node tests/maquettes/contrastes.mjs [--strict]
//   --strict : code de sortie 1 s'il reste une paire en échec, hors paires « usage interdit (documenté) ».
// Une paire dont le 6e élément liste des indices de thème (0 = clair, 1 = sombre) est interdite d'usage dans ces thèmes
// par la charte : elle s'affiche avec ce libellé et n'est pas comptée dans les échecs. Toute autre paire sous son seuil échoue.
// Les ratios sont tronqués (pas arrondis) à 2 décimales : 4,496 s'affiche 4,49 et échoue face à 4,5.
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dossier = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'maquettes');
const lire = (f) => readFileSync(join(dossier, f), 'utf8');

/** Variables déclarées dans le bloc `selecteur{...}` (première occurrence, hors @media). */
function bloc(css, selecteur) {
  const i = css.indexOf(selecteur + '{');
  if (i < 0) return {};
  const fin = css.indexOf('}', i);
  const v = {};
  for (const m of css.slice(i + selecteur.length + 1, fin).matchAll(/--([a-z0-9-]+):\s*([^;}]+)/gi)) v[m[1]] = m[2].trim();
  return v;
}

const editeur = lire('editeur-mobile.html');
const apercu = lire('apercu-mobile.html');
const compte = lire('compte-mobile.html');
const clair = { ...bloc(editeur, ':root'), ...bloc(compte, ':root') };
const sombre = { ...clair, ...bloc(editeur, ':root:has(#th-dark:checked)'), ...bloc(compte, ':root:has(#th-dark:checked)') };
const dClair = bloc(apercu, ':root:has(#pv-l:checked)');
const dSombre = bloc(apercu, ':root:has(#pv-d:checked)');

// --- Mathématiques WCAG 2.1 ---
const hex = (h) => { h = h.replace('#', ''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lin = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (h) => { const [r, g, b] = hex(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export function ratio(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const fmt = (r) => (Math.floor(r * 100) / 100).toFixed(2).replace('.', ',');

// [libellé, premier plan, arrière-plan, seuil, usage]. Les noms sont des variables, ou une couleur #hex.
const SITE = [
  ['Texte principal', 'ink', 'bg', 4.5, 'Corps de page'],
  ['Texte principal', 'ink', 'sf', 4.5, 'Cartes, champs'],
  ['Texte principal', 'ink', 'sf2', 4.5, 'Onglet actif, fond de groupe'],
  ['Texte discret', 'mut', 'bg', 4.5, 'Aides, pied de page, aperçu des champs'],
  ['Texte discret', 'mut', 'sf', 4.5, 'Aides, compteurs, texte indicatif des champs'],
  ['Texte discret', 'mut', 'sf2', 4.5, 'Onglets et thèmes inactifs, bouton grisé'],
  ['Texte discret', 'mut', 'accs', 4.5, 'Détail d\'une option cochée (.opt small)'],
  ['Texte principal', 'ink', 'accs', 4.5, 'Titre d\'une option cochée (.opt)'],
  ['Texte sur accent', 'onacc', 'acc', 4.5, 'Bouton principal (17 px gras, pas « gros texte »)'],
  ['Accent en texte', 'acc', 'sf', 4.5, 'Liens, mot « Messages » du logotype'],
  ['Accent en texte', 'acc', 'bg', 4.5, 'Liens sur le fond de page (clair : usage interdit, charte §2.1, §3.1, §3.5)', [0]],
  ['Accent foncé en texte', 'acci', 'bg', 4.5, 'Lien .link du socle'],
  ['Accent foncé en texte', 'acci', 'sf', 4.5, 'Lien .link du socle sur une carte'],
  ['Bandeau ok', 'oki', 'oks', 4.5, '.note.ok, .tag.ok'],
  ['Bandeau erreur', 'badi', 'bads', 4.5, '.note.er, zone sensible'],
  ['Bandeau avertissement', 'wari', 'wars', 4.5, '.note.wa, .warn'],
  ['Bandeau information', 'acci', 'accs', 4.5, '.note.in, .chip'],
  ['Texte de succès', 'ok', 'sf', 4.5, '.good du socle, compteurs OK'],
  ['Texte d\'erreur', 'bad', 'sf', 4.5, 'Bouton dangereux, compteur dépassé, message d\'erreur'],
  ['Texte d\'erreur', 'bad', 'bg', 4.5, 'Idem sur le fond de page'],
  ['Focus visible', 'foc', 'bg', 3, 'Contour de focus 3 px sur la page'],
  ['Focus visible', 'foc', 'sf', 3, 'Contour de focus sur une carte'],
  ['Focus visible', 'foc', 'sf2', 3, 'Contour de focus sur un groupe (onglets, thèmes)'],
  ['Bordure de champ', 'bd', 'sf', 3, 'Champs, boutons (bordure 1,5 px)'],
  ['Bordure de champ', 'bd', 'bg', 3, 'Champs posés sur le fond de page'],
  ['Bordure de champ', 'bd', 'sf2', 3, 'Champs ou boutons sur un groupe'],
  ['Interrupteur éteint', '#FFFFFF', 'bd', 3, 'Bouton blanc sur la piste éteinte (.sw)'],
  ['Piste d\'interrupteur', 'bd', 'sf', 3, 'Piste éteinte sur la carte'],
  ['État sélectionné', 'acc', 'sf', 3, 'Contour d\'onglet actif, interrupteur allumé, radio'],
  ['État sélectionné', 'acc', 'sf2', 3, 'Contour de l\'onglet actif face au groupe'],
  ['Contour du bouton principal', 'pb', 'bg', 3, 'Bordure 2 px .pri'],
  ['Remplissage du bouton principal', 'acc', 'bg', 3, 'Fond .pri face à la page'],
  ['Barre de limite', 'ok', 'sf2', 3, 'Remplissage de la jauge .lim .t'],
  ['Barre de limite dépassée', 'bad', 'sf2', 3, 'Remplissage de la jauge .lim.over .t (tablette et ordinateur)'],
  ['Contour d\'avertissement', 'wbd', 'bg', 3, 'Bordure du bloc .warn (compte, installation)'],
  ['Séparateur décoratif', 'line', 'bg', 0, 'Filets et cartes : décoratif, non soumis au seuil'],
  ['Séparateur décoratif', 'line', 'sf', 0, 'Filets dans une carte : décoratif, non soumis au seuil'],
];
const DISCORD = [
  ['Message', 'd-tx', 'd-bg', 4.5, 'Texte du message'],
  ['Nom d\'auteur', 'd-nm', 'd-bg', 4.5, 'Nom, gras'],
  ['Horodatage', 'd-ts', 'd-bg', 4.5, 'Heure, 12 px'],
  ['Lien', 'd-ln', 'd-bg', 4.5, 'Lien dans le message'],
  ['Texte d\'embed', 'd-tx', 'd-em', 4.5, 'Description'],
  ['Nom dans l\'embed', 'd-nm', 'd-em', 4.5, 'Auteur, titre de champ'],
  ['Titre à lien d\'embed', 'd-ln', 'd-em', 4.5, 'Titre cliquable'],
  ['Pied d\'embed', 'd-mu', 'd-em', 4.5, 'Pied de page, 12 px'],
  ['Texte discret', 'd-mu', 'd-bg', 4.5, 'Taille de fichier'],
  ['Fichier joint, mention', 'd-ln', 'd-fi', 4.5, 'Nom du fichier, @mention et #salon'],
  ['Badge APP', 'd-nm', 'd-fi', 4.5, 'Badge « APP » à côté du nom'],
  ['Code en ligne, date', 'd-tx', 'd-fi', 4.5, 'Code en ligne et dates dynamiques'],
  ['Code d\'un bloc de code', 'd-ln', 'd-em', 4.5, 'Mots mis en couleur dans un bloc de code'],
  ['Fichier joint', 'd-mu', 'd-fi', 4.5, 'Taille du fichier'],
];
const PASTILLES = [['Orange', '#C2561A'], ['Rouge', '#C0392B'], ['Jaune', '#B7791F'], ['Vert', '#1B7F4B'], ['Bleu', '#2563B8'], ['Violet', '#7A3FC4'], ['Gris', '#5A6070']];

const val = (vars, n) => (n.startsWith('#') ? n : vars[n]);
function evalue(liste, ...themes) {
  return liste.map(([nom, fg, bg, seuil, usage, interdit = []]) => {
    const res = themes.map((t, i) => {
      const r = ratio(val(t, fg), val(t, bg));
      return { r, ok: seuil === 0 ? null : r >= seuil, interdit: interdit.includes(i) && r < seuil };
    });
    return { nom, fg, bg, seuil, usage, res };
  });
}
const verdict = (x) => (x.interdit ? 'usage interdit (documenté)' : x.ok === null ? 'sans objet' : x.ok ? 'réussi' : '**ÉCHEC**');
const seuilTxt = (s) => (s === 0 ? '—' : fmt(s).replace(',00', '').replace(',50', ',5') + ':1');
function table(lignes, c1, c2) {
  const out = [`| Paire (texte / fond) | Usage | Seuil | ${c1} | ${c2} |`, '|---|---|---|---|---|'];
  for (const l of lignes) {
    out.push(`| ${l.nom} : \`${l.fg.startsWith('#') ? l.fg : '--' + l.fg}\` / \`--${l.bg}\` | ${l.usage} | ${seuilTxt(l.seuil)} | ${fmt(l.res[0].r)}:1 — ${verdict(l.res[0])} | ${fmt(l.res[1].r)}:1 — ${verdict(l.res[1])} |`);
  }
  return out.join('\n');
}

const site = evalue(SITE, clair, sombre);
const disc = evalue(DISCORD, { ...clair, ...dClair }, { ...sombre, ...dSombre });
console.log('### Site\n');
console.log(table(site, 'Thème clair', 'Thème sombre'));
console.log('\n### Aperçu Discord\n');
console.log(table(disc, 'Discord clair', 'Discord sombre'));
console.log('\n### Pastilles de couleur d\'embed (coche blanche, 3:1)\n');
console.log('| Pastille | Couleur | Blanc sur la pastille | Verdict |\n|---|---|---|---|');
const pas = PASTILLES.map(([n, c]) => ({ n, c, r: ratio('#FFFFFF', c) }));
for (const p of pas) console.log(`| ${p.n} | \`${p.c}\` | ${fmt(p.r)}:1 | ${p.r >= 3 ? 'réussi' : '**ÉCHEC**'} |`);
console.log('\n### Avatar par défaut (initiales blanches, dégradé #C8421C → #B0581A)\n');
for (const c of ['#C8421C', '#B0581A']) console.log(`- blanc sur \`${c}\` : ${fmt(ratio('#FFFFFF', c))}:1 (seuil 4,5:1 : ${ratio('#FFFFFF', c) >= 4.5 ? 'réussi' : 'ÉCHEC'})`);

const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v * t + hex(b)[i] * (1 - t)).toString(16).padStart(2, '0')).join('');
console.log('\n### Corrections appliquées (Discord clair : --d-ln ; avatar)\n');
const propose = (nom, fg, bgs, seuil) => {
  const rs = bgs.map(([n, c]) => [n, ratio(fg, c)]);
  console.log(`- ${nom} \`${fg}\` : ` + rs.map(([n, r]) => `${n} ${fmt(r)}:1`).join(', ') + ` (seuil ${seuilTxt(seuil)} : ${rs.every(([, r]) => r >= seuil) ? 'réussi' : 'ÉCHEC'})`);
};
propose('Lien Discord clair (appliqué dans apercu-mobile)', '#005FD0', [['--d-bg', dClair['d-bg']], ['--d-em', dClair['d-em']], ['--d-fi', dClair['d-fi']]], 4.5);
propose('Fin du dégradé de l\'avatar (appliquée)', '#B0581A', [['blanc', '#FFFFFF']], 4.5);

// --- Cohérence des variables entre les maquettes ---
const maquettes = readdirSync(dossier).filter((n) => n.endsWith('.html')).sort();
console.log(`\n### Cohérence des variables entre les ${maquettes.length} maquettes\n`);
let ecarts = 0;
for (const f of maquettes) {
  const h = lire(f);
  const c = bloc(h, ':root');
  const s = bloc(h, ':root:has(#th-dark:checked)');
  const diffs = [];
  for (const [k, v] of Object.entries(c)) if (!k.startsWith('d-') && !k.startsWith('wbd') && clair[k] !== v) diffs.push(`clair --${k}=${v}`);
  for (const [k, v] of Object.entries(s)) if (!k.startsWith('d-') && sombre[k] !== v) diffs.push(`sombre --${k}=${v}`);
  const manque = Object.keys(clair).filter((k) => !k.startsWith('d-') && c[k] === undefined && k !== 'wbd');
  console.log(`- ${f} : ${diffs.length ? 'ÉCARTS ' + diffs.join(', ') : 'variables identiques'}${manque.length ? ' ; absentes : ' + manque.join(', ') : ''}`);
  ecarts += diffs.length;
}

const echecs = [...site, ...disc].flatMap((l) => l.res.filter((x) => x.ok === false && !x.interdit)).length
  + pas.filter((p) => p.r < 3).length;
console.log(`\nPaires en échec : ${echecs}. Écarts de variables : ${ecarts}.`);
if (process.argv.includes('--strict') && (echecs || ecarts)) process.exit(1);
