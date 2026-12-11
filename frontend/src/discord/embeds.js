/*
 * Embeds Discord : fonctions PURES (aucun accès au DOM, au réseau ni au stockage).
 * Les limites viennent UNIQUEMENT de limits.js.
 *
 * Modèle d'un embed côté interface (en français, aucun JSON n'est montré à l'utilisateur) :
 *   { cle, ouvert, titre, url, description, couleur ('' ou '#rrggbb'),
 *     auteur: { nom, url, icone }, champs: [{ cle, ouvert, nom, valeur, enLigne }],
 *     image, miniature, pied: { texte, icone }, date ('' ou 'AAAA-MM-JJThh:mm', heure locale) }
 * `cle` et `ouvert` (embeds et champs) ne servent qu'à l'interface : ils ne sont jamais enregistrés ni envoyés.
 */
import { LIMITES, compter } from './limits.js'
import { adresseHttp } from './markdown.js'

export const COULEURS = Object.freeze([
  { hex: '#c2561a', nom: 'Orange' },
  { hex: '#c0392b', nom: 'Rouge' },
  { hex: '#b7791f', nom: 'Jaune' },
  { hex: '#1b7f4b', nom: 'Vert' },
  { hex: '#2563b8', nom: 'Bleu' },
  { hex: '#7a3fc4', nom: 'Violet' },
  { hex: '#5a6070', nom: 'Gris' },
])

const RE_COULEUR = /^#[0-9a-f]{6}$/i
const RE_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

let compteurCles = 0
export const nouvelleCle = () => 'k' + ++compteurCles

/** Vrai pour une adresse https:// (images, icônes) : jamais http, data:, javascript:… */
export function adresseHttps(url) {
  return typeof url === 'string' && adresseHttp(url) && /^https:/i.test(url)
}

export function champVide() {
  return { cle: nouvelleCle(), ouvert: true, nom: '', valeur: '', enLigne: false }
}

export function embedVide() {
  return {
    cle: nouvelleCle(),
    ouvert: true,
    titre: '',
    url: '',
    description: '',
    couleur: '',
    auteur: { nom: '', url: '', icone: '' },
    champs: [],
    image: '',
    miniature: '',
    pied: { texte: '', icone: '' },
    date: '',
  }
}

const texte = (v) => (typeof v === 'string' ? v : '')
const net = (v) => texte(v).trim()

/** Copie d'un embed avec de nouvelles clés (dupliquer). */
export function copierEmbed(e) {
  return {
    ...JSON.parse(JSON.stringify(e)),
    cle: nouvelleCle(),
    champs: e.champs.map((c) => ({ ...c, cle: nouvelleCle() })),
  }
}

/** Reconstruit des embeds sûrs depuis des données inconnues (brouillon lu dans localStorage). */
export function nettoyerEmbeds(brut) {
  if (!Array.isArray(brut)) return []
  return brut.slice(0, LIMITES.embeds).map((r) => {
    const o = r && typeof r === 'object' ? r : {}
    const a = o.auteur && typeof o.auteur === 'object' ? o.auteur : {}
    const p = o.pied && typeof o.pied === 'object' ? o.pied : {}
    return {
      cle: nouvelleCle(),
      ouvert: false,
      titre: texte(o.titre),
      url: texte(o.url),
      description: texte(o.description),
      couleur: RE_COULEUR.test(texte(o.couleur)) ? o.couleur.toLowerCase() : '',
      auteur: { nom: texte(a.nom), url: texte(a.url), icone: texte(a.icone) },
      champs: (Array.isArray(o.champs) ? o.champs : []).slice(0, LIMITES.embedChamps).map((c) => {
        const f = c && typeof c === 'object' ? c : {}
        return { cle: nouvelleCle(), ouvert: false, nom: texte(f.nom), valeur: texte(f.valeur), enLigne: f.enLigne === true }
      }),
      image: texte(o.image),
      miniature: texte(o.miniature),
      pied: { texte: texte(p.texte), icone: texte(p.icone) },
      date: texte(o.date),
    }
  })
}

/** Données enregistrables (sans cle ni ouvert). */
export function embedsEnregistrables(embeds) {
  return embeds.map((e) => ({
    titre: e.titre,
    url: e.url,
    description: e.description,
    couleur: e.couleur,
    auteur: { ...e.auteur },
    champs: e.champs.map((c) => ({ nom: c.nom, valeur: c.valeur, enLigne: c.enLigne })),
    image: e.image,
    miniature: e.miniature,
    pied: { ...e.pied },
    date: e.date,
  }))
}

/** Vrai si l'utilisateur n'a encore rien saisi dans cet embed (rien à perdre). */
export function saisieVide(e) {
  return [e.titre, e.url, e.description, e.couleur, e.auteur.nom, e.auteur.url, e.auteur.icone, e.image, e.miniature, e.pied.texte, e.pied.icone, e.date]
    .every((v) => net(v) === '') && e.champs.every((c) => net(c.nom) === '' && net(c.valeur) === '')
}

/** Un champ « utile » : il a un nom ou une valeur. */
const champSaisi = (c) => net(c.nom) !== '' || net(c.valeur) !== ''

/**
 * Vrai si Discord n'afficherait rien : il faut un titre, une description, un nom d'auteur, un champ,
 * un texte de pied, une image ou une miniature. Un embed vide n'est pas envoyé.
 */
export function embedEstVide(e) {
  return (
    net(e.titre) === '' && net(e.description) === '' && net(e.auteur.nom) === '' && net(e.pied.texte) === '' &&
    net(e.image) === '' && net(e.miniature) === '' && !e.champs.some(champSaisi)
  )
}

/** Les embeds qui partiront vraiment (les vides sont ignorés). */
export const embedsAEnvoyer = (embeds) => embeds.filter((e) => !embedEstVide(e))

/** Caractères comptés par Discord pour cet embed (titre, description, champs, pied, nom d'auteur). */
export function caracteresEmbed(e) {
  let n = compter(net(e.titre)) + compter(net(e.description)) + compter(net(e.auteur.nom)) + compter(net(e.pied.texte))
  for (const c of e.champs) n += compter(net(c.nom)) + compter(net(c.valeur))
  return n
}

/** Total des caractères de tous les embeds qui partiront (limite : LIMITES.embedsTotal). */
export const totalCaracteres = (embeds) => embedsAEnvoyer(embeds).reduce((s, e) => s + caracteresEmbed(e), 0)

const fmt = (n) => n.toLocaleString('fr-FR')
const pluriel = (n, mot) => `${fmt(n)} ${mot}${n > 1 ? 's' : ''}`

function depassement(nom, n, max) {
  return `${nom} dépasse de ${pluriel(n - max, 'caractère')} : Discord n’en accepte que ${fmt(max)}.`
}

/** Date saisie (heure locale) → ISO 8601 UTC, ou null. */
export function dateVersIso(saisie) {
  const v = net(saisie)
  if (!RE_DATE.test(v)) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Date saisie → texte affiché dans l'aperçu (« 18/12/2026 20:00 »), ou ''. */
export function dateAffichee(saisie) {
  const iso = dateVersIso(saisie)
  if (!iso) return ''
  return new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

/**
 * Problèmes d'un embed : liste de { cible, texte } (texte en français). `cible` situe le champ :
 * 'titre' | 'url' | 'description' | 'auteurNom' | 'auteurUrl' | 'auteurIcone' | 'image' | 'miniature' |
 * 'piedTexte' | 'piedIcone' | 'date' | 'champs' | 'champ:<numéro à partir de 1>'.
 */
export function problemesEmbed(e) {
  const p = []
  const ajoute = (cible, t) => p.push({ cible, texte: t })
  const lien = (cible, v, nom, https) => {
    const u = net(v)
    if (u === '') return
    if (compter(u) > LIMITES.embedUrl) return ajoute(cible, `${nom} est trop longue : ${fmt(LIMITES.embedUrl)} caractères au plus.`)
    if (https ? !adresseHttps(u) : !adresseHttp(u)) {
      ajoute(cible, https
        ? `${nom} doit commencer par https:// et pointer vers une image.`
        : `${nom} doit commencer par http:// ou https:// (par exemple https://exemple.fr).`)
    }
  }
  const trop = (cible, nom, v, max) => {
    const n = compter(net(v))
    if (n > max) ajoute(cible, depassement(nom, n, max))
  }
  trop('titre', 'Le titre', e.titre, LIMITES.embedTitre)
  trop('description', 'La description', e.description, LIMITES.embedDescription)
  trop('auteurNom', 'Le nom de l’auteur', e.auteur.nom, LIMITES.embedAuteur)
  trop('piedTexte', 'Le texte du pied', e.pied.texte, LIMITES.embedPied)
  lien('url', e.url, 'L’adresse du titre', false)
  lien('auteurUrl', e.auteur.url, 'L’adresse de l’auteur', false)
  lien('auteurIcone', e.auteur.icone, 'L’adresse de l’icône de l’auteur', true)
  lien('image', e.image, 'L’adresse de l’image', true)
  lien('miniature', e.miniature, 'L’adresse de la miniature', true)
  lien('piedIcone', e.pied.icone, 'L’adresse de l’icône du pied', true)
  if (net(e.date) !== '' && dateVersIso(e.date) === null) ajoute('date', 'La date n’est pas valide : choisissez-la avec le sélecteur.')
  if (e.champs.length > LIMITES.embedChamps) {
    ajoute('champs', `Il y a trop de champs : ${LIMITES.embedChamps} au plus par embed.`)
  }
  e.champs.forEach((c, i) => {
    const cible = `champ:${i + 1}`
    const nom = net(c.nom)
    const valeur = net(c.valeur)
    if (nom === '' && valeur === '') return
    if (nom === '' || valeur === '') {
      return ajoute(cible, `Le champ ${i + 1} doit avoir un nom et une valeur (ou être supprimé) : Discord refuse un champ à moitié rempli.`)
    }
    trop(cible, `Le nom du champ ${i + 1}`, nom, LIMITES.champNom)
    trop(cible, `La valeur du champ ${i + 1}`, valeur, LIMITES.champValeur)
  })
  return p
}

/** Premier problème bloquant de l'ensemble des embeds, en français, ou null. Sert à griser « Envoyer ». */
export function raisonEmbeds(embeds) {
  if (embeds.length > LIMITES.embeds) return `Il y a trop d’embeds : ${LIMITES.embeds} au plus par message.`
  for (let i = 0; i < embeds.length; i++) {
    const p = problemesEmbed(embeds[i])
    if (p.length) return `Embed ${i + 1} : ${p[0].texte} ✖ Corrigez-le : le bouton se réactive dès que c’est bon.`
  }
  const total = totalCaracteres(embeds)
  if (total > LIMITES.embedsTotal) {
    return (
      `✖ Les embeds dépassent de ${pluriel(total - LIMITES.embedsTotal, 'caractère')} au total : ` +
      `Discord n’en accepte que ${fmt(LIMITES.embedsTotal)} (titres, descriptions, champs, pieds et noms d’auteur, tous embeds confondus). ` +
      'Raccourcissez un embed : le bouton se réactive dès que la limite est respectée.'
    )
  }
  return null
}

/** L'embed au format de l'API Discord (champs vides omis). Suppose les problèmes déjà traités. */
export function construireEmbed(e) {
  const o = {}
  const titre = net(e.titre)
  const description = net(e.description)
  if (titre) o.title = titre
  if (titre && net(e.url) && adresseHttp(net(e.url))) o.url = net(e.url)
  if (description) o.description = description
  if (RE_COULEUR.test(e.couleur)) o.color = parseInt(e.couleur.slice(1), 16)
  const iso = dateVersIso(e.date)
  if (iso) o.timestamp = iso
  if (net(e.auteur.nom)) {
    o.author = { name: net(e.auteur.nom) }
    if (adresseHttp(net(e.auteur.url))) o.author.url = net(e.auteur.url)
    if (adresseHttps(net(e.auteur.icone))) o.author.icon_url = net(e.auteur.icone)
  }
  const champs = e.champs.filter((c) => net(c.nom) !== '' && net(c.valeur) !== '')
  if (champs.length) o.fields = champs.map((c) => ({ name: net(c.nom), value: net(c.valeur), inline: c.enLigne === true }))
  if (adresseHttps(net(e.image))) o.image = { url: net(e.image) }
  if (adresseHttps(net(e.miniature))) o.thumbnail = { url: net(e.miniature) }
  if (net(e.pied.texte)) {
    o.footer = { text: net(e.pied.texte) }
    if (adresseHttps(net(e.pied.icone))) o.footer.icon_url = net(e.pied.icone)
  }
  return o
}

/** Tableau `embeds` de l'envoi (embeds vides ignorés). */
export const construireEmbeds = (embeds) => embedsAEnvoyer(embeds).map(construireEmbed)

/**
 * Range les champs comme Discord : les champs « en ligne » consécutifs vont par rangées de 3 au plus ;
 * un champ qui n'est pas en ligne occupe une rangée entière. Renvoie des tableaux de champs.
 */
export function rangeesChamps(champs) {
  const rangees = []
  let cours = null
  for (const c of champs) {
    if (net(c.nom) === '' || net(c.valeur) === '') continue
    if (!c.enLigne) {
      cours = null
      rangees.push([c])
    } else if (cours && cours.length < 3) {
      cours.push(c)
    } else {
      cours = [c]
      rangees.push(cours)
    }
  }
  return rangees
}

/** Déplace l'élément i de `delta` (-1 ou +1) dans une liste : renvoie le nouvel indice, ou -1 si impossible. */
export function deplacer(liste, i, delta) {
  const j = i + delta
  if (i < 0 || i >= liste.length || j < 0 || j >= liste.length) return -1
  const [x] = liste.splice(i, 1)
  liste.splice(j, 0, x)
  return j
}
