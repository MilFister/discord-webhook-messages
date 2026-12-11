// Vérifie que la charte reste alignée sur les maquettes et sur le script de contrastes.
// Usage : node tests/maquettes/charte-alignement.mjs   (code de sortie 1 si un écart)
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dossier = join(racine, 'docs', 'maquettes');
const charte = readFileSync(join(dossier, 'charte.md'), 'utf8');
const ecarts = [];

// 1. Verdict de la paire --acc/--bg clair : même mot dans la charte et dans le script.
const sortie = execFileSync('node', [join(racine, 'tests/maquettes/contrastes.mjs')], { encoding: 'utf8' });
const nbEchecs = (sortie.match(/Paires en échec : (\d+)/) || [])[1];
const nbCharte = (charte.match(/Paires en échec : (\d+)/) || [])[1];
if (nbEchecs !== nbCharte) ecarts.push(`« Paires en échec » : script ${nbEchecs}, charte ${nbCharte}`);
if (/4,46:1 — \*\*ÉCHEC\*\*/.test(charte) && !/ÉCHEC/.test(sortie)) ecarts.push('§3.1 : « ÉCHEC » alors que le script affiche « usage interdit (documenté) »');

// 2. Nombre de maquettes d'application annoncé (« onze ») = pages hors index et pages légales.
const apps = readdirSync(dossier).filter(f => f.endsWith('.html') && !['index.html', 'pages-legales.html'].includes(f)).length;
const mots = { onze: 11, douze: 12, dix: 10 };
for (const [mot, n] of Object.entries(mots)) {
  if (new RegExp(`les ${mot} maquettes`, 'i').test(charte) && n !== apps) ecarts.push(`« les ${mot} maquettes » alors qu'il y en a ${apps}`);
}

// 3. Libellés cités dans la charte qui n'existent pas dans les maquettes.
const toutes = readdirSync(dossier).filter(f => f.endsWith('.html')).map(f => readFileSync(join(dossier, f), 'utf8')).join('\n');
if (charte.includes('Envoyer sur « Annonces »') && !toutes.includes('Envoyer sur « Annonces »')) ecarts.push('charte §7.1 cite « Envoyer sur « Annonces » », absent de envoi-mobile.html (« Envoyer le message »)');

// 4. Suppression d'un webhook utilisé par un message suivi : la confirmation doit le dire.
const biblio = readFileSync(join(dossier, 'bibliotheque-mobile.html'), 'utf8');
const annonces = biblio.match(/aria-label='Supprimer le webhook « Annonces »'><p>(.*?)<\/p>/);
if (/Annonces · …4821/.test(toutes) && annonces && !/message suivi/.test(annonces[1])) ecarts.push('bibliotheque-mobile : la confirmation de suppression du webhook « Annonces » ne prévient pas que « Règlement » ne pourra plus être modifié');

if (ecarts.length) { console.error('✗ Écarts :\n- ' + ecarts.join('\n- ')); process.exit(1); }
console.log('✓ Charte alignée sur les maquettes et sur le script de contrastes.');
