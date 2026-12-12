<script setup>
// Enregistrer le message de l'éditeur dans la bibliothèque du compte (architecture §17.10.5).
// - sans message ouvert : « Enregistrer dans ma bibliothèque » (le nom est demandé) ;
// - avec un message ouvert : bandeau « Message enregistré « … » », « Enregistrer » et « Enregistrer comme nouveau » ;
// - anonyme : lien discret vers la connexion (le brouillon reste sur l'appareil).
import { computed, nextTick, ref } from 'vue'
import { MESSAGE_SESSION_FINIE_MODIFS, bibliotheque, enregistrer, enregistrerSous, modifie } from '../state/bibliotheque.js'
import { compte, surOubliCompte } from '../state/compte.js'
import { MESSAGE_FICHIERS_NON_ENREGISTRES, nomPropose } from '../state/formatBibliotheque.js'
import { fichiers } from '../state/fichiers.js'
import { donneesBrouillon, message, surReinitialisation } from '../state/message.js'
import NoteErreur from './NoteErreur.vue'

const connecte = computed(() => compte.statut === 'connecte')
const anonyme = computed(() => compte.statut === 'anonyme')
const ouvert = computed(() => bibliotheque.ouvert)

const panneau = ref(false) // panneau « nom » ouvert
const nom = ref('')
const enCours = ref(false)
const erreur = ref('')
const reussite = ref('')
const champNom = ref(null)
const boutonOuvrir = ref(null)

// Déconnexion ou « Nouveau message » : rien de l'ancien message (réussite, erreur, nom) ne reste affiché.
function remettreAZero() {
  reussite.value = erreur.value = nom.value = ''
  panneau.value = false
}
surOubliCompte(remettreAZero)
surReinitialisation(remettreAZero)

function ouvrirPanneau() {
  erreur.value = reussite.value = ''
  nom.value = nomPropose(donneesBrouillon(message))
  panneau.value = true
  nextTick(() => champNom.value?.select?.() || champNom.value?.focus())
}
function fermerPanneau() {
  panneau.value = false
  nextTick(() => boutonOuvrir.value?.focus())
}

async function valider() {
  if (enCours.value) return
  const n = nom.value.trim()
  if (!n) {
    erreur.value = 'Donnez un nom de 1 à 80 caractères.'
    return
  }
  enCours.value = true
  erreur.value = reussite.value = ''
  const r = await enregistrerSous(n)
  enCours.value = false
  if (r.ok && r.obsolete) panneau.value = false // le message a changé pendant la requête : rien à annoncer ici
  else if (r.ok) {
    panneau.value = false
    reussite.value = `Message enregistré sous « ${r.nom} ».`
  } else erreur.value = r.message
}

async function sauver() {
  if (enCours.value) return
  enCours.value = true
  erreur.value = reussite.value = ''
  const r = await enregistrer()
  enCours.value = false
  if (r.ok) reussite.value = 'Modifications enregistrées.'
  else erreur.value = r.message
}
</script>

<template>
  <div v-if="connecte || anonyme || bibliotheque.noteSession" class="enreg-zone">
  <p v-if="bibliotheque.noteSession" class="note wa" role="alert">
    <span aria-hidden="true">⚠</span><span>{{ MESSAGE_SESSION_FINIE_MODIFS }}</span>
  </p>
  <div v-if="connecte" class="enreg">
    <div v-if="ouvert" class="note in ouvert" role="status">
      <span aria-hidden="true">📚</span>
      <span>
        Message enregistré « {{ ouvert.nom }} »
        <b v-if="modifie" class="chip tag">Modifications non enregistrées</b>
      </span>
    </div>
    <div class="row">
      <button v-if="ouvert" type="button" class="btn" :disabled="enCours" @click="sauver">💾 Enregistrer</button>
      <button ref="boutonOuvrir" type="button" class="btn" :disabled="enCours" @click="ouvrirPanneau">
        {{ ouvert ? 'Enregistrer comme nouveau' : '💾 Enregistrer dans ma bibliothèque' }}
      </button>
    </div>
    <form v-if="panneau" class="pnl" method="post" action="#/editeur" novalidate @submit.prevent="valider">
      <label class="l" for="enreg-nom">Nom du message</label>
      <input id="enreg-nom" ref="champNom" v-model="nom" type="text" maxlength="80" autocomplete="off" aria-describedby="enreg-aide" />
      <p id="enreg-aide" class="hint">Le message est enregistré dans votre compte, sans le lien du webhook.</p>
      <p v-if="fichiers.liste.length" class="note wa">
        <span aria-hidden="true">⚠</span><span>{{ MESSAGE_FICHIERS_NON_ENREGISTRES }}</span>
      </p>
      <div class="row">
        <button type="button" class="btn" @click="fermerPanneau">Annuler</button>
        <button type="submit" class="btn pri" :disabled="enCours">Enregistrer le message</button>
      </div>
    </form>
    <p v-else-if="fichiers.liste.length" class="note wa">
      <span aria-hidden="true">⚠</span><span>{{ MESSAGE_FICHIERS_NON_ENREGISTRES }}</span>
    </p>
    <NoteErreur :texte="erreur" />
    <p v-if="reussite" class="note ok" role="status"><span aria-hidden="true">✔</span><span>{{ reussite }}</span></p>
  </div>
  <p v-else-if="anonyme" class="hint enreg-anonyme">
    <a class="link" href="#/connexion">Se connecter pour enregistrer ce message</a>
  </p>
  </div>
</template>
