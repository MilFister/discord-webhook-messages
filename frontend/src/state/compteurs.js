/*
 * Liste des compteurs de limites affichés (dans .bar, .sendbox et l'écran d'envoi).
 * Seules les limites qui servent dans cette version y figurent ; les lots suivants ajoutent
 * Fichiers (lot 4) en ajoutant une entrée ici.
 */
import { computed } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { totalCaracteres } from '../discord/embeds.js'
import { message } from './message.js'

export const compteurs = computed(() => [
  { id: 'texte', libelle: 'Texte', valeur: compter(message.content), max: LIMITES.contenu },
  { id: 'nom', libelle: 'Nom', valeur: compter(message.username.trim()), max: LIMITES.nomMax },
  { id: 'embeds', libelle: 'Embeds', valeur: message.embeds.length, max: LIMITES.embeds },
  {
    id: 'embeds-total',
    libelle: 'Embeds, caractères',
    valeur: totalCaracteres(message.embeds),
    max: LIMITES.embedsTotal,
  },
])
