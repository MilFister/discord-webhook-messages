/*
 * Actions sur les embeds et leurs champs : ajouter, dupliquer, supprimer, déplacer.
 * Elles modifient message.embeds (réactif) et respectent les limites de limits.js.
 * Chaque fonction renvoie un texte français décrivant ce qui s'est passé (annonce pour les lecteurs
 * d'écran), ou '' si rien n'a changé.
 */
import { LIMITES } from '../discord/limits.js'
import { champVide, copierEmbed, deplacer, embedVide } from '../discord/embeds.js'
import { message } from './message.js'

export const peutAjouterEmbed = (etat = message) => etat.embeds.length < LIMITES.embeds

export function ajouterEmbed(etat = message) {
  if (!peutAjouterEmbed(etat)) return ''
  etat.embeds.push(embedVide())
  return `Embed ${etat.embeds.length} ajouté.`
}

export function dupliquerEmbed(i, etat = message) {
  if (!peutAjouterEmbed(etat) || !etat.embeds[i]) return ''
  etat.embeds.splice(i + 1, 0, copierEmbed(etat.embeds[i]))
  return `Embed ${i + 1} dupliqué : la copie est l’embed ${i + 2}.`
}

export function supprimerEmbed(i, etat = message) {
  if (!etat.embeds[i]) return ''
  etat.embeds.splice(i, 1)
  return `Embed ${i + 1} supprimé.`
}

export function deplacerEmbed(i, delta, etat = message) {
  const j = deplacer(etat.embeds, i, delta)
  return j < 0 ? '' : `Embed déplacé en position ${j + 1} sur ${etat.embeds.length}.`
}

export function ajouterChamp(embed) {
  if (embed.champs.length >= LIMITES.embedChamps) return ''
  embed.champs.push(champVide())
  return `Champ ${embed.champs.length} ajouté.`
}

export function dupliquerChamp(embed, i) {
  const c = embed.champs[i]
  if (!c || embed.champs.length >= LIMITES.embedChamps) return ''
  embed.champs.splice(i + 1, 0, { ...c, cle: champVide().cle })
  return `Champ ${i + 1} dupliqué : la copie est le champ ${i + 2}.`
}

export function supprimerChamp(embed, i) {
  if (!embed.champs[i]) return ''
  embed.champs.splice(i, 1)
  return `Champ ${i + 1} supprimé.`
}

export function deplacerChamp(embed, i, delta) {
  const j = deplacer(embed.champs, i, delta)
  return j < 0 ? '' : `Champ déplacé en position ${j + 1} sur ${embed.champs.length}.`
}
