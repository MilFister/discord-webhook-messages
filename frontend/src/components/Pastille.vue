<script setup>
// Avatar rond : l'image si elle se charge, sinon une pastille avec l'initiale du nom.
import { computed, ref, watch } from 'vue'

const props = defineProps({
  url: { type: String, default: '' },
  nom: { type: String, default: '' },
  taille: { type: Number, default: 44 },
})
const ok = ref(true)
watch(() => props.url, () => (ok.value = true))
const initiale = computed(() => ([...(props.nom.trim() || 'Webhook')][0] || 'W').toUpperCase())
// Seule taille particulière : 48 px (classe .l), les autres tailles retombent sur la taille par défaut.
const grand = computed(() => props.taille === 48)
</script>

<template>
  <div class="av" aria-hidden="true" :class="{ l: grand }">
    <img v-if="url && ok" :src="url" alt="" referrerpolicy="no-referrer" @error="ok = false" />
    <template v-else>{{ initiale }}</template>
  </div>
</template>
