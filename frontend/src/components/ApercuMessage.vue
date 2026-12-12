<script setup>
// Un message tel qu'il s'affiche (composant .dc) : avatar, nom, texte, puis les embeds dans l'ordre.
// Le nom et l'avatar viennent de l'état ; à défaut : « Webhook » et une pastille avec l'initiale.
import { computed, ref, watch } from 'vue'
import TexteDiscord from './TexteDiscord.js'
import ApercuEmbed from './ApercuEmbed.vue'
import { adresseHttp } from '../discord/markdown.js'
import { embedAffichable } from '../discord/apercu.js'

const props = defineProps({
  texte: { type: String, default: '' },
  nom: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  embeds: { type: Array, default: () => [] },
  // 'light' | 'dark' : thème figé ; absent : suit le thème choisi pour l'aperçu.
  theme: { type: String, default: undefined },
  etiquette: { type: String, default: 'Aperçu du message' },
  // Moment présent (Date, ISO ou nombre) : fixé par les tests ; par défaut, l'heure réelle.
  maintenant: { type: [Date, String, Number], default: null },
})

const nomAffiche = computed(() => props.nom.trim() || 'Webhook')
const initiale = computed(() => [...nomAffiche.value][0].toUpperCase())
const avatarOk = ref(true)
watch(() => props.avatarUrl, () => (avatarOk.value = true))
const avatar = computed(() => (avatarOk.value && adresseHttp(props.avatarUrl.trim()) ? props.avatarUrl.trim() : ''))
const heure = computed(() => new Date(props.maintenant ?? Date.now()).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }))
const cartes = computed(() => (Array.isArray(props.embeds) ? props.embeds : []).filter(embedAffichable))
const aTexte = computed(() => props.texte.trim() !== '' || cartes.value.length === 0)
</script>

<template>
  <div class="dc" :data-d-theme="theme" role="group" :aria-label="etiquette">
    <div class="msg">
      <div class="av" aria-hidden="true">
        <img v-if="avatar" :src="avatar" alt="" referrerpolicy="no-referrer" @error="avatarOk = false" />
        <template v-else>{{ initiale }}</template>
      </div>
      <div class="mb">
        <div class="who">
          <b>{{ nomAffiche }}</b>
          <span class="bdg">APP</span>
          <span class="ts">Aujourd’hui à {{ heure }}</span>
        </div>
        <TexteDiscord v-if="aTexte" :source="texte" />
        <ApercuEmbed v-for="(em, i) in cartes" :key="em.id ?? i" :embed="em" :maintenant="maintenant" />
      </div>
    </div>
  </div>
</template>
