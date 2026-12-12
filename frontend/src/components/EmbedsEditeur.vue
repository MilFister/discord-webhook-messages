<script setup>
// Section « Embeds » de l'éditeur : liste de cartes repliables, ajout, et annonces pour lecteurs d'écran.
// Les embeds vivent dans message.embeds (état réactif modifié sur place, sans recopie) : le brouillon suit tout seul.
import { computed, nextTick, reactive, ref } from 'vue'
import { LIMITES } from '../discord/limits.js'
import {
  ajouterEmbed, descendreEmbed, dupliquerEmbed, monterEmbed, problemesEmbeds, supprimerEmbed, totalCaracteres,
} from '../discord/embeds.js'
import { message } from '../state/message.js'
import EmbedCarte from './EmbedCarte.vue'

const ouverts = reactive({}) // identifiant local de l'embed → carte dépliée
const annonce = ref('')
const fmt = (n) => n.toLocaleString('fr-FR')
const nb = computed(() => message.embeds.length)
const total = computed(() => totalCaracteres(message.embeds))
const peutAjouter = computed(() => nb.value < LIMITES.embeds)
const problemesTotaux = computed(() => problemesEmbeds(message.embeds).filter((p) => p.embed === null))

function annoncer(texte) {
  annonce.value = ''
  nextTick(() => (annonce.value = texte))
}
const focus = (ident) => nextTick(() => document.getElementById(ident)?.focus())
const nomEmbed = (e, i) => `Embed ${i + 1}${e.title.trim() ? ' « ' + e.title.trim() + ' »' : ''}`

function ajouter() {
  const e = ajouterEmbed(message.embeds)
  if (!e) return
  ouverts[e.id] = true
  annoncer(`Embed ${nb.value} ajouté.`)
  focus(`emb-${e.id}-titre`)
}
function dupliquer(i) {
  const nom = nomEmbed(message.embeds[i], i)
  const copie = dupliquerEmbed(message.embeds, i)
  if (!copie) return
  ouverts[copie.id] = true
  annoncer(`${nom} dupliqué : la copie est l’embed ${i + 2} sur ${nb.value}.`)
  focus(`emb-${copie.id}-resume`)
}
function deplacer(i, delta) {
  const e = message.embeds[i]
  const j = delta < 0 ? monterEmbed(message.embeds, i) : descendreEmbed(message.embeds, i)
  if (j < 0) return
  annoncer(`Embed ${j + 1}${e.title.trim() ? ' « ' + e.title.trim() + ' »' : ''} déplacé en position ${j + 1} sur ${nb.value}.`)
  focus(`emb-${e.id}-${delta < 0 ? 'monter' : 'descendre'}`)
}
function supprimer(i) {
  const e = message.embeds[i]
  const nom = nomEmbed(e, i)
  if (!supprimerEmbed(message.embeds, i)) return
  delete ouverts[e.id]
  annoncer(`${nom} supprimé.`)
  const suivante = message.embeds[Math.min(i, nb.value - 1)]
  focus(suivante ? `emb-${suivante.id}-resume` : 'emb-ajouter')
}
</script>

<template>
  <section id="s5" aria-labelledby="t-s5">
    <div class="sec">
      <h2 id="t-s5">5. Embeds <span class="cnt">{{ nb }} / {{ LIMITES.embeds }} · {{ fmt(total) }} / {{ fmt(LIMITES.embedsTotal) }}</span></h2>
      <p class="hint">Un embed est une carte colorée sous le texte. Touchez une carte pour l’ouvrir ou la replier.</p>
      <p v-for="p in problemesTotaux" :key="p.cible" class="note er"><span aria-hidden="true">✖</span><span>{{ p.texte }}</span></p>
    </div>

    <EmbedCarte
      v-for="(e, i) in message.embeds"
      :key="e.id"
      :embed="e"
      :index="i"
      :nombre="nb"
      :ouvert="!!ouverts[e.id]"
      @basculer="ouverts[e.id] = !ouverts[e.id]"
      @dupliquer="dupliquer(i)"
      @monter="deplacer(i, -1)"
      @descendre="deplacer(i, 1)"
      @supprimer="supprimer(i)"
      @annonce="annoncer"
    />

    <div class="ajout-embed">
      <button
        id="emb-ajouter" type="button" class="btn full"
        :aria-disabled="peutAjouter ? 'false' : 'true'"
        :aria-describedby="peutAjouter ? undefined : 'emb-limite'"
        @click="peutAjouter && ajouter()"
      >＋ Ajouter un embed ({{ nb }} / {{ LIMITES.embeds }})</button>
      <p v-if="!peutAjouter" id="emb-limite" class="hint">
        Limite atteinte : {{ LIMITES.embeds }} embeds au plus par message. Supprimez un embed pour en ajouter un autre.
      </p>
    </div>

    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
  </section>
</template>
