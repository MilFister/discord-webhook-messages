<script setup>
// Image de l'aperçu : seulement en https, sans référent, avec texte alternatif, et cachée si elle ne charge pas
// (comme l'avatar). Le navigateur appelle l'adresse : c'est dit dans la politique de confidentialité.
import { computed, ref, watch } from 'vue'
import { imageSure } from '../discord/apercu.js'

const props = defineProps({
  src: { type: String, default: '' },
  alt: { type: String, required: true },
  classe: { type: String, default: '' },
})
const ok = ref(true)
watch(() => props.src, () => (ok.value = true))
const adresse = computed(() => (ok.value ? imageSure(props.src) : ''))
</script>

<template>
  <img v-if="adresse" :src="adresse" :alt="alt" :class="classe" referrerpolicy="no-referrer" loading="lazy" @error="ok = false" />
</template>
