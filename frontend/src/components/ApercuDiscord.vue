<script setup>
// Aperçu en direct du message (composant .dc). Le nom et l'avatar viennent de l'état (la tâche suivante
// y branchera ceux du webhook) ; à défaut : « Webhook » et une pastille avec l'initiale.
import { computed, ref, watch } from 'vue'
import TexteDiscord from './TexteDiscord.js'
import ApercuEmbed from './ApercuEmbed.vue'
import { embedsAEnvoyer } from '../discord/embeds.js'
import { adresseHttp } from '../discord/markdown.js'
import { THEMES_APERCU, choisirThemeApercu, themeApercu } from '../state/apercu.js'

const props = defineProps({
  texte: { type: String, default: '' },
  nom: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  embeds: { type: Array, default: () => [] },
})

// Les embeds vides ne partent pas : ils n'apparaissent pas non plus dans l'aperçu.
const visibles = computed(() => embedsAEnvoyer(props.embeds))

const nomAffiche = computed(() => props.nom.trim() || 'Webhook')
const initiale = computed(() => [...nomAffiche.value][0].toUpperCase())
const avatarOk = ref(true)
watch(() => props.avatarUrl, () => (avatarOk.value = true))
const avatar = computed(() => (avatarOk.value && adresseHttp(props.avatarUrl.trim()) ? props.avatarUrl.trim() : ''))
const heure = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const themeDc = computed(() => (themeApercu.value === 'site' ? undefined : themeApercu.value))
</script>

<template>
  <div class="apercu-theme">
    <fieldset class="apercu-choix">
      <legend class="l">Thème de l’aperçu</legend>
      <div class="seg">
        <label v-for="t in THEMES_APERCU" :key="t.id">
          <input
            type="radio"
            name="theme-apercu"
            :value="t.id"
            :checked="themeApercu === t.id"
            @change="choisirThemeApercu(t.id)"
          />
          {{ t.libelle }}
        </label>
      </div>
    </fieldset>
    <div class="dc" :data-d-theme="themeDc" role="group" aria-label="Aperçu du message">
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
          <TexteDiscord v-if="texte.trim() || !visibles.length" :source="texte" />
          <ApercuEmbed v-for="e in visibles" :key="e.cle" :embed="e" />
        </div>
      </div>
    </div>
    <p class="hint">Aperçu indicatif : le rendu réel sur Discord peut légèrement varier.</p>
  </div>
</template>
