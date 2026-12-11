<script setup>
// Section « Embeds » de l'éditeur : liste de cartes repliables, ajout, annonces pour les lecteurs d'écran.
import { nextTick, ref } from 'vue'
import { LIMITES } from '../discord/limits.js'
import { message } from '../state/message.js'
import { ajouterEmbed, deplacerEmbed, dupliquerEmbed, peutAjouterEmbed, supprimerEmbed } from '../state/embeds.js'
import EmbedCarte from './EmbedCarte.vue'

const annonce = ref('')
function dire(texte) {
  // Vide puis remplit : le lecteur d'écran relit même deux annonces identiques de suite.
  annonce.value = ''
  nextTick(() => (annonce.value = texte))
}
const focus = (id) => nextTick(() => document.getElementById(id)?.focus())

function ajouter() {
  if (!peutAjouterEmbed()) return
  dire(ajouterEmbed())
  focus(message.embeds[message.embeds.length - 1].cle + '-titre')
}
function dupliquer(i) {
  const t = dupliquerEmbed(i)
  if (!t) return
  dire(t)
  focus(message.embeds[i + 1].cle + '-resume')
}
function deplacer(i, delta) {
  const cle = message.embeds[i]?.cle
  const t = deplacerEmbed(i, delta)
  if (!t) return
  dire(t)
  focus(cle + (delta < 0 ? '-monter' : '-descendre'))
}
function supprimer(i) {
  dire(supprimerEmbed(i))
  const voisin = message.embeds[Math.min(i, message.embeds.length - 1)]
  focus(voisin ? voisin.cle + '-resume' : 'ajouter-embed')
}
</script>

<template>
  <section id="s4" class="sec" aria-labelledby="t-s4">
    <h2 id="t-s4">4. Embeds <span class="cnt">{{ message.embeds.length }} / {{ LIMITES.embeds }}</span></h2>
    <p class="hint">
      Un embed est une carte colorée sous le texte (titre, description, champs, images). Facultatif : jusqu’à {{ LIMITES.embeds }} par message.
    </p>
    <p v-if="!message.embeds.length" class="hint">Aucun embed pour l’instant.</p>
  </section>
  <EmbedCarte
    v-for="(e, i) in message.embeds"
    :key="e.cle"
    :embed="e"
    :index="i"
    :total="message.embeds.length"
    :peut-dupliquer="peutAjouterEmbed()"
    @dupliquer="dupliquer(i)"
    @monter="deplacer(i, -1)"
    @descendre="deplacer(i, 1)"
    @supprimer="supprimer(i)"
    @annonce="dire"
  />
  <div class="ajout-embed">
    <button
      id="ajouter-embed"
      type="button"
      class="btn full"
      :aria-disabled="peutAjouterEmbed() ? 'false' : 'true'"
      :aria-describedby="peutAjouterEmbed() ? undefined : 'limite-embeds'"
      @click="ajouter"
    >
      ＋ Ajouter un embed ({{ message.embeds.length }} / {{ LIMITES.embeds }})
    </button>
    <p v-if="!peutAjouterEmbed()" id="limite-embeds" class="hint">Limite atteinte : {{ LIMITES.embeds }} embeds au plus par message.</p>
  </div>
  <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
</template>
