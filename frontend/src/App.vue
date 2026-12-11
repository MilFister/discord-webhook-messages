<script setup>
import { onMounted, ref } from 'vue'
import BarreHaute from './components/BarreHaute.vue'
import EditeurMessage from './components/EditeurMessage.vue'

const version = __APP_VERSION__
const API_ETAT = 'api/index.php?route=etat'

// Bandeau d'installation (hérité de la v0.1) : seulement si l'API dit « non installé ».
// Une erreur de l'API ne bloque jamais l'éditeur : on n'affiche rien.
const nonInstalle = ref(false)
onMounted(async () => {
  try {
    const rep = await fetch(API_ETAT, { headers: { Accept: 'application/json' } })
    const json = await rep.json()
    nonInstalle.value = !!(rep.ok && json && json.ok && json.data && json.data.installed === false)
  } catch (e) {
    nonInstalle.value = false
  }
})

function eviter(e, id) {
  e.preventDefault()
  const cible = document.getElementById(id)
  if (!cible) return
  cible.setAttribute('tabindex', '-1')
  cible.focus()
}
</script>

<template>
  <div class="app">
    <a class="skip cols" href="#editeur" @click="eviter($event, 'editeur')">Aller à l’éditeur</a>
    <a class="skip cols" href="#apercu" @click="eviter($event, 'apercu')">Aller à l’aperçu et à l’envoi</a>
    <BarreHaute />
    <main>
      <h1 class="vh">Éditeur de message</h1>
      <div v-if="nonInstalle" class="note in" role="note">
        <span aria-hidden="true">ℹ</span>
        <span>
          Le site n’est pas encore installé.
          <a class="link" href="install.php">Lancer l’installation</a>
        </span>
      </div>
      <EditeurMessage />
    </main>
    <footer class="foot">
      Service non affilié à Discord · Réservé aux 15 ans et plus<br />
      <span class="ver">Version {{ version }}</span>
    </footer>
  </div>
</template>
