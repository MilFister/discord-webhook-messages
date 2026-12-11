// Mesure la hauteur réelle de la barre collante (.bar) et la pose dans --h-bar sur .app,
// pour que la réserve du pied de page suive le texte agrandi ou une explication .why longue.
// CSSOM (setProperty) : compatible avec la CSP, aucun attribut style en ligne.
import { onBeforeUnmount, onMounted, watch } from 'vue'

export function poserHauteurBarre(barre) {
  const app = barre.closest('.app')
  if (!app) return () => {}
  const poser = () => {
    const h = Math.ceil(barre.getBoundingClientRect().height)
    if (h > 0) app.style.setProperty('--h-bar', `${h}px`)
  }
  poser()
  let obs = null
  if (typeof ResizeObserver !== 'undefined') {
    obs = new ResizeObserver(poser)
    obs.observe(barre)
  }
  return () => {
    obs?.disconnect()
    app.style.removeProperty('--h-bar')
  }
}

// À appeler dans setup() avec la ref du <div class="bar"> (qui peut apparaître et disparaître).
export function suivreHauteurBarre(refBarre) {
  let arreter = null
  const relancer = () => {
    if (arreter) arreter()
    arreter = refBarre.value ? poserHauteurBarre(refBarre.value) : null
  }
  onMounted(() => {
    relancer()
    watch(refBarre, relancer, { flush: 'post' })
  })
  onBeforeUnmount(() => arreter?.())
}
