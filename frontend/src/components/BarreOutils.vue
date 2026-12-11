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
  libelle: { type: String, default: 'Mise en forme du texte' },
})

const groupes = [
  { nom: 'Style', boutons: [
    { a: 'gras', l: 'Gras', t: 'B', cl: 'b' }, { a: 'italique', l: 'Italique', t: 'I', cl: 'i' },
    { a: 'souligne', l: 'Souligné', t: 'U', cl: 'u' }, { a: 'barre', l: 'Barré', t: 'S', cl: 's' },
    { a: 'spoiler', l: 'Spoiler', t: '▮ Spoiler', large: true },
  ] },
  { nom: 'Titres et petit texte', boutons: [
    { a: 'h1', l: 'H1, titre niveau 1', t: 'H1' }, { a: 'h2', l: 'H2, titre niveau 2', t: 'H2' }, { a: 'h3', l: 'H3, titre niveau 3', t: 'H3' },
    { a: 'petit', l: 'Petit texte', t: 'Petit texte', large: true },
  ] },
  { nom: 'Listes et citation', boutons: [
    { a: 'puces', l: 'Liste à puces', t: '•' }, { a: 'numerotee', l: '1. Liste numérotée', t: '1.' },
    { a: 'citation', l: 'Citation', t: '❝' },
  ] },
  { nom: 'Code et lien', boutons: [
    { a: 'code', l: 'Code en ligne', t: '</>' }, { a: 'bloc', l: 'Bloc de code', t: 'Bloc de code', large: true },
    { a: 'lien', l: 'Lien masqué', t: '🔗' },
  ] },
]

const langage = ref('')

// ── Navigation au clavier (role=toolbar) : un seul bouton dans l'ordre de tabulation ──
const barre = ref(null)
const actif = ref('gras')

function boutons() {
  return Array.from(barre.value?.querySelectorAll('button') ?? [])
}
function surTouche(e) {
  const liste = boutons()
  const i = liste.indexOf(e.target)
  if (i < 0) return
  let j
  if (e.key === 'ArrowRight') j = (i + 1) % liste.length
  else if (e.key === 'ArrowLeft') j = (i - 1 + liste.length) % liste.length
  else if (e.key === 'Home') j = 0
  else if (e.key === 'End') j = liste.length - 1
  else return
  e.preventDefault()
  actif.value = liste[j].dataset.action
  liste[j].focus()
}

function appliquer(mod) {
  const el = props.cible()
  if (!el || !mod) return
  el.focus()
  el.setRangeText(mod.insere, mod.de, mod.a, 'end')
  el.setSelectionRange(mod.debut, mod.fin)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

function agir(a) {
  actif.value = a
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
  <div ref="barre" class="tb" role="toolbar" :aria-label="libelle" @keydown="surTouche">
    <div v-for="g in groupes" :key="g.nom" role="group" :aria-label="g.nom">
      <button
        v-for="b in g.boutons"
        :key="b.a"
        type="button"
        class="btn"
        :class="{ w: b.large }"
        :aria-label="b.l"
        :aria-expanded="b.a === 'lien' ? (lienOuvert ? 'true' : 'false') : undefined"
        :tabindex="b.a === actif ? 0 : -1"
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
      <option v-for="l in LANGAGES" :key="l.code" :value="l.code">{{ l.libelle }}</option>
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
        <button type="submit" class="btn">Insérer le lien</button>
        <button type="button" class="btn" @click="fermerLien()">Annuler</button>
      </div>
    </div>
  </form>
</template>
