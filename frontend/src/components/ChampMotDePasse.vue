<script setup>
// Champ de mot de passe avec bouton « Afficher / Masquer » (maquette compte-mobile.html).
// Le mot de passe n'est jamais écrit ailleurs que dans la valeur du champ (v-model) : ni stockage, ni adresse.
import { ref } from 'vue'

const modele = defineModel({ type: String, default: '' })
defineProps({
  id: { type: String, required: true },
  etiquette: { type: String, required: true },
  autocomplete: { type: String, default: 'current-password' },
  decritPar: { type: String, default: '' },
  invalide: { type: Boolean, default: false },
  afficheur: { type: Boolean, default: true },
})

const visible = ref(false)
</script>

<template>
  <label class="l" :for="id">{{ etiquette }}</label>
  <div class="pw">
    <input
      :id="id"
      v-model="modele"
      :type="visible ? 'text' : 'password'"
      :autocomplete="autocomplete"
      :aria-describedby="decritPar || undefined"
      :aria-invalid="invalide ? 'true' : undefined"
      :class="{ bad: invalide }"
      autocapitalize="off"
      spellcheck="false"
      required
    />
    <button v-if="afficheur" type="button" class="btn" :aria-pressed="visible ? 'true' : 'false'" @click="visible = !visible">
      {{ visible ? 'Masquer' : 'Afficher' }}<span class="vh"> le mot de passe « {{ etiquette }} »</span>
    </button>
  </div>
</template>
