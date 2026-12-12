/*
 * Embeds Discord : fonctions PURES (aucun accès au DOM, au réseau ni au stockage).
 * Les limites viennent UNIQUEMENT de limits.js.
 *
 * Modèle d'un embed dans l'état de l'éditeur (message.embeds) :
 *   { id, title, url, description, color ('' ou '#rrggbb'),
 *     author: { name, url, icon_url },
 *     fields: [{ id, name, value, inline }],
 *     thumbnail_url, image_url, footer_text, timestamp ('' ou 'AAAA-MM-JJThh:mm', heure locale) }
 * `id` (embeds et champs) sert aux clés Vue et à l'annulation : il n'est jamais envoyé à Discord.
 *
 * Les actions (ajouter, dupliquer, supprimer, monter, descendre) modifient la liste reçue sur place
 * (elles marchent donc sur un tableau réactif de Vue) et renvoient le résultat, ou null / false / -1
 * si l'action est refusée ou sans effet.
 */
import { LIMITES, compter } from './limits.js'
import { adresseHttp } from './markdown.js'

/** Les 7 pastilles de la charte (§2.3). Orange est la couleur d'un nouvel embed. */
export const COULEURS = Object.freeze([
  { hex: '#c2561a', nom: 'Orange' },
  { hex: '#2563b8', nom: 'Bleu' },
  { hex: '#1b7f4b', nom: 'Vert' },
  { hex: '#c0392b', nom: 'Rouge' },
  { hex: '#b7791f', nom: 'Jaune' },
  { hex: '#7a3fc4', nom: 'Violet' },
  { hex: '#5a6070', nom: 'Gris' },
])
export const COULEUR_DEFAUT = COULEURS[0].hex

const RE_COULEUR = /^#[0-9a-f]{6}$/i
const RE_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/

let compteurId = 0
/** Identifiant local stable (jamais envoyé). */
export const nouvelId = () => 'e' + ++compteurId

const texte = (v) => (typeof v === 'string' ? v : '')
const net = (v) => texte(v).trim()
const objet = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {})

/** Vrai pour une adresse https:// (images, icônes) : jamais http, data:, javascript:… */
export function adresseHttps(url) {
  return typeof url === 'string' && adresseHttp(url) && /^https:/i.test(url)
}

/* ───────────────────────── Création ───────────────────────── */

export function champVide() {
  return { id: nouvelId(), name: '', value: '', inline: false }
}

export function embedVide() {
  return {
    id: nouvelId(),
    title: '',
    url: '',
    description: '',
    color: COULEUR_DEFAUT,
    author: { name: '', url: '', icon_url: '' },
    fields: [],
    thumbnail_url: '',
    image_url: '',
    footer_text: '',
    timestamp: '',
  }
}

/** Copie profonde d'un embed, avec de nouveaux identifiants (embed et champs). */
export function copierEmbed(e) {
  return {
    ...e,
    id: nouvelId(),
    author: { ...e.author },
    fields: e.fields.map((c) => ({ ...c, id: nouvelId() })),
  }
}

/* ───────────────────────── Actions sur les embeds ───────────────────────── */

/** Ajoute un embed vide à la fin. Refusé (null) au-delà de LIMITES.embeds. */
export function ajouterEmbed(embeds) {
  if (embeds.length >= LIMITES.embeds) return null
  embeds.push(embedVide())
  return embeds[embeds.length - 1]
}

/** Duplique l'embed i : la copie est placée juste après. Refusé (null) si la limite est atteinte. */
export function dupliquerEmbed(embeds, i) {
  if (!embeds[i] || embeds.length >= LIMITES.embeds) return null
  embeds.splice(i + 1, 0, copierEmbed(embeds[i]))
  return embeds[i + 1]
}

export function supprimerEmbed(embeds, i) {
  if (!embeds[i]) return false
  embeds.splice(i, 1)
  return true
}

/** Déplace l'élément i de `delta` places : renvoie le nouvel indice, ou -1 (extrémité, indice inconnu). */
function deplacer(liste, i, delta) {
  const j = i + delta
  if (!Number.isInteger(i) || i < 0 || i >= liste.length || j < 0 || j >= liste.length) return -1
  const [x] = liste.splice(i, 1)
  liste.splice(j, 0, x)
  return j
}

export const monterEmbed = (embeds, i) => deplacer(embeds, i, -1)
export const descendreEmbed = (embeds, i) => deplacer(embeds, i, 1)

/* ───────────────────────── Actions sur les champs ───────────────────────── */

export function ajouterChamp(embed) {
  if (embed.fields.length >= LIMITES.embedChamps) return null
  embed.fields.push(champVide())
  return embed.fields[embed.fields.length - 1]
}

export function dupliquerChamp(embed, i) {
  const c = embed.fields[i]
  if (!c || embed.fields.length >= LIMITES.embedChamps) return null
  embed.fields.splice(i + 1, 0, { ...c, id: nouvelId() })
  return embed.fields[i + 1]
}

export const monterChamp = (embed, i) => deplacer(embed.fields, i, -1)
export const descendreChamp = (embed, i) => deplacer(embed.fields, i, 1)

/**
 * Mémoire de la dernière suppression de champ (pour « Annuler »). Un objet simple : l'interface
 * peut en passer un réactif pour que le bouton apparaisse et disparaisse tout seul.
 */
export const creerMemoireAnnulation = () => ({ embedId: null, index: -1, champ: null })
const memoireParDefaut = creerMemoireAnnulation()

export function supprimerChamp(embed, i, memoire = memoireParDefaut) {
  const c = embed.fields[i]
  if (!c) return false
  memoire.embedId = embed.id
  memoire.index = i
  memoire.champ = { ...c }
  embed.fields.splice(i, 1)
  return true
}

export const peutAnnulerSuppression = (memoire = memoireParDefaut) => memoire.champ !== null

/**
 * Remet le champ supprimé en dernier à sa place, dans son embed. Renvoie le champ remis, ou null
 * (rien à annuler, embed disparu, embed déjà à 25 champs). La mémoire est vidée après un succès.
 */
export function annulerSuppressionChamp(embeds, memoire = memoireParDefaut) {
  if (!memoire.champ) return null
  const embed = embeds.find((e) => e.id === memoire.embedId)
  if (!embed || embed.fields.length >= LIMITES.embedChamps) return null
  const pos = Math.min(memoire.index, embed.fields.length)
  embed.fields.splice(pos, 0, memoire.champ)
  const remis = embed.fields[pos]
  memoire.embedId = null
  memoire.index = -1
  memoire.champ = null
  return remis
}

/* ───────────────────────── Contenu et comptage ───────────────────────── */

const champSaisi = (c) => net(c.name) !== '' || net(c.value) !== ''

/** Vrai si Discord n'afficherait rien : ni titre, description, auteur, pied, image, miniature ni champ. */
export function embedEstVide(e) {
  return (
    net(e.title) === '' && net(e.description) === '' && net(e.author.name) === '' && net(e.footer_text) === '' &&
    net(e.image_url) === '' && net(e.thumbnail_url) === '' && !e.fields.some(champSaisi)
  )
}

/** Vrai si l'utilisateur n'a rien saisi (la couleur seule ne compte pas) : rien à perdre. */
export function embedSansSaisie(e) {
  return (
    [e.title, e.url, e.description, e.author.name, e.author.url, e.author.icon_url, e.thumbnail_url, e.image_url, e.footer_text, e.timestamp]
      .every((v) => net(v) === '') && !e.fields.some(champSaisi)
  )
}

/** Caractères d'un embed comptés par Discord : titre, description, noms et valeurs des champs, pied, nom d'auteur. */
export function caracteresEmbed(e) {
  let n = compter(net(e.title)) + compter(net(e.description)) + compter(net(e.author.name)) + compter(net(e.footer_text))
  for (const c of e.fields) n += compter(net(c.name)) + compter(net(c.value))
  return n
}

/** Total de tous les embeds (plafond : LIMITES.embedsTotal). */
export const totalCaracteres = (embeds) => embeds.reduce((s, e) => s + caracteresEmbed(e), 0)

/* ───────────────────────── Dates ───────────────────────── */

/** Valeur d'un champ datetime-local (heure locale) → ISO 8601 UTC, ou null. */
export function dateVersIso(saisie) {
  const v = net(saisie)
  if (!RE_DATE.test(v)) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** ISO 8601 → valeur de champ datetime-local (heure locale), ou ''. */
export function isoVersDate(iso) {
  if (typeof iso !== 'string') return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const p = (n, l = 2) => String(n).padStart(l, '0')
  return `${p(d.getFullYear(), 4)}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/* ───────────────────────── Validation ───────────────────────── */

const fmt = (n) => n.toLocaleString('fr-FR')
const pluriel = (n, mot) => `${fmt(n)} ${mot}${n > 1 ? 's' : ''}`
const depassement = (nom, n, max) => `${nom} dépasse de ${pluriel(n - max, 'caractère')} : Discord n’en accepte que ${fmt(max)}.`

/**
 * Problèmes d'un embed : liste de { cible, champ, texte }. `cible` est le nom de la propriété de l'état
 * concernée : 'embed' (embed vide ou général), 'title', 'url', 'description', 'color', 'author.name',
 * 'author.url', 'author.icon_url', 'thumbnail_url', 'image_url', 'footer_text', 'timestamp',
 * 'fields' (trop de champs), 'name' / 'value' (alors `champ` est l'indice du champ à partir de 0).
 * `champ` vaut null pour les autres. `texte` est en français, court, sans numéro d'embed.
 */
export function problemesEmbed(e) {
  const p = []
  const ajoute = (cible, t, champ = null) => p.push({ cible, champ, texte: t })
  const longueur = (cible, nom, v, max, champ = null) => {
    const n = compter(net(v))
    if (n > max) ajoute(cible, depassement(nom, n, max), champ)
  }
  const lien = (cible, v, nom, https) => {
    const u = net(v)
    if (u === '') return
    if (compter(u) > LIMITES.adresse) return ajoute(cible, `${nom} est trop longue : ${fmt(LIMITES.adresse)} caractères au plus.`)
    if (https ? !adresseHttps(u) : !adresseHttp(u)) {
      ajoute(cible, https
        ? `${nom} doit commencer par https:// et pointer vers une image.`
        : `${nom} doit commencer par http:// ou https:// (par exemple https://exemple.fr).`)
    }
  }

  if (embedEstVide(e)) ajoute('embed', 'Cet embed est vide : ajoutez un titre, une description, un auteur, un champ, une image ou un pied, ou supprimez-le.')

  longueur('title', 'Le titre', e.title, LIMITES.embedTitre)
  longueur('description', 'La description', e.description, LIMITES.embedDescription)
  longueur('author.name', 'Le nom de l’auteur', e.author.name, LIMITES.embedAuteur)
  longueur('footer_text', 'Le texte du pied', e.footer_text, LIMITES.embedPied)
  lien('url', e.url, 'L’adresse du lien du titre', false)
  lien('author.url', e.author.url, 'L’adresse du lien de l’auteur', false)
  lien('author.icon_url', e.author.icon_url, 'L’adresse de l’icône de l’auteur', true)
  lien('thumbnail_url', e.thumbnail_url, 'L’adresse de la miniature', true)
  lien('image_url', e.image_url, 'L’adresse de l’image', true)
  if (net(e.author.name) === '' && (net(e.author.url) !== '' || net(e.author.icon_url) !== '')) {
    ajoute(net(e.author.icon_url) !== '' ? 'author.icon_url' : 'author.url', 'L’icône et le lien de l’auteur demandent un nom d’auteur : saisissez-le ou videz-les.')
  }
  if (net(e.color) !== '' && !RE_COULEUR.test(net(e.color))) ajoute('color', 'La couleur n’est pas valide : choisissez une pastille ou une couleur au format #rrggbb.')
  if (net(e.timestamp) !== '' && dateVersIso(e.timestamp) === null) ajoute('timestamp', 'La date n’est pas valide : choisissez-la avec le sélecteur.')
  if (e.fields.length > LIMITES.embedChamps) ajoute('fields', `Il y a trop de champs : ${LIMITES.embedChamps} au plus par embed.`)
  e.fields.forEach((c, i) => {
    const nom = net(c.name)
    const valeur = net(c.value)
    if (nom === '' && valeur === '') {
      return ajoute('name', `Le champ ${i + 1} est vide : remplissez son nom et sa valeur, ou supprimez-le.`, i)
    }
    if (nom === '') return ajoute('name', `Le champ ${i + 1} n’a pas de nom : Discord exige un nom et une valeur.`, i)
    if (valeur === '') return ajoute('value', `Le champ ${i + 1} n’a pas de valeur : Discord exige un nom et une valeur.`, i)
    longueur('name', `Le nom du champ ${i + 1}`, nom, LIMITES.champNom, i)
    longueur('value', `La valeur du champ ${i + 1}`, valeur, LIMITES.champValeur, i)
  })
  return p
}

/**
 * Tous les problèmes d'une liste d'embeds : { embed (indice à partir de 0, ou null), champ, cible, texte }.
 * Le total (embeds trop nombreux, plus de 6 000 caractères) a embed = null.
 */
export function problemesEmbeds(embeds) {
  const out = []
  if (embeds.length > LIMITES.embeds) {
    out.push({ embed: null, champ: null, cible: 'embeds', texte: `Il y a trop d’embeds : ${LIMITES.embeds} au plus par message.` })
  }
  embeds.forEach((e, i) => problemesEmbed(e).forEach((p) => out.push({ embed: i, ...p })))
  const total = totalCaracteres(embeds)
  if (total > LIMITES.embedsTotal) {
    out.push({
      embed: null, champ: null, cible: 'total',
      texte:
        `Les embeds dépassent de ${pluriel(total - LIMITES.embedsTotal, 'caractère')} au total : Discord n’en accepte que ` +
        `${fmt(LIMITES.embedsTotal)} (titres, descriptions, champs, pieds et noms d’auteur de tous les embeds). Raccourcissez un embed.`,
    })
  }
  return out
}

/** Premier problème bloquant des embeds, en français et avec le numéro de l'embed, ou null. */
export function raisonEmbeds(embeds) {
  const p = problemesEmbeds(embeds)[0]
  if (!p) return null
  return p.embed === null ? `✖ ${p.texte}` : `Embed ${p.embed + 1} : ${p.texte}`
}

/* ───────────────────────── État → corps Discord ───────────────────────── */

/** Un embed au format de l'API Discord : champs vides omis, sans identifiants locaux. */
export function construireEmbed(e) {
  const o = {}
  const titre = net(e.title)
  const description = net(e.description)
  if (titre) o.title = titre
  if (net(e.url) && adresseHttp(net(e.url))) o.url = net(e.url)
  if (description) o.description = description
  if (RE_COULEUR.test(net(e.color))) o.color = parseInt(net(e.color).slice(1), 16)
  const iso = dateVersIso(e.timestamp)
  if (iso) o.timestamp = iso
  if (net(e.author.name)) {
    o.author = { name: net(e.author.name) }
    if (adresseHttp(net(e.author.url))) o.author.url = net(e.author.url)
    if (adresseHttps(net(e.author.icon_url))) o.author.icon_url = net(e.author.icon_url)
  }
  const champs = e.fields.filter((c) => net(c.name) !== '' && net(c.value) !== '')
  if (champs.length) {
    o.fields = champs.map((c) => {
      const f = { name: net(c.name), value: net(c.value) }
      if (c.inline === true) f.inline = true
      return f
    })
  }
  if (adresseHttps(net(e.thumbnail_url))) o.thumbnail = { url: net(e.thumbnail_url) }
  if (adresseHttps(net(e.image_url))) o.image = { url: net(e.image_url) }
  if (net(e.footer_text)) o.footer = { text: net(e.footer_text) }
  return o
}

/** Tableau `embeds` de l'envoi (les embeds vides sont ignorés ; ils bloquent d'ailleurs l'envoi). */
export const construireEmbeds = (embeds) => embeds.filter((e) => !embedEstVide(e)).map(construireEmbed)

/* ───────────────────────── Corps Discord → état ───────────────────────── */

function embedDepuisCorps(brut) {
  const o = objet(brut)
  const a = objet(o.author)
  const e = embedVide()
  e.title = texte(o.title)
  e.url = texte(o.url)
  e.description = texte(o.description)
  e.color = Number.isInteger(o.color) && o.color >= 0 && o.color <= 0xffffff ? '#' + o.color.toString(16).padStart(6, '0') : ''
  e.author = { name: texte(a.name), url: texte(a.url), icon_url: texte(a.icon_url) }
  e.fields = (Array.isArray(o.fields) ? o.fields : []).filter((c) => c && typeof c === 'object').slice(0, LIMITES.embedChamps).map((c) => ({
    id: nouvelId(), name: texte(c.name), value: texte(c.value), inline: c.inline === true,
  }))
  e.thumbnail_url = texte(objet(o.thumbnail).url)
  e.image_url = texte(objet(o.image).url)
  e.footer_text = texte(objet(o.footer).text)
  e.timestamp = isoVersDate(o.timestamp)
  return e
}

/**
 * Corps Discord { content, username, avatar_url, embeds, … } → état de l'éditeur
 * { content, username, avatar_url, embeds }. Ce qui n'est pas connu est ignoré (allowed_mentions,
 * fichiers, composants, icône du pied…). Ne produit que des textes : jamais de HTML.
 */
export function corpsVersEtat(corps) {
  const c = objet(corps)
  const embeds = (Array.isArray(c.embeds) ? c.embeds : []).filter((e) => e && typeof e === 'object' && !Array.isArray(e))
  return {
    content: texte(c.content),
    username: texte(c.username),
    avatar_url: texte(c.avatar_url),
    embeds: embeds.slice(0, LIMITES.embeds).map(embedDepuisCorps),
  }
}

/* ───────────────────────── Brouillon ───────────────────────── */

const marge = (max) => max * LIMITES.margeBrouillon
const couper = (v, max) => [...texte(v)].slice(0, marge(max)).join('')

/**
 * Reconstruit des embeds sûrs depuis des données inconnues (brouillon lu dans localStorage) :
 * types vérifiés, longueurs bornées (avec la marge du brouillon), au plus 10 embeds et 25 champs,
 * nouveaux identifiants.
 */
export function nettoyerEmbeds(brut) {
  if (!Array.isArray(brut)) return []
  return brut.filter((r) => r && typeof r === 'object' && !Array.isArray(r)).slice(0, LIMITES.embeds).map((o) => {
    const a = objet(o.author)
    const e = embedVide()
    e.title = couper(o.title, LIMITES.embedTitre)
    e.url = couper(o.url, LIMITES.adresse)
    e.description = couper(o.description, LIMITES.embedDescription)
    e.color = RE_COULEUR.test(texte(o.color)) ? o.color.toLowerCase() : ''
    e.author = { name: couper(a.name, LIMITES.embedAuteur), url: couper(a.url, LIMITES.adresse), icon_url: couper(a.icon_url, LIMITES.adresse) }
    e.fields = (Array.isArray(o.fields) ? o.fields : []).filter((c) => c && typeof c === 'object').slice(0, LIMITES.embedChamps).map((c) => ({
      id: nouvelId(), name: couper(c.name, LIMITES.champNom), value: couper(c.value, LIMITES.champValeur), inline: c.inline === true,
    }))
    e.thumbnail_url = couper(o.thumbnail_url, LIMITES.adresse)
    e.image_url = couper(o.image_url, LIMITES.adresse)
    e.footer_text = couper(o.footer_text, LIMITES.embedPied)
    e.timestamp = RE_DATE.test(texte(o.timestamp)) ? o.timestamp : ''
    return e
  })
}

/** Embeds enregistrables dans le brouillon : sans identifiants locaux. */
export function embedsEnregistrables(embeds) {
  return embeds.map((e) => ({
    title: e.title,
    url: e.url,
    description: e.description,
    color: e.color,
    author: { ...e.author },
    fields: e.fields.map((c) => ({ name: c.name, value: c.value, inline: c.inline })),
    thumbnail_url: e.thumbnail_url,
    image_url: e.image_url,
    footer_text: e.footer_text,
    timestamp: e.timestamp,
  }))
}
