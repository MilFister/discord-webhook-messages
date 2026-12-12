<script setup>
// Écran « Créer un compte » (maquette compte-mobile.html). Le compte est facultatif.
import { computed, ref } from 'vue'
import { inscrire } from '../state/compte.js'
import { annonceSeuil } from '../state/annonceSeuil.js'
import { aller, apres } from '../state/route.js'
import ChampMotDePasse from './ChampMotDePasse.vue'
import NoteErreur from './NoteErreur.vue'

const MIN = 10
const identifiant = ref('')
const mdp = ref('')
const mdp2 = ref('')
const accepte = ref(false)
const piege = ref('')
const enCours = ref(false)
const erreur = ref(null) // { message, champ }

const longueur = computed(() => [...mdp.value].length)
const mdpOk = computed(() => longueur.value >= MIN)
const identiques = computed(() => mdp.value === mdp2.value)
const annonceRegle = annonceSeuil(
  mdpOk,
  `Le mot de passe a maintenant ${MIN} caractères : c’est bon.`,
  `Le mot de passe fait moins de ${MIN} caractères.`,
)
const enErreur = (champ) => !!erreur.value && erreur.value.champ === champ
const lie = (champ, ...autres) => [...autres, enErreur(champ) ? 'ins-erreur' : ''].filter(Boolean).join(' ') || undefined
const regle = computed(() =>
  mdpOk.value
    ? `✔ ${longueur.value} caractères : c’est bon (${MIN} minimum).`
    : `${longueur.value} caractère${longueur.value > 1 ? 's' : ''} sur ${MIN} minimum.`,
)

async function envoyer() {
  erreur.value = null
  if (!mdpOk.value) {
    erreur.value = { message: `Le mot de passe doit faire au moins ${MIN} caractères.`, champ: 'password' }
    return
  }
  if (!identiques.value) {
    erreur.value = { message: 'Les deux mots de passe ne sont pas identiques. Recopiez le mot de passe dans la dernière case.', champ: 'confirm' }
    return
  }
  enCours.value = true
  const r = await inscrire({ username: identifiant.value, password: mdp.value, acceptation: accepte.value, piege: piege.value })
  enCours.value = false
  if (r.ok) {
    mdp.value = ''
    mdp2.value = ''
    const suite = apres.value
    apres.value = ''
    aller(suite || 'bibliotheque')
  } else {
    erreur.value = { message: r.message, champ: r.details && r.details.field }
  }
}
</script>

<template>
  <section class="sec">
    <h2>Gardez vos messages</h2>
    <p>
      Le compte est <b>facultatif</b>. Il sert à enregistrer vos webhooks et vos messages, et à les retrouver sur tous vos
      appareils. Pas d’e-mail, pas de Discord : juste un identifiant et un mot de passe.
    </p>
  </section>

  <div class="warn" role="note">
    <span class="warn-ico" aria-hidden="true">⚠</span>
    <div>
      <b>Aucune récupération possible</b>
      Mot de passe oublié = compte perdu. Sans e-mail, nous ne pouvons pas réinitialiser votre mot de passe. Notez-le bien,
      et pensez à exporter vos données de temps en temps.
    </div>
  </div>

  <section class="sec">
    <form method="post" action="#/inscription" novalidate @submit.prevent="envoyer">
      <label class="l" for="ins-id">Identifiant</label>
      <input
        id="ins-id"
        v-model="identifiant"
        type="text"
        name="username"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
        maxlength="32"
        required
        :aria-describedby="lie('username', 'ins-id-aide')"
        :aria-invalid="enErreur('username') ? 'true' : undefined"
        :class="{ bad: erreur && erreur.champ === 'username' }"
      />
      <p id="ins-id-aide" class="hint hint-champ">3 à 32 caractères : lettres sans accent, chiffres et tirets.</p>

      <ChampMotDePasse
        id="ins-mdp"
        v-model="mdp"
        etiquette="Mot de passe"
        autocomplete="new-password"
        :decrit-par="lie('password', 'ins-mdp-regle')"
        :invalide="enErreur('password')"
      />
      <p id="ins-mdp-regle" class="okt" :class="{ non: !mdpOk }">{{ regle }}</p>
      <p class="vh" role="status" aria-live="polite">{{ annonceRegle }}</p>

      <ChampMotDePasse
        id="ins-mdp2"
        v-model="mdp2"
        etiquette="Confirmer le mot de passe"
        autocomplete="new-password"
        :afficheur="false"
        :decrit-par="lie('confirm')"
        :invalide="enErreur('confirm')"
      />

      <label class="chk chk-haut">
        <input
          v-model="accepte"
          type="checkbox"
          name="accept_terms"
          required
          :aria-describedby="lie('accept_terms')"
          :aria-invalid="enErreur('accept_terms') ? 'true' : undefined"
        />
        <span>J’ai <b>15 ans ou plus</b> et j’accepte les conditions d’utilisation et la politique de confidentialité.</span>
      </label>
      <!-- Nouvel onglet : le formulaire en cours n'est pas perdu. Liens relatifs (racine de domaine ou sous-dossier). -->
      <p class="liens-legaux hint-champ">
        <a class="lnkrow" href="#/legal/cgu" target="_blank" rel="noopener">Lire les conditions d’utilisation<span class="vh"> (s’ouvre dans un nouvel onglet)</span></a>
        <a class="lnkrow" href="#/legal/confidentialite" target="_blank" rel="noopener">Lire la politique de confidentialité<span class="vh"> (s’ouvre dans un nouvel onglet)</span></a>
      </p>

      <!-- Champ piège : masqué par une classe CSS (pas de style en ligne, pas de « hidden »), hors tabulation et hors lecteurs d'écran. -->
      <div class="piege" aria-hidden="true">
        <input v-model="piege" type="text" name="adresse_web" tabindex="-1" autocomplete="off" data-piege />
      </div>

      <NoteErreur v-if="erreur" id="ins-erreur" :texte="erreur.message" />

      <button type="submit" class="btn pri full btn-haut" :disabled="enCours">
        {{ enCours ? 'Création…' : 'Créer mon compte' }}
      </button>
    </form>
    <div class="lock">
      <span aria-hidden="true">🔒</span>
      <span>Votre mot de passe n’est jamais conservé en clair. Vos liens de webhook sont chiffrés.</span>
    </div>
  </section>

  <p class="actions-ecran">
    <a class="btn full big2" href="#/editeur">Continuer sans compte</a>
  </p>
  <p class="actions-ecran">
    Déjà un compte ? <a class="link" href="#/connexion">Se connecter</a>
  </p>
</template>
