/*
 * Valeurs saisies à l'installation (nom de l'éditeur, adresse de contact), lues sur la route publique « legal ».
 * Sans base ou avant l'installation, l'API répond des valeurs vides : l'écran affiche alors un texte de repli.
 */
import { reactive } from 'vue'
import { appelApi } from '../api/client.js'

export const legal = reactive({ editeur: '', contact: '', etat: 'inconnu' }) // inconnu | cours | pret

export async function chargerLegal() {
  if (legal.etat !== 'inconnu') return
  legal.etat = 'cours'
  const rep = await appelApi('legal')
  if (rep.ok && rep.donnees) {
    legal.editeur = typeof rep.donnees.publisher_name === 'string' ? rep.donnees.publisher_name : ''
    legal.contact = typeof rep.donnees.contact_email === 'string' ? rep.donnees.contact_email : ''
    legal.etat = 'pret'
  } else {
    legal.etat = 'inconnu' // on réessaiera à la prochaine ouverture de l'écran
  }
}

export function reinitialiserLegal() {
  legal.editeur = ''
  legal.contact = ''
  legal.etat = 'inconnu'
}
