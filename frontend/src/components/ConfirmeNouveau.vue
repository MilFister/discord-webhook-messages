<script setup>
// Confirmation « Repartir d'un message vide ? » : alertdialog modal, focus piégé, Échap = Annuler.
// Le parent rend le focus au bouton « Nouveau message » à la fermeture.
import { onMounted, ref } from 'vue'

defineProps({ fichiers: { type: Number, default: 0 } })
const emit = defineEmits(['annuler', 'confirmer'])
const boite = ref(null)
const boutonAnnuler = ref(null)

onMounted(() => boutonAnnuler.value?.focus())

function boutons() {
  return boite.value ? [...boite.value.querySelectorAll('button')] : []
}
function clavier(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    emit('annuler')
    return
  }
  if (e.key !== 'Tab') return
  const liste = boutons()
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
    <div
      ref="boite"
      class="cf"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="nouveau-titre"
      aria-describedby="nouveau-texte"
    >
      <h2 id="nouveau-titre">Repartir d’un message vide ?</h2>
      <p id="nouveau-texte">Le texte, les embeds et le brouillon seront effacés de cet appareil, et le lien du webhook devra être recollé.<template v-if="fichiers > 0"> {{ fichiers === 1 ? 'Le fichier joint sera retiré' : `Les ${fichiers} fichiers joints seront retirés` }}.</template></p>
      <div class="row">
        <button ref="boutonAnnuler" type="button" class="btn" @click="emit('annuler')">Annuler</button>
        <button type="button" class="btn dng" @click="emit('confirmer')">Oui, effacer le brouillon</button>
      </div>
    </div>
  </div>
</template>
