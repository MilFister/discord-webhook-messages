<script setup>
// Confirmation de suppression, dans la carte (non modale) : nomme l'objet, propose « Annuler » en premier.
// Échap = Annuler. Le parent rend le focus au bouton « Supprimer » à l'annulation.
import { onMounted, ref } from 'vue'

defineProps({ objet: { type: String, required: true } })
const emit = defineEmits(['annuler', 'confirmer'])
const annuler = ref(null)
onMounted(() => annuler.value?.focus())
</script>

<template>
  <div class="cf conf-sup" role="alertdialog" :aria-label="'Supprimer ' + objet" @keydown.esc.stop.prevent="emit('annuler')">
    <p><b>Supprimer {{ objet }} ?</b> Cette action ne peut pas être annulée.</p>
    <div class="row">
      <button ref="annuler" type="button" class="btn" @click="emit('annuler')">Annuler</button>
      <button type="button" class="btn dng" @click="emit('confirmer')">Oui, supprimer</button>
    </div>
  </div>
</template>
