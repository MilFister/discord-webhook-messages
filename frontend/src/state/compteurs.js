/*
 * Liste des compteurs de limites affichés (dans .bar, .sendbox et l'écran d'envoi).
 * Seules les limites qui servent dans cette version y figurent. Une entrée peut fournir son propre
 * `texte` (les octets des fichiers s'affichent en Mo).
 * `cacherSiVide` : dans la barre mobile (variante « bar »), l'entrée n'apparaît que si sa valeur n'est pas 0
 * (ou si elle dépasse sa limite) ; les jauges « box » les gardent toujours.
 */
import { computed } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { totalCaracteres } from '../discord/embeds.js'
import { message } from './message.js'
import { fichiers } from './fichiers.js'
import { formaterMo, totalOctets } from '../discord/fichiers.js'

export const compteurs = computed(() => [
  { id: 'texte', libelle: 'Texte', valeur: compter(message.content), max: LIMITES.contenu },
  { id: 'nom', libelle: 'Nom', valeur: compter(message.username.trim()), max: LIMITES.nomMax },
  { id: 'embeds', libelle: 'Embeds', valeur: message.embeds.length, max: LIMITES.embeds },
  { id: 'embeds-total', libelle: 'Total embeds', valeur: totalCaracteres(message.embeds), max: LIMITES.embedsTotal },
  { id: 'fichiers', libelle: 'Fichiers', valeur: fichiers.liste.length, max: LIMITES.fichiers, cacherSiVide: true },
  {
    id: 'fichiers-taille', libelle: 'Taille des fichiers', valeur: totalOctets(fichiers.liste), max: LIMITES.fichiersOctets,
    texte: `${formaterMo(totalOctets(fichiers.liste))} / ${formaterMo(LIMITES.fichiersOctets)}`, cacherSiVide: true,
  },
])
