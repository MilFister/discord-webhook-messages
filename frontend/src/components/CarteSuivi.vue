<script setup>
// Une carte de la liste des messages suivis (maquettes suivis-mobile.html et suivis-ordinateur.html).
// Actions : « ✎ Modifier », « Renommer », « Retirer de la liste » (avec sa confirmation). Il n'y a volontairement
// aucun bouton pour renvoyer, dupliquer ou supprimer le message sur Discord : « Retirer » n'efface que la ligne de la
// liste et n'appelle jamais Discord (architecture §18.8.3).
// SÉCURITÉ : seules les fins des identifiants (« …4821 ») sont affichées ; aucun lien, aucun contenu de message.
import { computed, nextTick, ref } from 'vue'
import { finIdentifiant } from '../discord/lienMessage.js'
import { dateVerification } from '../state/formatBibliotheque.js'
import { ouvrirSuivi } from '../state/modificationSuivi.js'
import { aller } from '../state/route.js'
import { renommerSuivi, retirerSuivi, suivis } from '../state/suivis.js'
import NoteErreur from './NoteErreur.vue'

const props = defineProps({ suivi: { type: Object, required: true } })
const emit = defineEmits(['annonce'])

const MESSAGE_WEBHOOK_SUPPRIME =
  'Le webhook de ce message a été supprimé de vos webhooks : il ne peut plus être modifié. Retirez-le de la liste, puis suivez-le de nouveau avec un webhook enregistré.'

const s = computed(() => props.suivi)
const id = computed(() => s.value.id)
// Un fil porte l'identifiant du fil ; un post de forum, l'identifiant de son premier message (§18.5.2).
const genreFil = computed(() => (!s.value.thread_id ? '' : s.value.thread_id === s.value.message_id ? 'post de forum' : 'dans un fil'))
const motFil = computed(() => (s.value.thread_id === s.value.message_id ? 'post' : 'fil'))
const erreurCarte = computed(() => {
  if (!s.value.webhook) return { titre: 'Webhook supprimé.', texte: MESSAGE_WEBHOOK_SUPPRIME }
  return suivis.erreursOuverture[id.value] || null
})

const panneau = ref(null) // 'renommer' | 'retirer' | null
const saisie = ref('')
const erreur = ref('')
const occupe = ref(false)

function ouvrir(type) {
  erreur.value = ''
  if (panneau.value === type) return annuler()
  panneau.value = type
  saisie.value = type === 'renommer' ? s.value.name : ''
  nextTick(() => {
    const p = document.getElementById(`pnl-suivi-${type}-${id.value}`)
    ;(type === 'retirer' ? p?.querySelector('[role="alertdialog"]') : p?.querySelector('input'))?.focus()
  })
}
function annuler() {
  const type = panneau.value
  panneau.value = null
  erreur.value = ''
  if (type) nextTick(() => document.querySelector(`[data-ouvre='suivi-${type}-${id.value}']`)?.focus())
}

function modifier() {
  if (erreurCarte.value || occupe.value) return // bouton aria-disabled : atteignable au clavier, mais sans effet
  ouvrirSuivi(id.value) // l'écran de modification affiche la lecture, puis le résultat ou l'erreur
  aller('suivi-modification')
}

async function renommer() {
  if (occupe.value) return
  const nom = saisie.value.trim()
  if (!nom || [...nom].length > 80) return (erreur.value = 'Donnez un nom de 1 à 80 caractères.')
  occupe.value = true
  const r = await renommerSuivi(id.value, nom)
  occupe.value = false
  if (r.ok) {
    panneau.value = null
    emit('annonce', `Message suivi renommé en « ${nom} ».`, false) // la carte reste : le focus ne bouge pas de carte
    nextTick(() => document.querySelector(`[data-ouvre='suivi-renommer-${id.value}']`)?.focus())
  } else erreur.value = r.message
}

async function retirer() {
  if (occupe.value) return
  occupe.value = true
  const r = await retirerSuivi(id.value) // notre API seulement : Discord n'est jamais appelé
  occupe.value = false
  if (r.ok) emit('annonce', `« ${s.value.name} » retiré de la liste. Le message reste en place sur Discord.`, true)
  else erreur.value = r.message
}
</script>

<template>
  <article class="item suivi" :class="{ bad: !!erreurCarte }" :aria-labelledby="`suivi-t-${id}`">
    <h3 :id="`suivi-t-${id}`">{{ s.name }}<span v-if="genreFil" class="chip">{{ genreFil }}</span></h3>
    <ul class="meta">
      <li>{{ s.webhook ? `Webhook « ${s.webhook.name} »` : 'Webhook supprimé' }}</li>
      <li>Message <span class="lnk">{{ finIdentifiant(s.message_id) }}</span><template v-if="s.thread_id"> · {{ motFil }} <span class="lnk">{{ finIdentifiant(s.thread_id) }}</span></template></li>
      <li>Dernière vérification : {{ dateVerification(s.last_checked_at) }}</li>
    </ul>
    <div v-if="erreurCarte" :id="`suivi-er-${id}`" class="note er" role="alert">
      <span aria-hidden="true">✖</span>
      <span><b>{{ erreurCarte.titre }}</b> {{ erreurCarte.texte }}</span>
    </div>
    <div class="acts">
      <button type="button" class="btn big" :class="{ pri: !erreurCarte }" :aria-disabled="erreurCarte ? 'true' : undefined" :aria-describedby="erreurCarte ? `suivi-er-${id}` : undefined" @click="modifier">✎ Modifier<span class="vh"> : {{ s.name }}</span></button>
      <button type="button" class="btn" :data-ouvre="`suivi-renommer-${id}`" :aria-expanded="panneau === 'renommer' ? 'true' : 'false'" @click="ouvrir('renommer')">Renommer<span class="vh"> : {{ s.name }}</span></button>
      <button type="button" class="btn dng" :data-ouvre="`suivi-retirer-${id}`" :aria-expanded="panneau === 'retirer' ? 'true' : 'false'" @click="ouvrir('retirer')">Retirer de la liste<span class="vh"> : {{ s.name }}</span></button>
    </div>
    <p class="hint">Retirer ne supprime rien sur Discord : le message reste en place.</p>

    <form v-if="panneau === 'renommer'" :id="`pnl-suivi-renommer-${id}`" class="pnl" method="post" action="#/bibliotheque/suivis" novalidate @submit.prevent="renommer">
      <label class="l" :for="`suivi-nom-${id}`">Nouveau nom</label>
      <input :id="`suivi-nom-${id}`" v-model="saisie" type="text" maxlength="80" autocomplete="off" :aria-invalid="erreur ? 'true' : undefined" :aria-describedby="erreur ? `suivi-nom-er-${id}` : undefined" />
      <NoteErreur :id="`suivi-nom-er-${id}`" :texte="erreur" />
      <div class="row">
        <button type="button" class="btn" @click="annuler">Annuler</button>
        <button type="submit" class="btn pri" :aria-disabled="occupe ? 'true' : undefined">Enregistrer le nom</button>
      </div>
    </form>
    <div v-if="panneau === 'retirer'" :id="`pnl-suivi-retirer-${id}`" class="pnl">
      <div class="cf" role="alertdialog" tabindex="-1" :aria-label="`Retirer « ${s.name} » de la liste`">
        <p><b>Retirer « {{ s.name }} » de la liste ?</b> Le message <b>reste en place sur Discord</b> : rien n’y est supprimé ni modifié. Vous pourrez le suivre de nouveau quand vous voulez.</p>
        <NoteErreur :texte="erreur" />
        <div class="row">
          <button type="button" class="btn" @click="annuler">Annuler</button>
          <button type="button" class="btn dng" :aria-disabled="occupe ? 'true' : undefined" @click="retirer">Oui, retirer de la liste</button>
        </div>
      </div>
    </div>
  </article>
</template>
