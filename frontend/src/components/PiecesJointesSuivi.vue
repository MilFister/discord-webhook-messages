<script setup>
// Pièces jointes déjà publiées, en lecture seule (maquette modification-mobile.html) : conservées telles quelles.
// Le nom d'un fichier vient de Discord : il n'est rendu que par interpolation (texte), jamais comme HTML.
import { formaterTaille } from '../discord/fichiers.js'

defineProps({
  pieces: { type: Array, default: () => [] },
  // Mode de repli : la lecture sur Discord a échoué, on ne sait pas ce que le message contient.
  inconnues: { type: Boolean, default: false },
})
</script>

<template>
  <section class="sec" aria-labelledby="suivi-pj-titre">
    <h2 id="suivi-pj-titre">Pièces jointes <span aria-hidden="true">🔒</span></h2>
    <p v-if="inconnues" class="hint">Pièces jointes inconnues : elles restent en place sur Discord.</p>
    <p v-else-if="!pieces.length" class="hint">Ce message n’a pas de pièce jointe.</p>
    <ul v-else class="pj-liste">
      <li v-for="p in pieces" :key="p.id" class="file">
        <span aria-hidden="true">📄</span>
        <span><b>{{ p.nom }}</b><br /><span class="hint">{{ formaterTaille(p.taille) }}</span></span>
        <span class="chip">conservée</span>
      </li>
    </ul>
    <p class="hint"><b>Les pièces jointes déjà publiées sont conservées telles quelles.</b> Pour l’instant, on ne peut ni en ajouter ni en retirer ici.</p>
  </section>
</template>
