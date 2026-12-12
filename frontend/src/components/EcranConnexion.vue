<script setup>
// Écran « Se connecter » (maquette compte-mobile.html), avec les états « mot de passe incorrect » et « trop d'essais ».
import { computed, onBeforeUnmount, ref } from 'vue'
import { compte, connecter, heureLocale, minutesRestantes } from '../state/compte.js'
import { aller, apres } from '../state/route.js'
import ChampMotDePasse from './ChampMotDePasse.vue'
import NoteErreur from './NoteErreur.vue'

const identifiant = ref('')
const mdp = ref('')
const enCours = ref(false)
const erreur = ref(null) // { titre, texte, champ }
const bloqueJusque = ref('') // ISO UTC
const maintenant = ref(Date.now())

// Le bouton se réactive tout seul à l'heure de déblocage.
const minuteur = setInterval(() => (maintenant.value = Date.now()), 15000)
onBeforeUnmount(() => clearInterval(minuteur))

const enErreur = (champ) => !!erreur.value && erreur.value.champ === champ
const bloque = computed(() => !!bloqueJusque.value && new Date(bloqueJusque.value).getTime() > maintenant.value)
const heure = computed(() => heureLocale(bloqueJusque.value))

async function envoyer() {
  if (bloque.value || enCours.value) return
  erreur.value = null
  enCours.value = true
  const r = await connecter({ username: identifiant.value, password: mdp.value })
  enCours.value = false
  if (r.ok) {
    mdp.value = ''
    const suite = apres.value
    apres.value = ''
    aller(suite || 'bibliotheque')
    return
  }
  mdp.value = ''
  const d = r.details || {}
  if (r.code === 'too_many_attempts') {
    bloqueJusque.value = d.retry_at || new Date(Date.now() + 15 * 60000).toISOString()
    maintenant.value = Date.now()
    erreur.value = {
      titre: `Connexion bloquée pendant ${minutesRestantes(bloqueJusque.value)} minutes.`,
      texte: `Après 5 mots de passe incorrects, la connexion est bloquée pour protéger votre compte.${heure.value ? ` Réessayez à ${heure.value}.` : ''}`,
    }
  } else if (r.code === 'invalid_credentials') {
    const n = d.remaining_attempts
    erreur.value = {
      titre: 'Identifiant ou mot de passe incorrect.',
      texte: `Vérifiez les deux, puis réessayez.${Number.isInteger(n) ? ` Il vous reste ${n} essai${n > 1 ? 's' : ''}.` : ''}`,
      champ: 'password',
    }
  } else {
    erreur.value = { titre: '', texte: r.message, champ: d.field }
  }
}
</script>

<template>
  <p v-if="compte.avis" class="note wa avis" role="status">
    <span aria-hidden="true">⚠</span><span>{{ compte.avis }}</span>
  </p>
  <section class="sec">
    <form method="post" action="#/connexion" novalidate @submit.prevent="envoyer">
      <label class="l" for="con-id">Identifiant</label>
      <input
        id="con-id"
        v-model="identifiant"
        type="text"
        name="username"
        autocomplete="username"
        autocapitalize="off"
        spellcheck="false"
        required
        :aria-describedby="enErreur('username') ? 'con-erreur' : undefined"
        :aria-invalid="enErreur('username') ? 'true' : undefined"
        :class="{ bad: enErreur('username') }"
      />
      <ChampMotDePasse
        id="con-mdp"
        v-model="mdp"
        etiquette="Mot de passe"
        autocomplete="current-password"
        :decrit-par="enErreur('password') ? 'con-erreur' : ''"
        :invalide="enErreur('password')"
      />
      <NoteErreur v-if="erreur" id="con-erreur" :titre="erreur.titre" :texte="erreur.texte" />
      <button
        type="submit"
        class="btn pri full btn-haut"
        :aria-disabled="bloque ? 'true' : undefined"
        :aria-describedby="bloque ? 'con-blocage' : undefined"
        :disabled="enCours"
      >
        {{ enCours ? 'Connexion…' : 'Se connecter' }}
      </button>
      <p v-if="bloque" id="con-blocage" class="hint">
        Le bouton se réactive à {{ heure }}. Le blocage ne concerne que cette tentative de connexion : vos données ne sont
        pas touchées.
      </p>
    </form>
    <div class="note in">
      <span aria-hidden="true">ℹ</span>
      <span>
        <b>Mot de passe oublié ?</b> Il ne peut pas être réinitialisé : il n’y a pas d’e-mail. Si vous avez exporté vos
        données, vous pouvez créer un nouveau compte.
      </span>
    </div>
  </section>
  <p class="actions-ecran">Pas encore de compte ? <a class="link" href="#/inscription">Créer un compte</a></p>
  <p class="actions-ecran"><a class="btn full big2" href="#/editeur">Continuer sans compte</a></p>
</template>
