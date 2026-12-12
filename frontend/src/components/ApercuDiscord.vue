<script setup>
// Aperçu en direct du message : sélecteur de thème, rendu du message avec ses embeds, mention « indicative »,
// et le bloc « Comparer » (le même message en clair et en sombre, sans toucher au sélecteur).
import { computed, ref } from 'vue'
import ApercuMessage from './ApercuMessage.vue'
import { THEMES_APERCU, choisirThemeApercu, themeApercu } from '../state/apercu.js'

defineProps({
  texte: { type: String, default: '' },
  nom: { type: String, default: '' },
  avatarUrl: { type: String, default: '' },
  embeds: { type: Array, default: () => [] },
  fichiers: { type: Array, default: () => [] },
  maintenant: { type: [Date, String, Number], default: null },
  horodatage: { type: String, default: '' },
  modifie: { type: Boolean, default: false },
})

const themeDc = computed(() => (themeApercu.value === 'site' ? undefined : themeApercu.value))
// Les deux rendus de comparaison ne sont montés que lorsque le bloc est ouvert.
const comparaisonOuverte = ref(false)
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
    <ApercuMessage
      :texte="texte" :nom="nom" :avatar-url="avatarUrl" :embeds="embeds" :fichiers="fichiers" :maintenant="maintenant" :horodatage="horodatage" :modifie="modifie" :theme="themeDc"
    />
    <p class="hint">Aperçu indicatif : le rendu réel sur Discord peut légèrement varier.</p>
    <details class="apercu-comparer" @toggle="comparaisonOuverte = $event.target.open">
      <summary>Comparer : le même message en clair et en sombre</summary>
      <template v-if="comparaisonOuverte">
        <p class="hint">Les deux rendus, l’un sous l’autre, sans changer le thème choisi ci-dessus.</p>
        <p class="l">Discord clair</p>
        <ApercuMessage
          :texte="texte" :nom="nom" :avatar-url="avatarUrl" :embeds="embeds" :fichiers="fichiers" :maintenant="maintenant" :horodatage="horodatage" :modifie="modifie"
          theme="light" etiquette="Aperçu en Discord clair"
        />
        <p class="l">Discord sombre</p>
        <ApercuMessage
          :texte="texte" :nom="nom" :avatar-url="avatarUrl" :embeds="embeds" :fichiers="fichiers" :maintenant="maintenant" :horodatage="horodatage" :modifie="modifie"
          theme="dark" etiquette="Aperçu en Discord sombre"
        />
      </template>
    </details>
  </div>
</template>
