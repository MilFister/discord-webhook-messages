<script setup>
// Confirmation modale générique (alertdialog) : focus piégé, Échap = Annuler, « Annuler » proposé avant le bouton dangereux.
// Même mécanique et même style que ConfirmeNouveau.vue. Le parent rend le focus à la fermeture.
import { onMounted, ref } from 'vue'

defineProps({
  titre: { type: String, required: true },
  texte: { type: String, default: '' },
  confirmer: { type: String, default: 'Oui, continuer' },
})
const emit = defineEmits(['annuler', 'confirmer'])
const boite = ref(null)
const boutonAnnuler = ref(null)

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
    <div ref="boite" class="cf" role="alertdialog" aria-modal="true" aria-labelledby="dlg-titre" aria-describedby="dlg-texte">
      <h2 id="dlg-titre">{{ titre }}</h2>
      <p id="dlg-texte">{{ texte }}</p>
      <div class="row">
        <button ref="boutonAnnuler" type="button" class="btn" @click="emit('annuler')">Annuler</button>
        <button type="button" class="btn dng" @click="emit('confirmer')">{{ confirmer }}</button>
      </div>
    </div>
  </div>
</template>
