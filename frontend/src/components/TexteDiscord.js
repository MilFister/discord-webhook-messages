// Rend l'arbre de jetons de discord/markdown.js avec h() : aucun HTML brut n'est injecté.
// Tout texte passe par des nœuds texte de Vue, donc <script> reste du texte.
import { defineComponent, h, ref } from 'vue'
import { analyser, analyserEnLigne } from '../discord/markdown.js'

const Spoiler = defineComponent({
  name: 'SpoilerDiscord',
  props: { enfants: { type: Array, required: true } },
  setup(props) {
    const revele = ref(false)
    const bascule = () => (revele.value = !revele.value)
    return () =>
      h(
        'span',
        {
          class: ['spo', { rev: revele.value }],
          role: 'button',
          tabindex: 0,
          'aria-pressed': revele.value ? 'true' : 'false',
          'aria-label': revele.value ? undefined : 'Spoiler masqué : activer pour le révéler',
          onClick: bascule,
          onKeydown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              bascule()
            }
          },
        },
        rendreLigne(props.enfants),
      )
  },
})

const BALISES = { gras: 'b', italique: 'i', souligne: 'u', barre: 's' }

export function rendreLigne(jetons) {
  return jetons.map((j) => {
    switch (j.type) {
      case 'texte':
        return j.texte
      case 'saut':
        return h('br')
      case 'code':
        return h('code', j.texte)
      case 'spoiler':
        return h(Spoiler, { enfants: j.enfants })
      case 'lien':
        return h('a', { href: j.href, target: '_blank', rel: 'noopener noreferrer nofollow' }, rendreLigne(j.enfants))
      default:
        return h(BALISES[j.type] || 'span', rendreLigne(j.enfants || []))
    }
  })
}

function rendreListe(l) {
  return h(
    l.ordonnee ? 'ol' : 'ul',
    l.ordonnee && l.debut !== 1 ? { start: l.debut } : null,
    l.items.map((it) => h('li', [...rendreLigne(it.enfants), ...it.sousListes.map(rendreListe)])),
  )
}

export function rendreBlocs(blocs) {
  return blocs.map((b) => {
    switch (b.type) {
      case 'titre':
        return h('div', { class: 'h' + b.niveau }, rendreLigne(b.enfants))
      case 'petit':
        return h('small', { class: 'sm' }, rendreLigne(b.enfants))
      case 'liste':
        return rendreListe(b)
      case 'citation':
        return h('blockquote', rendreBlocs(b.enfants))
      case 'bloc-code':
        return h('pre', h('code', { 'data-langage': b.langage || undefined }, b.texte))
      default:
        return h('p', rendreLigne(b.enfants))
    }
  })
}

export default defineComponent({
  name: 'TexteDiscord',
  // enLigne : mise en forme « en ligne seulement » (titre, nom de champ) dans un <span>, sans bloc ni lien.
  props: { source: { type: String, default: '' }, enLigne: { type: Boolean, default: false } },
  setup(props) {
    return () =>
      props.enLigne
        ? h('span', { class: 'tx' }, rendreLigne(analyserEnLigne(props.source)))
        : h('div', { class: 'tx' }, rendreBlocs(analyser(props.source)))
  },
})
