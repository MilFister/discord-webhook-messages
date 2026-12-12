<script setup>
// « Modifier le message « Règlement » ? » : confirmation obligatoire avant le PATCH (architecture §18.8.4).
// Même mécanique que DialogueConfirmation.vue (focus piégé, Échap = Annuler), avec le détail de « Ce qui change ».
// Tous les textes (nom du suivi, titres d'embeds relus sur Discord) sont rendus par interpolation, jamais en HTML.
import { computed, onMounted, ref } from 'vue'
import { finIdentifiant } from '../discord/lienMessage.js'

const props = defineProps({
  nom: { type: String, required: true },
  webhookNom: { type: String, default: '' },
  messageId: { type: String, default: '' },
  changements: { type: Array, default: () => [] },
  nbPieces: { type: Number, default: 0 },
  // Contenu de départ non relu sur Discord (repli) : le message sera remplacé sans comparaison.
  repli: { type: Boolean, default: false },
})
const emit = defineEmits(['annuler', 'confirmer'])
const boite = ref(null)
const boutonAnnuler = ref(null)

const inchanges = computed(() =>
  props.nbPieces === 0 ? 'Le nom et l’avatar ne changent pas.' : props.nbPieces === 1 ? 'Le nom, l’avatar et la pièce jointe ne changent pas.' : `Le nom, l’avatar et les ${props.nbPieces} pièces jointes ne changent pas.`,
)

onMounted(() => boutonAnnuler.value?.focus())

function clavier(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    emit('annuler')
    return
  }
  if (e.key !== 'Tab' || !boite.value) return
  const liste = [...boite.value.querySelectorAll('button')]
  if (!liste.length) return
  const premier = liste[0]
  const dernier = liste[liste.length - 1]
  const actif = document.activeElement
  if (e.shiftKey && (actif === premier || !boite.value.contains(actif))) {
    e.preventDefault()
    dernier.focus()
  } else if (!e.shiftKey && (actif === dernier || !boite.value.contains(actif))) {
    e.preventDefault()
    premier.focus()
  }
}
</script>

<template>
  <div class="dlg" @keydown="clavier">
    <div ref="boite" class="cf neutral" role="alertdialog" aria-modal="true" aria-labelledby="conf-suivi-t" aria-describedby="conf-suivi-d">
      <h2 id="conf-suivi-t">Modifier le message « {{ nom }} » ?</h2>
      <p id="conf-suivi-d">
        Vous allez <b>remplacer</b> le contenu du message suivi « {{ nom }} » sur Discord<template v-if="webhookNom || messageId"> (<template v-if="webhookNom">webhook « {{ webhookNom }} »<template v-if="messageId">, </template></template><template v-if="messageId">message <span class="lnk">{{ finIdentifiant(messageId) }}</span></template>)</template>. L’ancien texte et les anciens embeds seront écrasés.
      </p>
      <div class="diff">
        <p>Ce qui change</p>
        <p v-if="!changements.length" class="hint">Aucune différence avec le contenu de départ : le message sera réécrit tel quel.</p>
        <ul v-else class="diff-liste">
          <li v-for="(c, i) in changements" :key="i">
            <template v-if="c.avant !== undefined">
              <span>{{ c.libelle }}</span>
              <dl><dt>Avant</dt><dd>{{ c.avant }}</dd><dt>Après</dt><dd>{{ c.apres }}</dd></dl>
            </template>
            <template v-else>{{ c.texte }}</template>
          </li>
        </ul>
      </div>
      <p v-if="repli"><b>Le contenu actuel n’a pas pu être relu : il sera remplacé sans comparaison.</b></p>
      <p>{{ inchanges }} Aucun nouveau message n’est publié.</p>
      <div class="row">
        <button ref="boutonAnnuler" type="button" class="btn" @click="emit('annuler')">Annuler</button>
        <button type="button" class="btn yes" @click="emit('confirmer')">Oui, modifier</button>
      </div>
    </div>
  </div>
</template>
