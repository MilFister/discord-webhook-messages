/*
 * Thème de l'aperçu Discord (indépendant du thème du site), mémorisé sur l'appareil.
 * Valeurs : 'site' (par défaut), 'light', 'dark'.
 */
import { ref } from 'vue'

export const CLE_APERCU = 'dwm.apercu'
export const THEMES_APERCU = Object.freeze([
  { id: 'site', libelle: 'Comme le site' },
  { id: 'light', libelle: 'Discord clair' },
  { id: 'dark', libelle: 'Discord sombre' },
])

function lire() {
  try {
    const v = localStorage.getItem(CLE_APERCU)
    return THEMES_APERCU.some((t) => t.id === v) ? v : 'site'
  } catch {
    return 'site'
  }
}

export const themeApercu = ref(lire())

export function choisirThemeApercu(id) {
  if (!THEMES_APERCU.some((t) => t.id === id)) return
  themeApercu.value = id
  try {
    localStorage.setItem(CLE_APERCU, id)
  } catch {
    /* stockage refusé : le choix vaut pour cette visite seulement */
  }
}
