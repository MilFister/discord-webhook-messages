<script setup>
// Barre d'outils de mise en forme, réutilisable : elle agit sur n'importe quelle zone de texte
// (prop `cible` : fonction qui renvoie l'élément). Le modèle Vue suit : après chaque action on
// déclenche un évènement « input » sur la zone, que v-model écoute.
import { nextTick, ref } from 'vue'
import { ACTIONS, LANGAGES, lienMasque } from '../discord/format.js'
import { adresseHttp } from '../discord/markdown.js'

const props = defineProps({
  cible: { type: Function, required: true },
  id: { type: String, default: 'tb' },
})

const groupes = [
  { nom: 'Style', boutons: [
    { a: 'gras', l: 'Gras', t: 'B', cl: 'b' }, { a: 'italique', l: 'Italique', t: 'I', cl: 'i' },
    { a: 'souligne', l: 'Souligné', t: 'U', cl: 'u' }, { a: 'barre', l: 'Barré', t: 'S', cl: 's' },
    { a: 'spoiler', l: 'Spoiler', t: '▮ Spoiler', large: true },
  ] },
  { nom: 'Titres', boutons: [
    { a: 'h1', l: 'Titre 1', t: 'H1' }, { a: 'h2', l: 'Titre 2', t: 'H2' }, { a: 'h3', l: 'Titre 3', t: 'H3' },
    { a: 'petit', l: 'Petit texte', t: 'Petit texte', large: true },
  ] },
  { nom: 'Listes', boutons: [
    { a: 'puces', l: 'Liste à puces', t: '•' }, { a: 'numerotee', l: 'Liste numérotée', t: '1.' },
    { a: 'citation', l: 'Citation', t: '❝' },
  ] },
  { nom: 'Code', boutons: [
    { a: 'code', l: 'Code en ligne', t: '</>' }, { a: 'bloc', l: 'Bloc de code', t: 'Bloc de code', large: true },
    { a: 'lien', l: 'Lien masqué', t: '🔗' },
  ] },
]

const langage = ref('')

function appliquer(mod) {
  const el = props.cible()
  if (!el || !mod) return
  el.focus()
  el.setRangeText(mod.insere, mod.de, mod.a, 'end')
  el.setSelectionRange(mod.debut, mod.fin)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function agir(a) {
  const el = props.cible()
  if (!el) return
  if (a === 'lien') return ouvrirLien(el)
  appliquer(ACTIONS[a](el.value, el.selectionStart, el.selectionEnd, { langage: langage.value }))
}

// ── Assistant « Lien masqué » (panneau sous la barre) ──
const lienOuvert = ref(false)
const texteLien = ref('')
const adresseLien = ref('')
const erreur = ref('')
const champTexte = ref(null)
let plage = [0, 0]

function ouvrirLien(el) {
  plage = [el.selectionStart, el.selectionEnd]
  texteLien.value = el.value.slice(plage[0], plage[1])
  adresseLien.value = ''
  erreur.value = ''
  lienOuvert.value = true
  nextTick(() => champTexte.value?.focus())
}
function fermerLien(rendreFocus = true) {
  lienOuvert.value = false
  if (rendreFocus) nextTick(() => props.cible()?.focus())
}
function validerLien() {
  const url = adresseLien.value.trim()
  if (!adresseHttp(url)) {
    erreur.value = 'L’adresse doit commencer par http:// ou https:// (par exemple https://exemple.fr).'
    return
  }
  const mod = lienMasque(plage[0], plage[1], texteLien.value, url)
  lienOuvert.value = false
  appliquer(mod)
}
</script>

<template>
  <div class="tb">
    <div v-for="g in groupes" :key="g.nom" role="group" :aria-label="g.nom">
      <button
        v-for="b in g.boutons"
        :key="b.a"
        type="button"
        class="btn"
        :class="{ w: b.large }"
        :aria-label="b.l"
        :aria-expanded="b.a === 'lien' ? (lienOuvert ? 'true' : 'false') : undefined"
        :data-action="b.a"
        @click="agir(b.a)"
      >
        <span v-if="b.cl" aria-hidden="true" :class="'tb-' + b.cl">{{ b.t }}</span>
        <span v-else aria-hidden="true">{{ b.t }}</span>
      </button>
    </div>
  </div>
  <div class="lang">
    <label :for="id + '-langage'">Langage du bloc de code</label>
    <select :id="id + '-langage'" v-model="langage">
      <option v-for="l in LANGAGES" :key="l" :value="l">{{ l === '' ? 'Aucun' : l }}</option>
    </select>
  </div>
  <form
    v-if="lienOuvert"
    class="note in lien-assistant"
    role="group"
    aria-label="Lien masqué"
    novalidate
    @submit.prevent="validerLien"
    @keydown.esc.stop.prevent="fermerLien()"
  >
    <div class="lien-champs">
      <label class="l" :for="id + '-lien-texte'">Texte du lien</label>
      <input :id="id + '-lien-texte'" ref="champTexte" v-model="texteLien" type="text" autocomplete="off" />
      <label class="l" :for="id + '-lien-url'">Adresse (https://…)</label>
      <input
        :id="id + '-lien-url'"
        v-model="adresseLien"
        type="url"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://…"
        :aria-invalid="erreur ? 'true' : 'false'"
        :aria-describedby="erreur ? id + '-lien-err' : undefined"
      />
      <p v-if="erreur" :id="id + '-lien-err'" class="note er" role="alert">
        <span aria-hidden="true">✖</span><span>{{ erreur }}</span>
      </p>
      <div class="row">
        <button type="submit" class="btn pri">Insérer le lien</button>
        <button type="button" class="btn" @click="fermerLien()">Annuler</button>
      </div>
    </div>
  </form>
</template>
