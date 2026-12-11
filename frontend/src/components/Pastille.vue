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
const gabarit = computed(() => (props.taille === 44 ? undefined : { width: props.taille + 'px', height: props.taille + 'px' }))
</script>

<template>
  <div class="av" aria-hidden="true" :style="gabarit">
    <img v-if="url && ok" :src="url" alt="" referrerpolicy="no-referrer" @error="ok = false" />
    <template v-else>{{ initiale }}</template>
  </div>
</template>
