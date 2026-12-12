<script setup>
// Rend des segments de texte légal avec les balises de Vue, sans aucun HTML brut : les valeurs de la base restent du texte.
import { legal } from '../state/legal.js'
import { adresseValide } from '../legal/inline.js'

defineProps({ segments: { type: Array, required: true } })
</script>

<template>
  <template v-for="(s, i) in segments" :key="i">
    <strong v-if="s.type === 'gras'"><TexteLegal :segments="s.enfants" /></strong>
    <em v-else-if="s.type === 'italique'"><TexteLegal :segments="s.enfants" /></em>
    <code v-else-if="s.type === 'code'">{{ s.texte }}</code>
    <template v-else-if="s.type === 'editeur'">{{ legal.editeur || 'l’éditeur du site' }}</template>
    <template v-else-if="s.type === 'contact'">
      <a v-if="adresseValide(legal.contact)" class="lien-contact" :href="'mailto:' + legal.contact">{{ legal.contact }}</a>
      <template v-else>l’adresse de contact de l’éditeur (non renseignée pour l’instant)</template>
    </template>
    <template v-else>{{ s.texte }}</template>
  </template>
</template>
