<script setup>
// Barre du haut : logotype + sélecteur de thème, qui s'appuie sur window.dwmTheme (public/theme-init.js).
// theme-init.js applique le thème avant le CSS et suit le système en direct en mode Automatique.
// Écran secondaire (.top.sub) : « ‹ Retour » + titre h1 (propriété « sousTitre »).
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { choisirTheme, compte } from '../state/compte.js'
import { BIBLIOTHEQUE_PRETE } from '../state/route.js'

defineProps({
  sousTitre: { type: String, default: '' },
  retour: { type: String, default: '#/editeur' },
})

const themes = [
  { id: 'auto', symbole: '◐', nom: 'Automatique' },
  { id: 'light', symbole: '☀', nom: 'Clair' },
  { id: 'dark', symbole: '☾', nom: 'Sombre' },
]
const choix = ref(window.dwmTheme ? window.dwmTheme.get() : 'auto')

// Connecté : le choix part aussi dans le compte (choisirTheme). Sans compte : comportement d'origine.
function choisir(id) {
  choix.value = id
  choisirTheme(id)
}

// Le thème du compte, appliqué à la connexion ou au chargement de « moi », met le sélecteur à jour.
const relire = () => (choix.value = window.dwmTheme ? window.dwmTheme.get() : 'auto')
onMounted(() => window.addEventListener('dwm-theme', relire))
onBeforeUnmount(() => window.removeEventListener('dwm-theme', relire))

// Entrée de compte : masquée tant que l'état est inconnu et quand les comptes sont indisponibles.
const entree = computed(() => compte.statut === 'anonyme' || compte.statut === 'connecte')
const initiale = computed(() => (compte.utilisateur ? compte.utilisateur.username.slice(0, 1).toUpperCase() : ''))
const lienCompte = BIBLIOTHEQUE_PRETE ? '#/bibliotheque' : '#/compte'
// Le nom accessible annonce la vraie destination de la pastille.
const nomCompte = BIBLIOTHEQUE_PRETE ? 'Ma bibliothèque' : 'Mon compte'
</script>

<template>
  <header class="top" :class="{ sub: sousTitre }">
    <a v-if="sousTitre" class="btn ghost back" :href="retour">‹ Retour</a>
    <h1 v-if="sousTitre">{{ sousTitre }}</h1>
    <div v-else class="brand">
      <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
        <rect class="logo-bg" width="34" height="34" rx="11" />
        <path class="logo-fg" d="M8 17 27 8l-5 19-5.5-6.7z" />
        <path class="logo-ln" d="M16.5 20.3 27 8" />
      </svg>
      <span>Discord Webhook <i>Messages</i></span>
    </div>
    <template v-if="!sousTitre && entree">
      <a v-if="compte.statut === 'anonyme'" class="btn compte-lien" href="#/connexion">Se connecter</a>
      <a v-else class="av2 compte-pastille" :href="lienCompte">
        <span aria-hidden="true">{{ initiale }}</span>
        <span class="vh">{{ nomCompte }} ({{ compte.utilisateur.username }})</span>
      </a>
    </template>
    <fieldset class="theme">
      <legend class="vh">Thème du site</legend>
      <label v-for="t in themes" :key="t.id">
        <input type="radio" name="theme" :value="t.id" :checked="choix === t.id" @change="choisir(t.id)" />
        <span aria-hidden="true">{{ t.symbole }}</span>
        <span class="vh">{{ t.nom }}</span>
      </label>
    </fieldset>
  </header>
</template>
