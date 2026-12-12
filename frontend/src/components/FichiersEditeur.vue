<script setup>
// Section « 6. Fichiers » : photos et fichiers de l'appareil, gardés en mémoire seulement.
// Sélecteur natif (input type=file multiple), aucun glisser-déposer. Les noms sont affichés comme du texte.
import { computed, nextTick, ref } from 'vue'
import { LIMITES } from '../discord/limits.js'
import { formaterMo, formaterTaille, totalOctets } from '../discord/fichiers.js'
import { ajouterFichiers, fichiers, retirerFichier } from '../state/fichiers.js'

const champ = ref(null)
const annonce = ref('')
const fmt = (n) => n.toLocaleString('fr-FR')
const nb = computed(() => fichiers.liste.length)
const total = computed(() => formaterMo(totalOctets(fichiers.liste)))
const limite = formaterMo(LIMITES.fichiersOctets)

function annoncer(texte) {
  annonce.value = ''
  nextTick(() => (annonce.value = texte))
}

function choisir(e) {
  const n = ajouterFichiers(e.target.files)
  e.target.value = '' // permet de rechoisir le même fichier après l'avoir retiré
  if (n > 0) annoncer(n === 1 ? '1 fichier ajouté.' : `${n} fichiers ajoutés.`)
}

function retirer(f, i) {
  retirerFichier(f.id)
  annoncer(`Fichier ${f.nom} retiré.`)
  const suivant = fichiers.liste[Math.min(i, fichiers.liste.length - 1)]
  nextTick(() => (suivant ? document.getElementById('fic-' + suivant.id + '-retirer') : champ.value)?.focus())
}
const icone = (f) => (f.url ? '📷' : '📎')
</script>

<template>
  <section id="s6" class="sec" aria-labelledby="t-s6">
    <h2 id="t-s6">6. Fichiers <span class="cnt">{{ nb }} / {{ LIMITES.fichiers }} · {{ total }} / {{ limite }}</span></h2>
    <ul v-if="nb" class="liste-fichiers" aria-label="Fichiers joints">
      <li v-for="(f, i) in fichiers.liste" :key="f.id" class="file">
        <span aria-hidden="true">{{ icone(f) }}</span>
        <span class="fic-nom">{{ f.nom }} · {{ formaterTaille(f.taille) }}</span>
        <button :id="'fic-' + f.id + '-retirer'" type="button" class="btn ghost" :aria-label="'Retirer le fichier ' + f.nom" @click="retirer(f, i)">✕</button>
      </li>
    </ul>
    <label class="btn full fpick">
      <input ref="champ" type="file" multiple aria-label="Choisir des photos ou des fichiers sur cet appareil" @change="choisir" />
      ＋ Ajouter une photo ou un fichier
    </label>
    <p v-for="(a, i) in fichiers.alertes" :key="i + a.texte" class="note wa" role="alert">
      <span aria-hidden="true">⚠</span>
      <span><b>{{ a.titre }}</b> {{ a.texte }}</span>
    </p>
    <p class="note in">
      <span aria-hidden="true">ℹ</span>
      <span>Les fichiers partent <b>directement vers Discord</b>. Ils ne sont jamais stockés chez nous et ne sont pas enregistrés avec le message.</span>
    </p>
    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
  </section>
</template>
