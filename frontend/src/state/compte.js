/*
 * État du compte (architecture §17.10.2 et §17.10.4).
 * Le jeton CSRF vit dans le client API (mémoire seulement), jamais ici ni dans le stockage du navigateur.
 * Le chargement au démarrage ne bloque jamais l'éditeur : en cas d'échec, le statut passe à « indisponible »
 * ou « anonyme » et le reste du site marche comme sans compte.
 */
import { reactive } from 'vue'
import { appelApi, surNonAuthentifie, surRechargementMoi, utiliserJeton } from '../api/client.js'

export const THEMES = ['auto', 'light', 'dark']
export const MESSAGE_SESSION_FINIE = 'Votre session a pris fin. Reconnectez-vous.'
export const MESSAGE_DECONNEXION_NON_CONFIRMEE = 'Le site n\'a pas confirmé la déconnexion : votre session est peut-être encore ouverte. Rechargez la page, puis déconnectez-vous de nouveau.'
export const MESSAGE_WEBHOOKS_INDISPONIBLES =
  'Les webhooks enregistrés sont indisponibles : la clé de chiffrement du site est absente ou a changé. Le propriétaire du site doit restaurer le fichier config/config.local.php (ou storage/app-key.php) depuis sa sauvegarde. Vous pouvez toujours coller un lien à la main.'
export const MESSAGE_THEME_NON_ENREGISTRE = 'Thème non enregistré dans le compte'

export const compte = reactive({
  statut: 'inconnu', // 'inconnu' | 'anonyme' | 'connecte' | 'indisponible'
  utilisateur: null, // { username, theme, created_at }
  quotas: null,
  maxOctets: 0,
  webhooksDisponibles: false,
  raison: '', // 'not_installed' | 'database_unavailable' quand indisponible
  avis: '', // message à afficher après une session finie
  themeNonEnregistre: false,
  supprime: false, // vrai juste après la suppression : l'écran de fin reste affiché
})

const ecouteursOubli = []

/** Enregistre une fonction appelée par oublierCompte() (bibliothèque, destination) : évite les imports circulaires. */
export function surOubliCompte(fn) {
  ecouteursOubli.push(fn)
}

/**
 * Vide tout ce qui est lié au compte. Garde le thème de l'appareil.
 * Par défaut l'oubli est VOLONTAIRE (déconnexion, suppression du compte) : l'éditeur d'un message ouvert est vidé.
 * `involontaire` : vrai pour tout autre oubli (comptes indisponibles, erreur réseau, démarrage) ; `sessionFinie` :
 * vrai quand la session a pris fin (401, « moi » anonyme, autre compte) et implique `involontaire`. Dans ces cas,
 * des modifications possibles ne sont jamais effacées en silence (architecture §17.10.2).
 */
export function oublierCompte({ sessionFinie = false, involontaire = false } = {}) {
  utiliserJeton(null)
  compte.utilisateur = null
  compte.quotas = null
  compte.maxOctets = 0
  compte.webhooksDisponibles = false
  compte.themeNonEnregistre = false
  for (const fn of ecouteursOubli) fn({ sessionFinie, involontaire: involontaire || sessionFinie })
}

function themeAppareil() {
  return typeof window !== 'undefined' && window.dwmTheme ? window.dwmTheme.get() : 'auto'
}

/** Le thème du compte l'emporte : appliqué et recopié dans dwm.theme (lu par theme-init.js au prochain chargement). */
export function appliquerThemeDuCompte(theme) {
  if (!THEMES.includes(theme) || typeof window === 'undefined' || !window.dwmTheme) return
  if (theme !== window.dwmTheme.get()) window.dwmTheme.set(theme)
  window.dispatchEvent(new CustomEvent('dwm-theme'))
}

/** Renvoie 'meme' | 'autre' (un autre compte que celui connu) | 'anonyme' : le client API s'en sert pour ne pas rejouer. */
function adopter(d) {
  if (!d || d.accounts_available === false) {
    oublierCompte({ involontaire: true })
    compte.statut = 'indisponible'
    compte.raison = (d && d.reason) || 'database_unavailable'
    return
  }
  compte.raison = ''
  if (!d.authenticated || !d.user) {
    const etaitConnecte = compte.statut === 'connecte'
    // Au démarrage (statut 'inconnu'), une session expirée ou un mot de passe changé ailleurs compte aussi comme session finie.
    oublierCompte({ sessionFinie: etaitConnecte || compte.statut === 'inconnu' })
    compte.statut = 'anonyme'
    if (etaitConnecte) compte.avis = MESSAGE_SESSION_FINIE
    return 'anonyme'
  }
  // Un autre compte s'est connecté dans un autre onglet : rien de l'ancien ne doit rester (listes, message ouvert,
  // lien de webhook). Traité comme une session finie : les modifications non enregistrées restent dans l'éditeur.
  const autre = compte.statut === 'connecte' && !!compte.utilisateur && compte.utilisateur.username !== d.user.username
  if (autre) oublierCompte({ sessionFinie: true })
  utiliserJeton(d.csrf_token)
  compte.utilisateur = d.user
  compte.quotas = d.quotas || null
  compte.maxOctets = d.max_message_bytes || 0
  compte.webhooksDisponibles = !!d.webhooks_available
  compte.statut = 'connecte'
  compte.supprime = false
  compte.avis = ''
  derniereLecture = Date.now()
  appliquerThemeDuCompte(d.user.theme)
  return autre ? 'autre' : 'meme'
}

/*
 * Retour sur l'onglet : un autre compte a pu se connecter dans un autre onglet, et les lectures GET renverraient déjà
 * ses données sous le nom de l'ancien. On relit « moi » (au plus une fois par DELAI_RELECTURE_MS) ; adopter() vide
 * tout si le compte a changé ou si la session est finie. Rien n'est journalisé.
 */
export const DELAI_RELECTURE_MS = 30000
let derniereLecture = 0
let relectureEnCours = false

export async function relireMoiAuRetour() {
  if (compte.statut !== 'connecte' || relectureEnCours) return
  const maintenant = Date.now()
  if (maintenant - derniereLecture < DELAI_RELECTURE_MS) return
  derniereLecture = maintenant
  relectureEnCours = true
  try {
    const r = await appelApi('moi')
    // Échec réseau ou serveur, ou comptes momentanément indisponibles : on ne touche à rien (ni interface, ni
    // éditeur), la prochaine action ou la prochaine relecture tranchera. Seuls « autre compte » et « anonyme » oublient.
    if (r.ok && compte.statut === 'connecte' && !(r.donnees && r.donnees.accounts_available === false)) adopter(r.donnees)
  } finally {
    relectureEnCours = false
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') relireMoiAuRetour()
  })
}

surNonAuthentifie(() => {
  const etaitConnecte = compte.statut === 'connecte'
  if (etaitConnecte) compte.avis = MESSAGE_SESSION_FINIE
  oublierCompte({ sessionFinie: true })
  compte.statut = 'anonyme'
})
surRechargementMoi((d) => adopter(d))

/** Au démarrage (après « etat ») : lit « moi ». Ne lève jamais d'erreur. */
export async function chargerSession() {
  const r = await appelApi('moi')
  if (r.ok) adopter(r.donnees)
  else {
    oublierCompte({ involontaire: true })
    compte.statut = r.code === 'network' ? 'indisponible' : 'anonyme'
    compte.raison = r.code === 'network' ? 'network' : ''
  }
  return compte.statut
}

export async function inscrire({ username, password, acceptation, piege }) {
  const r = await appelApi('compte-inscription', {
    methode: 'POST',
    corps: { username, password, accept_terms: !!acceptation, theme: themeAppareil(), honeypot: piege || '' },
  })
  if (r.ok) adopter(r.donnees)
  return r
}

export async function connecter({ username, password }) {
  const r = await appelApi('compte-connexion', { methode: 'POST', corps: { username, password } })
  if (r.ok) adopter(r.donnees)
  return r
}

export async function deconnecter() {
  const r = await appelApi('compte-deconnexion', { methode: 'POST', corps: {} })
  // Même si le réseau tombe, l'appareil oublie le compte.
  oublierCompte()
  compte.statut = 'anonyme'
  // Si le site n'a pas confirmé, la session peut rester ouverte côté serveur : on le dit.
  compte.avis = r.ok ? '' : MESSAGE_DECONNEXION_NON_CONFIRMEE
  return r
}

export async function changerMotDePasse({ actuel, nouveau }) {
  const r = await appelApi('compte-mot-de-passe', {
    methode: 'POST',
    corps: { current_password: actuel, new_password: nouveau },
  })
  if (r.ok && r.donnees && r.donnees.csrf_token) utiliserJeton(r.donnees.csrf_token)
  return r
}

/** Choix de thème par l'utilisateur : appliqué tout de suite, enregistré dans le compte s'il est connecté. */
export async function choisirTheme(theme) {
  if (!THEMES.includes(theme)) return { ok: false }
  if (typeof window !== 'undefined' && window.dwmTheme) window.dwmTheme.set(theme)
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('dwm-theme'))
  if (compte.statut !== 'connecte') return { ok: true, local: true }
  const r = await appelApi('compte-theme', { methode: 'POST', corps: { theme } })
  if (r.ok) {
    compte.utilisateur = { ...compte.utilisateur, theme }
    compte.themeNonEnregistre = false
  } else if (compte.statut === 'connecte') {
    compte.themeNonEnregistre = true
  }
  return r
}

/** Télécharge le fichier d'export (Blob → lien temporaire <a download>, libéré aussitôt). */
export async function exporter() {
  const r = await appelApi('compte-export', { methode: 'POST', corps: {}, brut: true })
  if (!r.ok) return r
  const date = new Date().toISOString().slice(0, 10)
  const nom = `mes-donnees-${(compte.utilisateur && compte.utilisateur.username) || 'compte'}-${date}.json`
  const url = URL.createObjectURL(r.donnees)
  const a = document.createElement('a')
  a.href = url
  a.download = nom
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 0)
  return { ok: true, nom }
}

export async function supprimerCompte({ password }) {
  const r = await appelApi('compte-suppression', { methode: 'POST', corps: { password, confirm: true } })
  if (r.ok) {
    oublierCompte()
    compte.statut = 'anonyme'
    compte.supprime = true
  }
  return r
}

/** Texte « 18:57 » en heure locale pour une date ISO UTC du serveur. */
export function heureLocale(iso) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

/** Délai restant en minutes (au moins 1) avant une date ISO, pour « bloquée pendant N minutes ». */
export function minutesRestantes(iso, maintenant = Date.now()) {
  const d = new Date(iso).getTime()
  if (Number.isNaN(d)) return 15
  return Math.max(1, Math.ceil((d - maintenant) / 60000))
}
