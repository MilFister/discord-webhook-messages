<script setup>
// Onglet « Suivis » de la bibliothèque (maquettes suivis-mobile.html et suivis-ordinateur.html) : compteur « n / 100 »,
// encadré « Sur un message suivi, on peut seulement modifier », liste des suivis, puis déclaration d'un nouveau.
// Sous 768 px la déclaration suit la liste ; dès 768 px, elles sont côte à côte.
import { computed, nextTick, ref } from 'vue'
import { suivis } from '../state/suivis.js'
import CarteSuivi from './CarteSuivi.vue'
import DeclarationSuivi from './DeclarationSuivi.vue'
import NoteErreur from './NoteErreur.vue'

const annonce = ref('')
const titre = ref(null)
const q = computed(() => suivis.quota)
const plein = computed(() => !!q.value && q.value.used >= q.value.max)
const pourcent = computed(() => (q.value && q.value.max ? Math.min(100, Math.round((q.value.used / q.value.max) * 100)) : 0))
const barre = (el) => el?.style.setProperty('--p', String(pourcent.value))

// `versTitre` : après un retrait la carte a disparu, le focus va sur le titre de la liste ; sinon il reste où il est.
function surAnnonce(texte, versTitre = true) {
  annonce.value = ''
  nextTick(() => {
    annonce.value = texte
    if (!versTitre) return
    titre.value?.setAttribute('tabindex', '-1')
    titre.value?.focus()
  })
}
// Lien d'évitement de la version ordinateur : par focus, sans changer le hash de routage.
function versDeclaration(e) {
  e.preventDefault()
  const c = document.getElementById('declaration-suivi')
  c?.scrollIntoView?.()
  document.getElementById('declaration-suivi-titre')?.focus()
}
</script>

<template>
  <div class="suivis-grille">
    <a class="skip cols" href="#declaration-suivi" @click="versDeclaration">Aller à la déclaration</a>
    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
    <div id="liste-suivis" class="suivis-col" role="region" aria-label="Messages suivis">
      <section class="sec lim" :class="{ over: plein }" aria-labelledby="suivis-titre">
        <h2 id="suivis-titre" ref="titre">Messages suivis
          <span v-if="q" class="cnt" :class="{ over: plein }" :aria-label="`${q.used} messages suivis sur ${q.max} possibles`">{{ plein ? '✖ ' : '' }}{{ q.used }} / {{ q.max }}</span>
        </h2>
        <div v-if="q" class="t" aria-hidden="true"><i :ref="barre"></i></div>
        <p>Tenez à jour un message <b>déjà publié</b> sur Discord (règlement, annonce épinglée, horaires) en le <b>modifiant sur place</b>.</p>
        <div class="note in">
          <span aria-hidden="true">🔒</span>
          <span><b>Sur un message suivi, on peut seulement modifier.</b> Il se met à jour à sa place sur Discord. Un message suivi ne se renvoie pas et ne se supprime pas depuis ce site : il n’y a volontairement aucun bouton pour cela.</span>
        </div>
      </section>
      <NoteErreur :texte="suivis.erreur" />
      <p v-if="suivis.charge && !suivis.liste.length" class="item vide">
        Aucun message suivi pour le moment. Déclarez-en un : le site le relira depuis Discord à chaque ouverture.
      </p>
      <CarteSuivi v-for="s in suivis.liste" :key="s.id" :suivi="s" @annonce="surAnnonce" />
    </div>
    <div class="suivis-col">
      <DeclarationSuivi />
    </div>
  </div>
</template>
