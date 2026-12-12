<script setup>
// Compteurs de limites Discord. Reçoit une liste { id, libelle, valeur, max, texte? } : les lots suivants
// n'ont qu'à y ajouter Embeds et Fichiers. variante « bar » : lignes compactes de la barre mobile (.lim) ;
// variante « box » : jauges en grille (.cnts) de la colonne d'aperçu et de l'écran d'envoi.
import { computed } from 'vue'

const props = defineProps({
  limites: { type: Array, required: true },
  variante: { type: String, default: 'box' },
})

const fmt = (n) => n.toLocaleString('fr-FR')
const lignes = computed(() =>
  props.limites
    .filter((l) => !(props.variante === 'bar' && l.cacherSiVide && !l.valeur))
    .map((l) => {
    const trop = l.valeur > l.max
    return {
      id: l.id,
      libelle: l.libelle,
      trop,
      pct: Math.min(100, Math.round((l.valeur / l.max) * 100)),
      texte: `${trop ? '✖ ' : ''}${l.texte ?? `${fmt(l.valeur)} / ${fmt(l.max)}`}`,
    }
  }),
)

// Groupe nommé comme la maquette : « Limites de Discord », complété si une limite est dépassée.
const nomGroupe = computed(
  () => 'Limites de Discord' + (lignes.value.some((l) => l.trop) ? ', limite dépassée' : ''),
)
</script>

<template>
  <div :class="variante === 'bar' ? 'lims' : 'cnts'" role="group" :aria-label="nomGroupe">
    <div v-for="l in lignes" :key="l.id" class="lim" :class="{ over: l.trop }">
      <div class="r"><span>{{ l.libelle }}</span><span class="cnt">{{ l.texte }}</span></div>
      <div v-if="variante !== 'bar'" class="t"><i :style="{ '--p': l.pct }"></i></div>
    </div>
  </div>
</template>
