<script setup>
// Un champ de saisie d'embed : étiquette, saisie, aide, compteur de limite et erreurs, reliés pour les lecteurs d'écran.
import { computed } from 'vue'
import { compter } from '../discord/limits.js'

const modele = defineModel({ type: String, default: '' })
const props = defineProps({
  id: { type: String, required: true },
  libelle: { type: String, required: true },
  type: { type: String, default: 'text' }, // 'text' | 'url' | 'textarea'
  max: { type: Number, default: 0 },
  erreurs: { type: Array, default: () => [] },
  aide: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  lignes: { type: Number, default: 3 },
})

const n = computed(() => compter(modele.value.trim()))
const trop = computed(() => props.max > 0 && n.value > props.max)
const texteCompteur = computed(() => `${trop.value ? '✖ ' : ''}${n.value.toLocaleString('fr-FR')} / ${props.max.toLocaleString('fr-FR')}`)
const lien = computed(() => props.type === 'url')
const decrit = computed(() =>
  [props.aide ? props.id + '-aide' : '', props.max ? props.id + '-cnt' : '', ...props.erreurs.map((_, i) => `${props.id}-err${i}`)]
    .filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <label class="l" :for="id">{{ libelle }}</label>
  <textarea
    v-if="type === 'textarea'"
    :id="id"
    v-model="modele"
    :rows="lignes"
    :aria-invalid="erreurs.length || trop ? 'true' : 'false'"
    :aria-describedby="decrit"
  ></textarea>
  <input
    v-else
    :id="id"
    v-model="modele"
    :type="lien ? 'url' : 'text'"
    :inputmode="lien ? 'url' : undefined"
    :autocapitalize="lien ? 'off' : undefined"
    :spellcheck="lien ? 'false' : undefined"
    autocomplete="off"
    :placeholder="placeholder || undefined"
    :aria-invalid="erreurs.length || trop ? 'true' : 'false'"
    :aria-describedby="decrit"
  />
  <p v-if="aide" :id="id + '-aide'" class="hint">{{ aide }}</p>
  <p v-if="max" :id="id + '-cnt'" class="cnt" :class="{ over: trop }">{{ texteCompteur }}</p>
  <p v-for="(e, i) in erreurs" :id="`${id}-err${i}`" :key="e" class="note er"><span aria-hidden="true">✖</span><span>{{ e }}</span></p>
</template>
