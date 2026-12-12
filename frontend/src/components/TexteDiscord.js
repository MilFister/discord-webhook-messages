// Rend l'arbre de jetons de discord/markdown.js avec h() : aucun HTML brut n'est injecté.
// Tout texte passe par des nœuds texte de Vue, donc <script> reste du texte.
import { defineComponent, h, ref } from 'vue'
import { analyser, analyserEnLigne } from '../discord/markdown.js'
import { finIdentifiant, formaterDateDiscord } from '../discord/assistants.js'

const Spoiler = defineComponent({
  name: 'SpoilerDiscord',
  props: { enfants: { type: Array, required: true }, maintenant: { type: [Date, Number, String], default: undefined } },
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
        rendreLigne(props.enfants, props.maintenant),
      )
  },
})

const BALISES = { gras: 'b', italique: 'i', souligne: 'u', barre: 's' }

const MENTIONS = { membre: '@membre ', role: '@rôle ', salon: '#salon ' }

/** `maintenant` : l'instant de référence des dates relatives (« dans 7 jours »), injectable pour les tests. */
export function rendreLigne(jetons, maintenant) {
  return jetons.map((j) => {
    switch (j.type) {
      case 'mention':
        return h('span', { class: 'mn' }, j.genre === 'tous' ? j.texte : MENTIONS[j.genre] + finIdentifiant(j.id))
      case 'date': {
        const t = formaterDateDiscord(j.secondes, j.style, { maintenant: maintenant ?? new Date() })
        return t ? h('span', { class: 'dt' }, t) : `<t:${j.secondes}${j.style === 'f' ? '' : ':' + j.style}>`
      }
      case 'texte':
        return j.texte
      case 'saut':
        return h('br')
      case 'code':
        return h('code', j.texte)
      case 'spoiler':
        return h(Spoiler, { enfants: j.enfants, maintenant })
      case 'lien':
        return h('a', { href: j.href, target: '_blank', rel: 'noopener noreferrer nofollow' }, rendreLigne(j.enfants, maintenant))
      default:
        return h(BALISES[j.type] || 'span', rendreLigne(j.enfants || [], maintenant))
    }
  })
}

function rendreListe(l, maintenant) {
  return h(
    l.ordonnee ? 'ol' : 'ul',
    l.ordonnee && l.debut !== 1 ? { start: l.debut } : null,
    l.items.map((it) => h('li', [...rendreLigne(it.enfants, maintenant), ...it.sousListes.map((x) => rendreListe(x, maintenant))])),
  )
}

export function rendreBlocs(blocs, maintenant) {
  return blocs.map((b) => {
    switch (b.type) {
      case 'titre':
        return h('div', { class: 'h' + b.niveau }, rendreLigne(b.enfants, maintenant))
      case 'petit':
        return h('small', { class: 'sm' }, rendreLigne(b.enfants, maintenant))
      case 'liste':
        return rendreListe(b, maintenant)
      case 'citation':
        return h('blockquote', rendreBlocs(b.enfants, maintenant))
      case 'bloc-code':
        return h('pre', h('code', { 'data-langage': b.langage || undefined }, b.texte))
      default:
        return h('p', rendreLigne(b.enfants, maintenant))
    }
  })
}

export default defineComponent({
  name: 'TexteDiscord',
  // enLigne : mise en forme « en ligne seulement » (titre, nom de champ) dans un <span>, sans bloc ni lien.
  props: {
    source: { type: String, default: '' },
    enLigne: { type: Boolean, default: false },
    maintenant: { type: [Date, Number, String], default: undefined },
  },
  setup(props) {
    return () =>
      props.enLigne
        ? h('span', { class: 'tx' }, rendreLigne(analyserEnLigne(props.source)))
        : h('div', { class: 'tx' }, rendreBlocs(analyser(props.source), props.maintenant))
  },
})
