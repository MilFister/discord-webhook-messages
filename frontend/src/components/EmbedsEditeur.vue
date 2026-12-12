<script setup>
// Section « Embeds » de l'éditeur : liste de cartes repliables, ajout, et annonces pour lecteurs d'écran.
// Les embeds vivent dans props.etat.embeds (état réactif modifié sur place, sans recopie) : le brouillon suit tout seul.
import { computed, nextTick, reactive, ref } from 'vue'
import { LIMITES } from '../discord/limits.js'
import {
  ajouterEmbed, descendreEmbed, dupliquerEmbed, monterEmbed, problemesEmbeds, supprimerEmbed, totalCaracteres,
} from '../discord/embeds.js'
import { message } from '../state/message.js'
import EmbedCarte from './EmbedCarte.vue'

// `etat` : l'objet { content, embeds } édité (par défaut, le message de l'éditeur ; un message suivi passe le sien).
// `prefixe` distingue les identifiants quand deux éditeurs existent dans la page (l'éditeur reste monté sous les autres écrans).
const props = defineProps({
  etat: { type: Object, default: () => message },
  prefixe: { type: String, default: '' },
  // Message suivi : le premier embed est ouvert au départ (maquette modification-mobile.html).
  ouvrirPremier: { type: Boolean, default: false },
})
const idl = (n) => (props.prefixe ? `${props.prefixe}-${n}` : n)

const ouverts = reactive({}) // identifiant local de l'embed → carte dépliée
const annonce = ref('')
const estOuvert = (e, i) => (e.id in ouverts ? !!ouverts[e.id] : props.ouvrirPremier && i === 0)
const fmt = (n) => n.toLocaleString('fr-FR')
const nb = computed(() => props.etat.embeds.length)
const total = computed(() => totalCaracteres(props.etat.embeds))
const peutAjouter = computed(() => nb.value < LIMITES.embeds)
const problemesTotaux = computed(() => problemesEmbeds(props.etat.embeds).filter((p) => p.embed === null))

function annoncer(texte) {
  annonce.value = ''
  nextTick(() => (annonce.value = texte))
}
const focus = (ident) => nextTick(() => document.getElementById(ident)?.focus())
const nomEmbed = (e, i) => `Embed ${i + 1}${e.title.trim() ? ' « ' + e.title.trim() + ' »' : ''}`

function ajouter() {
  const e = ajouterEmbed(props.etat.embeds)
  if (!e) return
  ouverts[e.id] = true
  annoncer(`Embed ${nb.value} ajouté.`)
  focus(`emb-${e.id}-titre`)
}
function dupliquer(i) {
  const nom = nomEmbed(props.etat.embeds[i], i)
  const copie = dupliquerEmbed(props.etat.embeds, i)
  if (!copie) return
  ouverts[copie.id] = true
  annoncer(`${nom} dupliqué : la copie est l’embed ${i + 2} sur ${nb.value}.`)
  focus(`emb-${copie.id}-resume`)
}
function deplacer(i, delta) {
  const e = props.etat.embeds[i]
  const j = delta < 0 ? monterEmbed(props.etat.embeds, i) : descendreEmbed(props.etat.embeds, i)
  if (j < 0) return
  annoncer(`Embed ${j + 1}${e.title.trim() ? ' « ' + e.title.trim() + ' »' : ''} déplacé en position ${j + 1} sur ${nb.value}.`)
  focus(`emb-${e.id}-${delta < 0 ? 'monter' : 'descendre'}`)
}
function supprimer(i) {
  const e = props.etat.embeds[i]
  const nom = nomEmbed(e, i)
  if (!supprimerEmbed(props.etat.embeds, i)) return
  delete ouverts[e.id]
  annoncer(`${nom} supprimé.`)
  const suivante = props.etat.embeds[Math.min(i, nb.value - 1)]
  focus(suivante ? `emb-${suivante.id}-resume` : idl('emb-ajouter'))
}
</script>

<template>
  <section :id="idl('s5')" :aria-labelledby="idl('t-s5')">
    <div class="sec">
      <h2 :id="idl('t-s5')">{{ prefixe ? '' : '5. ' }}Embeds <span class="cnt">{{ nb }} / {{ LIMITES.embeds }} · {{ fmt(total) }} / {{ fmt(LIMITES.embedsTotal) }}</span></h2>
      <p class="hint">Un embed est une carte colorée sous le texte. Touchez une carte pour l’ouvrir ou la replier.</p>
      <p v-for="p in problemesTotaux" :key="p.cible" class="note er"><span aria-hidden="true">✖</span><span>{{ p.texte }}</span></p>
    </div>

    <EmbedCarte
      v-for="(e, i) in props.etat.embeds"
      :key="e.id"
      :embed="e"
      :index="i"
      :nombre="nb"
      :ouvert="estOuvert(e, i)"
      @basculer="ouverts[e.id] = !estOuvert(e, i)"
      @dupliquer="dupliquer(i)"
      @monter="deplacer(i, -1)"
      @descendre="deplacer(i, 1)"
      @supprimer="supprimer(i)"
      @annonce="annoncer"
    />

    <div class="ajout-embed">
      <button
        :id="idl('emb-ajouter')" type="button" class="btn full"
        :aria-disabled="peutAjouter ? 'false' : 'true'"
        :aria-describedby="peutAjouter ? undefined : idl('emb-limite')"
        @click="peutAjouter && ajouter()"
      >＋ Ajouter un embed ({{ nb }} / {{ LIMITES.embeds }})</button>
      <p v-if="!peutAjouter" :id="idl('emb-limite')" class="hint">
        Limite atteinte : {{ LIMITES.embeds }} embeds au plus par message. Supprimez un embed pour en ajouter un autre.
      </p>
    </div>

    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
  </section>
</template>
