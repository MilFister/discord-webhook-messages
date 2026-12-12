<script setup>
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import BarreHaute from './components/BarreHaute.vue'
import EditeurMessage from './components/EditeurMessage.vue'
import EnvoiMessage from './components/EnvoiMessage.vue'
import { chargerSession, compte } from './state/compte.js'
import { ECRANS_CONNECTES, ECRANS_LEGAUX, HASHS, apres, remplacer, route } from './state/route.js'
import { demarrerBibliotheque } from './state/bibliotheque.js'
import { edition } from './state/modificationSuivi.js'
import { demarrerVerification, raison } from './state/webhook.js'

const EcranConnexion = defineAsyncComponent(() => import('./components/EcranConnexion.vue'))
const EcranInscription = defineAsyncComponent(() => import('./components/EcranInscription.vue'))
const EcranCompte = defineAsyncComponent(() => import('./components/EcranCompte.vue'))
const EcranBibliotheque = defineAsyncComponent(() => import('./components/EcranBibliotheque.vue'))
const EcranLegal = defineAsyncComponent(() => import('./components/EcranLegal.vue'))
const EcranModificationSuivi = defineAsyncComponent(() => import('./components/EcranModificationSuivi.vue'))

const version = __APP_VERSION__
const API_ETAT = 'api/index.php?route=etat'

// Bandeau d'installation (hérité de la v0.1) : seulement si l'API dit « non installé ».
// Une erreur de l'API ne bloque jamais l'éditeur : on n'affiche rien.
const nonInstalle = ref(false)

// Écran affiché : celui de la route. On n'arrive sur #/envoi qu'avec un message prêt (sinon retour à l'éditeur) ;
// une fois sur l'écran d'envoi, un changement de `raison` (option cochée, champ vidé) ne renvoie plus à l'éditeur.
// Les écrans de compte (connexion, inscription, « Mon compte » et ses panneaux) s'ouvrent à la place de l'éditeur,
// qui reste monté (v-show) : le message en cours n'est jamais perdu.
const TITRES = {
  connexion: 'Se connecter',
  inscription: 'Créer un compte',
  compte: 'Mon compte',
  'compte-mot-de-passe': 'Changer mon mot de passe',
  'compte-export': 'Exporter mes données',
  'compte-suppression': 'Supprimer mon compte',
  bibliotheque: 'Ma bibliothèque',
  'bibliotheque-webhooks': 'Ma bibliothèque',
  'bibliotheque-suivis': 'Messages suivis',
  'suivi-modification': '', // « Modifier « nom » » : le nom du suivi ouvert
}
const estLegal = computed(() => ECRANS_LEGAUX.includes(route.value))
const estSuivi = computed(() => route.value === 'suivi-modification')
const estCompte = computed(() => route.value in TITRES && !estSuivi.value)
const ecran = computed(() => (route.value === 'envoi' ? 'envoi' : estLegal.value ? 'legal' : estSuivi.value ? 'suivi' : estCompte.value ? 'compte' : 'editeur'))
const retour = computed(() => (estLegal.value ? '#/editeur' : estSuivi.value ? '#/bibliotheque/suivis' : route.value.startsWith('compte-') ? '#/compte' : '#/editeur'))
const titreEcran = computed(() => (estLegal.value ? 'Pages légales' : estSuivi.value ? `Modifier « ${edition.nom} »` : ecran.value === 'envoi' ? 'Envoyer le message' : TITRES[route.value] || ''))
const estBibliotheque = computed(() => route.value.startsWith('bibliotheque'))
// Un écran réservé aux comptes n'est montré qu'une fois la session connue et ouverte.
const attente = computed(() => ECRANS_CONNECTES.includes(route.value) && compte.statut === 'inconnu')
const indisponible = computed(() => (estCompte.value || estSuivi.value) && compte.statut === 'indisponible')
const accesConnecte = computed(() => ECRANS_CONNECTES.includes(route.value) && (compte.statut === 'connecte' || compte.supprime))

// Redirections : écran connecté sans session → connexion (on retient où l'on allait) ; connexion et inscription
// quand on est déjà connecté → mon compte.
watch(
  [route, () => compte.statut],
  () => {
    if (compte.supprime) {
      // Écran de fin après suppression : on y reste tant qu'on est sur un écran de compte.
      if (!ECRANS_CONNECTES.includes(route.value)) compte.supprime = false
      return
    }
    if (ECRANS_CONNECTES.includes(route.value) && compte.statut === 'anonyme') {
      apres.value = route.value
      remplacer('connexion')
    } else if ((route.value === 'connexion' || route.value === 'inscription') && compte.statut === 'connecte') {
      remplacer('compte')
    }
  },
  { immediate: true },
)
watch(
  route,
  () => {
    if (route.value === 'envoi' && raison.value) remplacer('editeur')
  },
  { immediate: true },
)
// On n'arrive sur #/suivi/modification qu'avec un message suivi ouvert (en mémoire) : après un rechargement de la page ou
// avec un lien direct, on retombe sur la liste. L'adresse ne contient jamais ni lien ni identifiant.
watch(
  [route, () => compte.statut],
  () => {
    if (route.value === 'suivi-modification' && compte.statut === 'connecte' && edition.suiviId === null) remplacer('bibliotheque-suivis')
  },
  { immediate: true },
)
watch(route, (r) => {
  if (r in TITRES) {
    window.scrollTo?.(0, 0)
    nextTick(() => donnerFocus(document.querySelector('header h1')))
  }
})
watch(ecran, (e, avant) => {
  if (e === 'envoi') {
    window.scrollTo?.(0, 0)
    nextTick(() => donnerFocus(document.querySelector('header h1')))
  } else if (avant === 'envoi' || avant === 'compte' || avant === 'legal') {
    // Retour à l'éditeur : le focus ne doit pas retomber sur <body>.
    window.scrollTo?.(0, 0)
    nextTick(() => donnerFocus(document.querySelector('main h1.vh')))
  }
})

function donnerFocus(el) {
  if (!el) return
  el.setAttribute('tabindex', '-1')
  el.focus()
}

let arreterVerification = null
let arreterBibliotheque = null
onMounted(async () => {
  arreterVerification = demarrerVerification()
  arreterBibliotheque = demarrerBibliotheque()
  // Session de compte : ne bloque rien, l'éditeur marche pendant ce temps.
  chargerSession()
  try {
    const rep = await fetch(API_ETAT, { headers: { Accept: 'application/json' } })
    const json = await rep.json()
    nonInstalle.value = !!(rep.ok && json && json.ok && json.data && json.data.installed === false)
  } catch (e) {
    nonInstalle.value = false
  }
})

onBeforeUnmount(() => {
  if (arreterVerification) arreterVerification()
  if (arreterBibliotheque) arreterBibliotheque()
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
  <div class="app" :data-ecran="ecran">
    <template v-if="ecran === 'editeur'">
      <a class="skip cols" href="#editeur" @click="eviter($event, 'editeur')">Aller à l’éditeur</a>
      <a class="skip cols" href="#apercu" @click="eviter($event, 'apercu')">Aller à l’aperçu et à l’envoi</a>
    </template>
    <BarreHaute :sous-titre="titreEcran" :retour="retour" />
    <main v-show="ecran === 'editeur'">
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
    <main v-if="ecran === 'envoi'">
      <EnvoiMessage />
    </main>
    <main v-if="ecran === 'legal'" class="page">
      <EcranLegal />
    </main>
    <main v-if="ecran === 'suivi'" class="page-suivi">
      <p v-if="attente" class="hint chargement" role="status">Chargement du compte…</p>
      <div v-else-if="indisponible" class="note in" role="status">
        <span aria-hidden="true">ℹ</span>
        <span>
          Les comptes sont momentanément indisponibles. Vos changements restent dans cet écran tant que la page est ouverte.
          <a class="link" href="#/editeur">Retour à l’éditeur</a>
        </span>
      </div>
      <EcranModificationSuivi v-else-if="accesConnecte && edition.suiviId !== null" />
    </main>
    <main v-if="ecran === 'compte'" class="page" :class="{ large: route === 'bibliotheque-suivis' }">
      <p v-if="attente" class="hint chargement" role="status">Chargement du compte…</p>
      <div v-else-if="indisponible" class="note in" role="status">
        <span aria-hidden="true">ℹ</span>
        <span>
          Les comptes sont momentanément indisponibles. L’éditeur et l’envoi par lien collé marchent toujours.
          <a class="link" href="#/editeur">Retour à l’éditeur</a>
        </span>
      </div>
      <EcranConnexion v-else-if="route === 'connexion'" />
      <EcranInscription v-else-if="route === 'inscription'" />
      <EcranBibliotheque v-else-if="accesConnecte && estBibliotheque" />
      <EcranCompte v-else-if="accesConnecte" />
    </main>
    <footer class="foot">
      <nav class="foot-liens" aria-label="Informations légales">
        <a :href="HASHS['legal-mentions']">Mentions légales</a>
        <a :href="HASHS['legal-confidentialite']">Confidentialité</a>
        <a :href="HASHS['legal-cgu']">CGU</a>
        <a :href="HASHS['legal-contact']">Contact</a>
      </nav>
      Service non affilié à Discord · Réservé aux 15 ans et plus<br />
      <span class="ver">Version {{ version }}</span>
    </footer>
  </div>
</template>
