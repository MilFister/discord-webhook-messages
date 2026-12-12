/*
 * Options d'envoi (cahier §3) : fil, post de forum. Fonctions PURES ; les bornes viennent de limits.js.
 */
import { LIMITES, compter } from './limits.js'
import { validerIdentifiant } from './assistants.js'

/** Identifiant du fil saisi : { ok, id, erreur } (17 à 20 chiffres, comme les autres identifiants). */
export function validerFil(saisie) {
  const v = validerIdentifiant(saisie)
  if (v.ok) return v
  return {
    ...v,
    erreur: v.id === ''
      ? `Saisissez l’identifiant du fil : ${LIMITES.identifiantMin} à ${LIMITES.identifiantMax} chiffres. Dans Discord : appui long sur le fil › Copier l’identifiant du fil.`
      : `L’identifiant du fil doit contenir uniquement des chiffres, de ${LIMITES.identifiantMin} à ${LIMITES.identifiantMax} (ici : ${[...v.id].length} caractères). Dans Discord : appui long sur le fil › Copier l’identifiant du fil.`,
  }
}

/** Titre du post de forum : { ok, titre, erreur } (de 1 à `filTitre` caractères). */
export function validerTitreForum(saisie) {
  const titre = String(saisie ?? '').trim()
  const n = compter(titre)
  if (n === 0) return { ok: false, titre, erreur: 'Saisissez le titre du post de forum : Discord en demande un pour créer un post.' }
  if (n > LIMITES.filTitre) {
    return { ok: false, titre, erreur: `Le titre du post dépasse de ${n - LIMITES.filTitre} caractère${n - LIMITES.filTitre > 1 ? 's' : ''} : Discord n’en accepte que ${LIMITES.filTitre}. Raccourcissez-le.` }
  }
  return { ok: true, titre, erreur: '' }
}

/** Phrase de blocage des options d'envoi, ou null si elles sont valides. */
export function raisonOptions({ fil = false, filId = '', forum = false, forumTitre = '' } = {}) {
  if (fil && forum) return 'Choisissez « Publier dans un fil » ou « Créer un post de forum », pas les deux : un message ne part pas dans les deux à la fois.'
  if (fil) {
    const v = validerFil(filId)
    if (!v.ok) return v.erreur
  }
  if (forum) {
    const v = validerTitreForum(forumTitre)
    if (!v.ok) return v.erreur
  }
  return null
}
