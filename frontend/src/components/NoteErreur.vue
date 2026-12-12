<script setup>
// Message d'erreur annoncé aux lecteurs d'écran (role=alert), au format .note.er des maquettes.
defineProps({ titre: { type: String, default: '' }, texte: { type: String, default: '' } })
</script>

<template>
  <div v-if="titre || texte" class="note er" role="alert">
    <span aria-hidden="true">✖</span>
    <span><b v-if="titre">{{ titre }}</b> {{ texte }}</span>
  </div>
</template>
