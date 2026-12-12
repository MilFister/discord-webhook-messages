<script setup>
// « Mon compte » et ses panneaux : mot de passe, export, suppression (maquette compte-mobile.html).
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  THEMES,
  changerMotDePasse,
  choisirTheme,
  compte,
  deconnecter,
  exporter,
  supprimerCompte,
} from '../state/compte.js'
import { annonceSeuil } from '../state/annonceSeuil.js'
import { BIBLIOTHEQUE_PRETE, aller, apres, route } from '../state/route.js'
import { bibliotheque, modifie } from '../state/bibliotheque.js'
import DialogueConfirmation from './DialogueConfirmation.vue'
import ChampMotDePasse from './ChampMotDePasse.vue'
import NoteErreur from './NoteErreur.vue'

const NOMS_THEMES = { auto: 'Automatique', light: 'Clair', dark: 'Sombre' }
const MIN = 10

const nom = computed(() => (compte.utilisateur ? compte.utilisateur.username : ''))
const initiale = computed(() => nom.value.slice(0, 1).toUpperCase())
const creeLe = computed(() => {
  const d = compte.utilisateur && new Date(compte.utilisateur.created_at)
  return d && !Number.isNaN(d.getTime())
    ? d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
    : ''
})
// Thème appliqué sur l'appareil (comme BarreHaute) : reste juste même si l'enregistrement échoue.
const lireTheme = () => (window.dwmTheme ? window.dwmTheme.get() : 'auto')
const themeCourant = ref(lireTheme())
const relireTheme = () => (themeCourant.value = lireTheme())
onMounted(() => {
  relireTheme()
  window.addEventListener('dwm-theme', relireTheme)
})
onBeforeUnmount(() => window.removeEventListener('dwm-theme', relireTheme))

// Chaque panneau repart propre quand on change d'écran.
const erreur = ref('')
const champErreur = ref('') // champ en cause (error.field du serveur, ou contrôle local)
const enErreur = (...champs) => !!erreur.value && champs.includes(champErreur.value)
const lie = (id, ...champs) => (enErreur(...champs) ? id : undefined)
const reussite = ref('')
const enCours = ref(false)
const actuel = ref('')
const nouveau = ref('')
const confirmation = ref('')
const mdpSuppression = ref('')
const caseSuppression = ref(false)
watch(route, () => {
  erreur.value = ''
  champErreur.value = ''
  reussite.value = ''
  actuel.value = nouveau.value = confirmation.value = mdpSuppression.value = ''
  caseSuppression.value = false
})

const longueur = computed(() => [...nouveau.value].length)
const nouveauOk = computed(() => longueur.value >= MIN)
const annonceRegle = annonceSeuil(
  nouveauOk,
  `Le mot de passe a maintenant ${MIN} caractères : c’est bon.`,
  `Le mot de passe fait moins de ${MIN} caractères.`,
)
const regle = computed(() =>
  nouveauOk.value ? `✔ ${longueur.value} caractères : c’est bon (${MIN} minimum).` : `${longueur.value} sur ${MIN} caractères minimum.`,
)

async function theme(id) {
  await choisirTheme(id)
}

// Déconnexion : si un message enregistré est ouvert avec des modifications, on prévient avant (l'éditeur sera vidé).
const confirmerDeconnexion = ref(false)
const boutonDeconnexion = ref(null)
function annulerDeconnexion() {
  confirmerDeconnexion.value = false
  nextTick(() => boutonDeconnexion.value?.focus())
}
function demanderDeconnexion() {
  if (bibliotheque.ouvert && modifie.value) confirmerDeconnexion.value = true
  else seDeconnecter()
}
async function seDeconnecter() {
  confirmerDeconnexion.value = false
  await deconnecter()
  aller('connexion')
  apres.value = ''
}

async function changer() {
  erreur.value = reussite.value = champErreur.value = ''
  if (!nouveauOk.value) {
    champErreur.value = 'new_password'
    erreur.value = `Le mot de passe doit faire au moins ${MIN} caractères.`
    return
  }
  if (nouveau.value !== confirmation.value) {
    champErreur.value = 'confirm'
    erreur.value = 'Les deux mots de passe ne sont pas identiques. Recopiez le nouveau mot de passe dans la dernière case.'
    return
  }
  enCours.value = true
  const r = await changerMotDePasse({ actuel: actuel.value, nouveau: nouveau.value })
  enCours.value = false
  if (r.ok) {
    actuel.value = nouveau.value = confirmation.value = ''
    reussite.value = 'Mot de passe changé. Vos autres appareils devront se reconnecter avec le nouveau.'
  } else {
    erreur.value = r.message
    champErreur.value = (r.details && r.details.field) || ''
  }
}

async function telecharger() {
  erreur.value = reussite.value = champErreur.value = ''
  enCours.value = true
  const r = await exporter()
  enCours.value = false
  if (r.ok) reussite.value = `Fichier « ${r.nom} » téléchargé. Gardez-le en lieu sûr.`
  else erreur.value = r.message
}

const peutSupprimer = computed(() => mdpSuppression.value !== '' && caseSuppression.value)
async function supprimer() {
  erreur.value = champErreur.value = ''
  if (!peutSupprimer.value || enCours.value) return
  enCours.value = true
  const r = await supprimerCompte({ password: mdpSuppression.value })
  enCours.value = false
  mdpSuppression.value = ''
  if (!r.ok) {
    erreur.value = r.message
    champErreur.value = (r.details && r.details.field) || ''
  }
}
</script>

<template>
  <!-- Écran de fin : après la suppression, l'état « connecté » n'existe plus. -->
  <template v-if="compte.supprime">
    <div class="fin-compte">
      <div class="note ok" role="status">
        <span aria-hidden="true">✔</span>
        <span><b>Compte supprimé.</b> Toutes vos données ont été effacées de ce site. Les messages publiés sur Discord sont restés en place.</span>
      </div>
      <a class="btn full" href="#/editeur">Retour à l’éditeur</a>
    </div>
  </template>

  <template v-else-if="route === 'compte'">
    <section class="sec">
      <div class="hello">
        <div class="av2" aria-hidden="true">{{ initiale }}</div>
        <div>
          <b>{{ nom }}</b>
          <small>Connecté<template v-if="creeLe"> · compte créé le {{ creeLe }}</template></small>
        </div>
      </div>
    </section>

    <section class="sec">
      <h2>Thème du site</h2>
      <div class="seg" role="radiogroup" aria-label="Thème du site, enregistré dans votre compte">
        <label v-for="t in THEMES" :key="t">
          <input type="radio" name="theme-compte" :value="t" :checked="themeCourant === t" @change="theme(t)" />
          <span>{{ NOMS_THEMES[t] }}</span>
        </label>
      </div>
      <p class="hint hint-champ">Retrouvé sur tous vos appareils. Ces trois boutons commandent les mêmes réglages que ◐ ☀ ☾ en haut.</p>
      <p v-if="compte.themeNonEnregistre" class="note wa" role="status">
        <span aria-hidden="true">⚠</span><span>Thème non enregistré dans le compte</span>
      </p>
    </section>

    <section class="sec list">
      <a class="btn" href="#/compte/mot-de-passe">Changer mon mot de passe <span aria-hidden="true">›</span></a>
      <a class="btn" href="#/compte/export">Exporter mes données <span aria-hidden="true">⇩</span></a>
      <button ref="boutonDeconnexion" type="button" class="btn" @click="demanderDeconnexion">Se déconnecter <span aria-hidden="true">⎋</span></button>
      <a v-if="BIBLIOTHEQUE_PRETE" class="btn" href="#/bibliotheque">Ma bibliothèque : messages et webhooks <span aria-hidden="true">›</span></a>
      <a class="btn" href="#/compte/suppression">Supprimer mon compte <span aria-hidden="true">›</span></a>
    </section>
  </template>

  <section v-else-if="route === 'compte-mot-de-passe'" class="sec">
    <form method="post" action="#/compte/mot-de-passe" novalidate @submit.prevent="changer">
      <!-- Aide aux gestionnaires de mots de passe : l'identifiant, non visible. -->
      <input class="vh" type="text" name="username" autocomplete="username" :value="nom" readonly tabindex="-1" aria-hidden="true" />
      <ChampMotDePasse
        id="mdp-actuel"
        v-model="actuel"
        etiquette="Mot de passe actuel"
        autocomplete="current-password"
        :afficheur="false"
        :decrit-par="lie('mdp-erreur', 'current_password')"
        :invalide="enErreur('current_password')"
      />
      <ChampMotDePasse
        id="mdp-nouveau"
        v-model="nouveau"
        etiquette="Nouveau mot de passe"
        autocomplete="new-password"
        :decrit-par="['mdp-regle', lie('mdp-erreur', 'new_password', 'password')].filter(Boolean).join(' ')"
        :invalide="enErreur('new_password', 'password')"
      />
      <p id="mdp-regle" class="okt" :class="{ non: !nouveauOk }">{{ regle }}</p>
      <p class="vh" role="status" aria-live="polite">{{ annonceRegle }}</p>
      <ChampMotDePasse
        id="mdp-conf"
        v-model="confirmation"
        etiquette="Confirmer le nouveau mot de passe"
        autocomplete="new-password"
        :afficheur="false"
        :decrit-par="lie('mdp-erreur', 'confirm')"
        :invalide="enErreur('confirm')"
      />
      <div class="note wa">
        <span aria-hidden="true">⚠</span>
        <span>Il n’y a toujours <b>aucune récupération possible</b> : notez bien le nouveau mot de passe.</span>
      </div>
      <NoteErreur id="mdp-erreur" :texte="erreur" />
      <div v-if="reussite" class="note ok" role="status">
        <span aria-hidden="true">✔</span><span><b>Mot de passe changé.</b> Vos autres appareils devront se reconnecter avec le nouveau.</span>
      </div>
      <button type="submit" class="btn pri full btn-haut" :disabled="enCours">Changer mon mot de passe</button>
    </form>
  </section>

  <section v-else-if="route === 'compte-export'" class="sec">
    <p>Vous recevez un fichier lisible avec tout ce que le site garde à votre sujet :</p>
    <ul class="liste-compte">
      <li>votre identifiant et votre thème ;</li>
      <li>vos webhooks (noms et liens) ;</li>
      <li>vos messages enregistrés.</li>
    </ul>
    <button type="button" class="btn pri full" :disabled="enCours" @click="telecharger">⇩ Télécharger mes données</button>
    <div class="note wa">
      <span aria-hidden="true">⚠</span>
      <span><b>Gardez ce fichier en lieu sûr.</b> Il contient vos liens de webhook en entier : quiconque les a peut écrire dans vos salons.</span>
    </div>
    <NoteErreur :texte="erreur" />
    <div v-if="reussite" class="note ok" role="status"><span aria-hidden="true">✔</span><span>{{ reussite }}</span></div>
  </section>

  <section v-else-if="route === 'compte-suppression'" class="sec zone">
    <h2>Zone sensible</h2>
    <p>Supprimer le compte <b>efface tout de suite et définitivement</b> :</p>
    <ul class="liste-compte">
      <li>vos webhooks enregistrés ;</li>
      <li>vos messages enregistrés ;</li>
      <li>votre identifiant et votre mot de passe.</li>
    </ul>
    <div class="note in">
      <span aria-hidden="true">ℹ</span>
      <span>Les messages déjà publiés sur Discord <b>restent en place</b>. Vous ne pourrez plus les modifier depuis ce site. Pensez à exporter vos données d’abord.</span>
    </div>
    <a class="lnkrow lnk-danger" href="#/compte/export">Exporter mes données avant de supprimer ›</a>
    <form method="post" action="#/compte/suppression" novalidate @submit.prevent="supprimer">
      <input class="vh" type="text" name="username" autocomplete="username" :value="nom" readonly tabindex="-1" aria-hidden="true" />
      <ChampMotDePasse
        id="sup-mdp"
        v-model="mdpSuppression"
        etiquette="Pour confirmer, saisissez votre mot de passe"
        autocomplete="current-password"
        :afficheur="false"
        :decrit-par="lie('sup-erreur', 'current_password', 'password')"
        :invalide="enErreur('current_password', 'password')"
      />
      <label class="chk chk-haut">
        <input
          v-model="caseSuppression"
          type="checkbox"
          :aria-describedby="lie('sup-erreur', 'confirm')"
          :aria-invalid="enErreur('confirm') ? 'true' : undefined"
        />
        <span>Je comprends que c’est définitif et que rien ne pourra être récupéré.</span>
      </label>
      <NoteErreur id="sup-erreur" :texte="erreur" />
      <div class="acts btn-haut">
        <a class="btn" href="#/compte">Annuler</a>
        <button
          type="submit"
          class="btn dng"
          :aria-disabled="peutSupprimer && !enCours ? undefined : 'true'"
          aria-describedby="sup-aide"
        >
          Supprimer définitivement mon compte
        </button>
      </div>
      <p id="sup-aide" class="hint hint-champ">Le bouton rouge se réactive quand le mot de passe est saisi et la case cochée.</p>
    </form>
  </section>

  <DialogueConfirmation
    v-if="confirmerDeconnexion"
    titre="Se déconnecter sans enregistrer ?"
    :texte="`Le message « ${bibliotheque.ouvert ? bibliotheque.ouvert.nom : ''} » a des modifications non enregistrées. À la déconnexion, l’éditeur est vidé : ces modifications seraient perdues. Retournez dans l’éditeur pour les enregistrer.`"
    confirmer="Oui, me déconnecter"
    @annuler="annulerDeconnexion"
    @confirmer="seDeconnecter"
  />
</template>
