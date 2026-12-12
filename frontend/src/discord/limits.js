/*
 * Limites de Discord : LE fichier unique où elles sont écrites (architecture §10).
 * Aucun autre fichier ne doit répéter ces nombres : on les importe d'ici.
 */

export const LIMITES = Object.freeze({
  /** Texte du message (content) : 2 000 caractères. */
  contenu: 2000,
  /** Nom affiché (username) : de 1 à 80 caractères. */
  nomMin: 1,
  nomMax: 80,
  /** Nombre d'embeds par message. */
  embeds: 10,
  /** Total des caractères de tous les embeds d'un message (titres, descriptions, champs, pied, auteur). */
  embedsTotal: 6000,
  /** Titre d'un embed. */
  embedTitre: 256,
  /** Description d'un embed. */
  embedDescription: 4096,
  /** Nombre de champs (fields) par embed. */
  embedChamps: 25,
  /** Nom d'un champ d'embed. */
  champNom: 256,
  /** Valeur d'un champ d'embed. */
  champValeur: 1024,
  /** Pied (footer) d'un embed. */
  embedPied: 2048,
  /** Nom d'auteur d'un embed. */
  embedAuteur: 256,
  /** Adresse (lien, image, icône) d'un embed : 2 048 caractères. */
  adresse: 2048,
  /**
   * Brouillon : un texte relu peut dépasser les limites ci-dessus jusqu'à ce multiple (on ne perd
   * rien de ce que la personne avait écrit) ; l'envoi reste bloqué tant que la limite exacte est dépassée.
   */
  margeBrouillon: 2,
  /** Identifiant Discord (« snowflake ») d'un rôle, d'un membre ou d'un salon : de 17 à 20 chiffres. */
  identifiantMin: 17,
  identifiantMax: 20,
  /** Titre d'un post de forum (thread_name) : de 1 à 100 caractères. */
  filTitre: 100,
  /** Drapeau de message « envoi silencieux » (SUPPRESS_NOTIFICATIONS). Le bit 4 (SUPPRESS_EMBEDS) n'est jamais utilisé. */
  drapeauSilencieux: 4096,
  /** Nombre de fichiers joints par message. */
  fichiers: 10,
  /** Taille des fichiers joints : environ 10 Mo (en octets). */
  fichiersOctets: 10 * 1024 * 1024,
})

/**
 * Compte les caractères comme Discord : en points de code Unicode, pas en unités UTF-16.
 * Un émoji (même hors du plan de base, comme 😀) compte donc pour 1.
 */
export function compter(texte) {
  if (texte === null || texte === undefined) return 0
  return [...String(texte)].length
}
