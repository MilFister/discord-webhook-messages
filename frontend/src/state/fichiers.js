/*
 * Fichiers joints au message : EN MÉMOIRE SEULEMENT.
 * Ils ne figurent ni dans le brouillon, ni dans localStorage, ni dans une requête vers notre serveur :
 * ils partent directement vers Discord au moment de l'envoi. Chaque élément :
 * { id, file (objet File), nom, taille, url (URL blob: pour une image affichable, sinon '') }.
 */
import { reactive } from 'vue'
import { controlerAjout, imageAffichable } from '../discord/fichiers.js'

export const fichiers = reactive({ liste: [], alertes: [] })
let suivant = 1

function creerUrl(file) {
  try {
    return imageAffichable(file) && typeof URL !== 'undefined' && URL.createObjectURL ? URL.createObjectURL(file) : ''
  } catch {
    return ''
  }
}
function libererUrl(url) {
  if (url && typeof URL !== 'undefined' && URL.revokeObjectURL) URL.revokeObjectURL(url)
}

/**
 * Ajoute les fichiers choisis, dans l'ordre, ceux qui tiennent seulement. Les refus sont expliqués
 * dans `fichiers.alertes` ({ titre, texte }). Renvoie le nombre de fichiers ajoutés.
 */
export function ajouterFichiers(choix) {
  const files = Array.from(choix || [])
  fichiers.alertes = []
  let ajoutes = 0
  for (const file of files) {
    const nom = String(file.name || 'fichier')
    const refus = controlerAjout(fichiers.liste, nom, file.size)
    if (refus) {
      fichiers.alertes.push({ titre: refus.titre, texte: refus.texte })
      continue
    }
    fichiers.liste.push({ id: 'f' + suivant++, file, nom, taille: file.size, url: creerUrl(file) })
    ajoutes++
  }
  return ajoutes
}

/** Retire un fichier et libère son URL. Renvoie l'élément retiré, ou null. */
export function retirerFichier(id) {
  const i = fichiers.liste.findIndex((f) => f.id === id)
  if (i < 0) return null
  const [f] = fichiers.liste.splice(i, 1)
  libererUrl(f.url)
  fichiers.alertes = []
  return f
}

/** Vide tout (« Nouveau message ») et libère les URL. */
export function viderFichiers() {
  for (const f of fichiers.liste) libererUrl(f.url)
  fichiers.liste = []
  fichiers.alertes = []
}
