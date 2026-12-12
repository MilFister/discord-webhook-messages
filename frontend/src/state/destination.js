/*
 * Destination du message : un lien collé à la main, ou un webhook enregistré dans le compte (architecture §17.10.6).
 *
 * SÉCURITÉ : le lien complet d'un webhook enregistré n'existe qu'ici, dans une variable de module en mémoire.
 * Il n'est jamais rangé dans `message.webhookUrl` (donc ni dans le champ visible ni dans le brouillon), ni dans
 * localStorage, ni dans l'adresse de la page, ni dans le DOM : seuls le nom et « …a1b2 » (`indice`) s'affichent.
 * Il est effacé au retour en mode manuel, au choix d'un autre webhook, à « Nouveau message », à la suppression
 * de ce webhook, à la déconnexion et à la suppression du compte.
 */
import { computed, reactive, shallowRef } from 'vue'
import { appelApi } from '../api/client.js'
import { surOubliCompte } from './compte.js'
import { message, surReinitialisation } from './message.js'

export const destination = reactive({
  mode: 'manuel', // 'manuel' | 'enregistre'
  webhookId: null,
  nom: '',
  indice: '', // « a1b2 »
  chargement: false,
  erreur: '', // échec du choix (clé absente, webhook supprimé…) : texte français, sans lien
  enregistrer: false, // case « Enregistrer ce webhook dans mes webhooks » (lien collé)
})

const lienEnregistre = shallowRef('')
let jeton = 0 // ignore la réponse d'un choix périmé

/** Lien utilisé pour vérifier et envoyer : celui du webhook enregistré en mode « enregistre », sinon le champ collé. */
export const lienEnvoi = computed(() => (destination.mode === 'enregistre' ? lienEnregistre.value : message.webhookUrl))

/** Vrai quand un webhook enregistré est choisi mais que son lien n'est pas encore arrivé. */
export const lienEnAttente = computed(() => destination.mode === 'enregistre' && !lienEnregistre.value)

function effacerLien() {
  jeton++
  lienEnregistre.value = ''
  destination.chargement = false
}

/** Retour au lien collé à la main : le lien enregistré est effacé de la mémoire. */
export function choisirManuel() {
  effacerLien()
  destination.mode = 'manuel'
  destination.webhookId = null
  destination.nom = ''
  destination.indice = ''
  destination.erreur = ''
}

/**
 * Choisit un webhook enregistré : demande le lien complet au serveur (POST webhook-lien, réponse no-store),
 * le garde en mémoire seulement. En cas d'échec le choix est annulé et `erreur` explique pourquoi.
 */
export async function choisirEnregistre(webhook) {
  if (destination.mode === 'enregistre' && destination.webhookId === webhook.id && lienEnregistre.value) return { ok: true }
  effacerLien()
  const mien = jeton
  destination.mode = 'enregistre'
  destination.webhookId = webhook.id
  destination.nom = webhook.name
  destination.indice = webhook.hint
  destination.erreur = ''
  destination.chargement = true
  const r = await appelApi('webhook-lien', { methode: 'POST', corps: { id: webhook.id } })
  if (mien !== jeton) return { ok: false, perime: true } // un autre choix a pris la suite
  destination.chargement = false
  if (r.ok && r.donnees && typeof r.donnees.url === 'string') {
    lienEnregistre.value = r.donnees.url
    return { ok: true }
  }
  const erreur = r.ok ? 'Le lien de ce webhook n’a pas pu être lu. Réessayez dans un instant.' : r.message
  choisirManuel()
  destination.erreur = erreur
  return { ok: false, message: erreur }
}

surReinitialisation(() => {
  choisirManuel()
  destination.enregistrer = false
})
surOubliCompte(() => {
  choisirManuel()
  destination.enregistrer = false
})
