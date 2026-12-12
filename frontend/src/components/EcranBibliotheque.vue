<script setup>
// « Ma bibliothèque » (maquette bibliotheque-mobile.html) : quotas, messages enregistrés, messages suivis (onglet
// « Suivis », architecture §18.8), webhooks enregistrés.
// SÉCURITÉ : un webhook ne s'affiche que par son nom et la fin de son lien (« …a1b2 ») ; le lien complet n'arrive jamais ici.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import {
  ajouterWebhook,
  bibliotheque,
  chargerMessages,
  chargerWebhooks,
  dupliquer,
  faudraConfirmer,
  ouvrirMessage,
  quotas,
  renommerMessage,
  renommerWebhook,
  supprimerMessage,
  supprimerWebhook,
} from '../state/bibliotheque.js'
import { compte, MESSAGE_WEBHOOKS_INDISPONIBLES } from '../state/compte.js'
import { dateCourte, dateModification, formaterKo, libelleEmbeds } from '../state/formatBibliotheque.js'
import { fichiers } from '../state/fichiers.js'
import { demanderNouveau } from '../state/message.js'
import { aller, route } from '../state/route.js'
import { chargerSuivis, suivis } from '../state/suivis.js'
import DialogueConfirmation from './DialogueConfirmation.vue'
import NoteErreur from './NoteErreur.vue'
import OngletSuivis from './OngletSuivis.vue'

// « Nouveau message » passe par le flux de l'éditeur (confirmation si le message a du contenu).
function nouveauMessage() {
  aller('editeur')
  demanderNouveau()
}

const onglet = computed(() => (route.value === 'bibliotheque-webhooks' ? 'webhooks' : route.value === 'bibliotheque-suivis' ? 'suivis' : 'messages'))
const nom = computed(() => (compte.utilisateur ? compte.utilisateur.username : ''))
const initiale = computed(() => nom.value.slice(0, 1).toUpperCase())

// Un seul panneau ouvert à la fois : { type: 'renommer' | 'supprimer', genre: 'message' | 'webhook', id } ou { type: 'ajouter' }.
const panneau = ref(null)
const saisie = ref('')
const nomAjout = ref('')
const lienAjout = ref('')
const occupe = ref(false)
const erreur = ref('')
const erreurPanneau = ref('') // erreur du renommage : affichée dans le panneau, reliée au champ
const info = ref('')
const annonce = ref('') // lu par les lecteurs d'écran
const confirmation = ref(null) // { id, nom } : remplacer l'éditeur ?
const titreListe = ref(null)
const erreurChargement = ref('')

const estOuvert = (genre, type, id) => !!panneau.value && panneau.value.genre === genre && panneau.value.type === type && panneau.value.id === id

function fermerPanneau() {
  panneau.value = null
  erreurPanneau.value = ''
  saisie.value = ''
  nomAjout.value = ''
  lienAjout.value = '' // le lien collé n'est pas gardé
}
// Le bouton qui ouvre un panneau porte data-ouvre : « Annuler » lui rend le focus (le panneau disparaît avec son bouton).
const selecteurDeclencheur = (genre, type, id) => `[data-ouvre='${genre}-${type}-${id}']`
function basculer(genre, type, id, valeurInitiale = '') {
  erreur.value = info.value = erreurPanneau.value = ''
  if (panneau.value && panneau.value.genre === genre && panneau.value.type === type && panneau.value.id === id) return fermerPanneau()
  panneau.value = { genre, type, id }
  saisie.value = valeurInitiale
  nextTick(() => {
    const pnl = document.getElementById(`pnl-${genre}-${type}-${id ?? 'x'}`)
    // Renommer : le champ. Supprimer : la boîte de confirmation (alertdialog), pour que son texte soit lu avant les boutons.
    ;(type === 'supprimer' ? pnl?.querySelector('[role="alertdialog"]') : pnl?.querySelector('input'))?.focus()
  })
}
function annulerPanneau() {
  const p = panneau.value
  fermerPanneau()
  if (p) nextTick(() => document.querySelector(selecteurDeclencheur(p.genre, p.type, p.id))?.focus())
}
function basculerAjout() {
  if (!compte.webhooksDisponibles) return // bouton aria-disabled : il reste atteignable au clavier mais n'agit pas
  erreur.value = info.value = ''
  if (panneau.value && panneau.value.type === 'ajouter') return fermerPanneau()
  panneau.value = { type: 'ajouter', genre: 'webhook', id: null }
  nextTick(() => document.getElementById('webhook-nom')?.focus())
}
function focusTitre() {
  nextTick(() => {
    titreListe.value?.setAttribute('tabindex', '-1')
    titreListe.value?.focus()
  })
}

async function charger() {
  erreurChargement.value = ''
  // La liste des suivis sert au résumé et à la phrase de suppression d'un webhook ; son erreur ne s'affiche que dans l'onglet « Suivis ».
  const [m, w] = await Promise.all([chargerMessages(), chargerWebhooks(), chargerSuivis()])
  const echec = [m, w].find((r) => !r.ok)
  if (echec) erreurChargement.value = echec.message
}
onMounted(() => compte.statut === 'connecte' && charger())
watch(
  () => compte.statut,
  (s) => s === 'connecte' && charger(),
)
watch(route, () => {
  fermerPanneau()
  erreur.value = info.value = ''
})

// ───── Messages ─────
async function ouvrir(m) {
  if (occupe.value) return // bouton aria-disabled : le focus reste dessus pendant le traitement
  erreur.value = info.value = ''
  if (faudraConfirmer(m.id)) {
    confirmation.value = { id: m.id, nom: m.name }
    return
  }
  await effectuerOuverture(m.id)
}
async function effectuerOuverture(id) {
  occupe.value = true
  const r = await ouvrirMessage(id)
  occupe.value = false
  if (r.ok) aller('editeur')
  else erreur.value = r.message
}
const texteConfirmation = computed(() => {
  const n = fichiers.liste.length
  const f = n === 0 ? '' : n === 1 ? ' Le fichier joint sera retiré.' : ` Les ${n} fichiers joints seront retirés.`
  return `Le texte, les embeds et le brouillon en cours seront remplacés par « ${confirmation.value ? confirmation.value.nom : ''} ». Ce qui n’est pas enregistré dans votre bibliothèque sera perdu.${f}`
})
function annulerOuverture() {
  const c = confirmation.value
  confirmation.value = null
  if (c) nextTick(() => document.querySelector(`[data-ouvrir='${c.id}']`)?.focus())
}
async function confirmerOuverture() {
  const c = confirmation.value
  confirmation.value = null
  if (c) await effectuerOuverture(c.id)
}

async function doubler(m) {
  if (occupe.value) return
  erreur.value = info.value = ''
  occupe.value = true
  const r = await dupliquer(m.id)
  occupe.value = false
  if (r.ok) annonce.value = info.value = `Message dupliqué : « ${r.nom} » est en tête de la liste.`
  else erreur.value = r.message
}
async function validerRenommageMessage(m) {
  if (occupe.value) return
  erreurPanneau.value = ''
  const n = saisie.value.trim()
  if (!n) return (erreurPanneau.value = 'Donnez un nom de 1 à 80 caractères.')
  occupe.value = true
  const r = await renommerMessage(m.id, n)
  occupe.value = false
  if (r.ok) {
    fermerPanneau()
    annonce.value = `Message renommé en « ${n} ».`
    focusTitre()
  } else erreurPanneau.value = r.message
}
async function validerSuppressionMessage(m) {
  if (occupe.value) return
  occupe.value = true
  const r = await supprimerMessage(m.id)
  occupe.value = false
  if (r.ok) {
    fermerPanneau()
    annonce.value = `Message « ${m.name} » supprimé.`
    focusTitre()
  } else erreur.value = r.message
}

// ───── Webhooks ─────
async function validerAjout() {
  if (occupe.value) return
  erreur.value = info.value = erreurPanneau.value = ''
  occupe.value = true
  const r = await ajouterWebhook(nomAjout.value, lienAjout.value)
  occupe.value = false
  if (r.ok) {
    fermerPanneau()
    annonce.value = info.value = `Webhook « ${r.nom} » enregistré : seule la fin du lien s’affiche (…${r.indice}).`
  } else {
    // L'erreur (lien invalide, webhook supprimé, déjà enregistré, quota, clé indisponible) est sous le champ du lien, qui reprend le focus.
    erreurPanneau.value = r.message
    nextTick(() => document.getElementById('webhook-lien')?.focus())
  }
}
async function validerRenommageWebhook(w) {
  if (occupe.value) return
  erreurPanneau.value = ''
  const n = saisie.value.trim()
  if (!n) return (erreurPanneau.value = 'Donnez un nom de 1 à 80 caractères.')
  occupe.value = true
  const r = await renommerWebhook(w.id, n)
  occupe.value = false
  if (r.ok) {
    fermerPanneau()
    annonce.value = `Webhook renommé en « ${n} ».`
    focusTitre()
  } else erreurPanneau.value = r.message
}
async function validerSuppressionWebhook(w) {
  if (occupe.value) return
  occupe.value = true
  const r = await supprimerWebhook(w.id)
  occupe.value = false
  if (r.ok) {
    fermerPanneau()
    annonce.value = `Webhook « ${w.name} » supprimé.`
    focusTitre()
  } else erreur.value = r.message
}

// Messages suivis rattachés à un webhook : ils resteront dans la liste, sans pouvoir être modifiés.
const suivisDuWebhook = (w) => suivis.liste.filter((x) => x.webhook && x.webhook.id === w.id)
function phraseSuivis(w) {
  const l = suivisDuWebhook(w)
  const noms = l.map((x) => `« ${x.name} »`).join(', ')
  return l.length === 1 ? `1 message suivi (${noms}) ne pourra plus être modifié.` : `${l.length} messages suivis (${noms}) ne pourront plus être modifiés.`
}

const pourcent = (q) => (q && q.max ? Math.min(100, Math.round((q.used / q.max) * 100)) : 0)
const plein = (q) => !!q && q.used >= q.max
function barre(el, q) {
  el?.style.setProperty('--p', String(pourcent(q)))
}
</script>

<template>
  <div class="biblio">
    <section class="sec">
      <div class="hello">
        <div class="av2" aria-hidden="true">{{ initiale }}</div>
        <div>
          <b>{{ nom }}</b>
          <small>Connecté</small>
        </div>
        <button type="button" class="btn pri hello-nouveau" @click="nouveauMessage">＋ Nouveau message</button>
      </div>
    </section>

    <nav class="biblio-onglets" aria-label="Sections de la bibliothèque">
      <a href="#/bibliotheque" :aria-current="onglet === 'messages' ? 'page' : undefined">Messages</a>
      <a href="#/bibliotheque/suivis" :aria-current="onglet === 'suivis' ? 'page' : undefined">Suivis</a>
      <a href="#/bibliotheque/webhooks" :aria-current="onglet === 'webhooks' ? 'page' : undefined">Webhooks</a>
      <a href="#/compte">Compte</a>
    </nav>

    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ annonce }}</div>
    <NoteErreur :texte="erreurChargement" />

    <section v-if="onglet !== 'suivis'" class="sec lim" aria-labelledby="t-quotas" :class="{ over: plein(quotas.messages) || plein(quotas.webhooks) }">
      <h2 id="t-quotas">Vos quotas</h2>
      <template v-if="quotas.messages">
        <div class="r"><span>Messages enregistrés</span><span class="cnt" :class="{ over: plein(quotas.messages) }">{{ plein(quotas.messages) ? '✖ ' : '' }}{{ quotas.messages.used }} / {{ quotas.messages.max }}</span></div>
        <div class="t" aria-hidden="true"><i :ref="(el) => barre(el, quotas.messages)"></i></div>
      </template>
      <template v-if="quotas.webhooks">
        <div class="r"><span>Webhooks enregistrés</span><span class="cnt" :class="{ over: plein(quotas.webhooks) }">{{ plein(quotas.webhooks) ? '✖ ' : '' }}{{ quotas.webhooks.used }} / {{ quotas.webhooks.max }}</span></div>
        <div class="t" aria-hidden="true"><i :ref="(el) => barre(el, quotas.webhooks)"></i></div>
      </template>
      <p class="hint quota-aide">
        Un message enregistré pèse {{ Math.floor((bibliotheque.maxOctets || compte.maxOctets || 65536) / 1024) }} Ko au maximum : au-delà, il faut retirer du texte ou un embed.
        <template v-if="plein(quotas.messages)"> Vous avez atteint la limite de messages : supprimez-en un pour en enregistrer un autre.</template>
        <template v-if="plein(quotas.webhooks)"> Vous avez atteint la limite de webhooks : supprimez-en un pour en ajouter un autre.</template>
      </p>
    </section>

    <NoteErreur :texte="erreur" />
    <p v-if="info" class="note ok"><span aria-hidden="true">✔</span><span>{{ info }}</span></p>

    <!-- ───── Messages ───── -->
    <template v-if="onglet === 'messages'">
      <h2 id="t-messages" ref="titreListe" class="ttl">Mes messages <small v-if="quotas.messages">{{ quotas.messages.used }} / {{ quotas.messages.max }}</small></h2>
      <p v-if="bibliotheque.messages.length" class="hint ttl-aide">↓ Triés par date de modification, du plus récent au plus ancien.</p>
      <p v-else-if="bibliotheque.messagesCharges" class="item vide">
        Aucun message enregistré pour le moment. Dans l’éditeur, « Enregistrer dans ma bibliothèque » garde le message en cours dans votre compte.
      </p>
      <ul class="liste-biblio" aria-labelledby="t-messages">
        <li v-for="m in bibliotheque.messages" :key="m.id" class="item">
          <h3>{{ m.name }}<b v-if="bibliotheque.ouvert && bibliotheque.ouvert.id === m.id" class="chip">Ouvert dans l’éditeur</b></h3>
          <div class="m">{{ dateModification(m.updated_at) }} · {{ libelleEmbeds(m.embed_count) }} · {{ formaterKo(m.size_bytes) }}</div>
          <div class="acts">
            <button type="button" class="btn pri" :data-ouvrir="m.id" :aria-disabled="occupe ? 'true' : undefined" @click="ouvrir(m)">✎ Ouvrir et modifier<span class="vh"> : {{ m.name }}</span></button>
            <button type="button" class="btn" :aria-disabled="occupe ? 'true' : undefined" @click="doubler(m)">⧉ Dupliquer<span class="vh"> : {{ m.name }}</span></button>
            <button type="button" class="btn" :data-ouvre="`message-renommer-${m.id}`" :aria-expanded="estOuvert('message', 'renommer', m.id) ? 'true' : 'false'" @click="basculer('message', 'renommer', m.id, m.name)">Renommer<span class="vh"> : {{ m.name }}</span></button>
            <button type="button" class="btn dng" :data-ouvre="`message-supprimer-${m.id}`" :aria-expanded="estOuvert('message', 'supprimer', m.id) ? 'true' : 'false'" @click="basculer('message', 'supprimer', m.id)">🗑 Supprimer<span class="vh"> : {{ m.name }}</span></button>
          </div>
          <form v-if="estOuvert('message', 'renommer', m.id)" :id="`pnl-message-renommer-${m.id}`" class="pnl" method="post" action="#/bibliotheque" novalidate @submit.prevent="validerRenommageMessage(m)">
            <label class="l" :for="`nom-m-${m.id}`">Nouveau nom</label>
            <input :id="`nom-m-${m.id}`" v-model="saisie" type="text" maxlength="80" autocomplete="off" :aria-invalid="erreurPanneau ? 'true' : undefined" :aria-describedby="erreurPanneau ? `err-nom-m-${m.id}` : undefined" />
            <NoteErreur :id="`err-nom-m-${m.id}`" :texte="erreurPanneau" />
            <div class="row">
              <button type="button" class="btn" @click="annulerPanneau">Annuler</button>
              <button type="submit" class="btn pri" :aria-disabled="occupe ? 'true' : undefined">Enregistrer le nom</button>
            </div>
          </form>
          <div v-if="estOuvert('message', 'supprimer', m.id)" :id="`pnl-message-supprimer-${m.id}`" class="pnl">
            <div class="cf" role="alertdialog" tabindex="-1" :aria-label="`Supprimer le message « ${m.name} »`">
              <p><b>Supprimer le message « {{ m.name }} » ?</b> Il disparaît de votre bibliothèque. Les messages déjà publiés sur Discord ne sont pas touchés.</p>
              <div class="row">
                <button type="button" class="btn" @click="annulerPanneau">Annuler</button>
                <button type="button" class="btn dng" :aria-disabled="occupe ? 'true' : undefined" @click="validerSuppressionMessage(m)">Oui, supprimer</button>
              </div>
            </div>
          </div>
        </li>
      </ul>
      <section v-if="suivis.quota" class="item resume-suivis" aria-labelledby="t-resume-suivis">
        <h3 id="t-resume-suivis">Messages suivis <small class="cnt">{{ suivis.quota.used }} / {{ suivis.quota.max }}</small></h3>
        <p class="m">Modifiez sur place un message déjà publié sur Discord.</p>
        <a class="btn full" href="#/bibliotheque/suivis">Gérer les messages suivis ›</a>
      </section>
      <p class="note wa avert-fichiers"><span aria-hidden="true">⚠</span><span><b>Les fichiers joints ne sont pas enregistrés</b> avec un message : il faudra les rajouter au moment de l’envoi.</span></p>
    </template>

    <!-- ───── Webhooks ───── -->
    <template v-else-if="onglet === 'webhooks'">
      <p v-if="!compte.webhooksDisponibles" id="webhooks-indispo" class="note wa" role="note">
        <span aria-hidden="true">⚠</span><span>{{ MESSAGE_WEBHOOKS_INDISPONIBLES }}</span>
      </p>
      <h2 id="t-webhooks" ref="titreListe" class="ttl">Mes webhooks <small v-if="quotas.webhooks">{{ quotas.webhooks.used }} / {{ quotas.webhooks.max }}</small></h2>
      <p v-if="bibliotheque.webhooksCharges && !bibliotheque.webhooks.length" class="item vide">
        Aucun webhook enregistré. Ajoutez-en un ci-dessous, ou cochez « Enregistrer ce webhook dans mes webhooks » sur l’écran d’envoi.
      </p>
      <ul class="liste-biblio" aria-labelledby="t-webhooks">
        <li v-for="w in bibliotheque.webhooks" :key="w.id" class="item">
          <h3>{{ w.name }}</h3>
          <div class="m">Lien : <span class="lnk">…{{ w.hint }}</span> · enregistré le {{ dateCourte(w.created_at) }}</div>
          <div class="acts">
            <button type="button" class="btn" :data-ouvre="`webhook-renommer-${w.id}`" :aria-expanded="estOuvert('webhook', 'renommer', w.id) ? 'true' : 'false'" @click="basculer('webhook', 'renommer', w.id, w.name)">Renommer<span class="vh"> : {{ w.name }}</span></button>
            <button type="button" class="btn dng" :data-ouvre="`webhook-supprimer-${w.id}`" :aria-expanded="estOuvert('webhook', 'supprimer', w.id) ? 'true' : 'false'" @click="basculer('webhook', 'supprimer', w.id)">🗑 Supprimer<span class="vh"> : {{ w.name }}</span></button>
          </div>
          <form v-if="estOuvert('webhook', 'renommer', w.id)" :id="`pnl-webhook-renommer-${w.id}`" class="pnl" method="post" action="#/bibliotheque/webhooks" novalidate @submit.prevent="validerRenommageWebhook(w)">
            <label class="l" :for="`nom-w-${w.id}`">Nouveau nom</label>
            <input :id="`nom-w-${w.id}`" v-model="saisie" type="text" maxlength="80" autocomplete="off" :aria-invalid="erreurPanneau ? 'true' : undefined" :aria-describedby="erreurPanneau ? `err-nom-w-${w.id}` : undefined" />
            <NoteErreur :id="`err-nom-w-${w.id}`" :texte="erreurPanneau" />
            <div class="row">
              <button type="button" class="btn" @click="annulerPanneau">Annuler</button>
              <button type="submit" class="btn pri" :aria-disabled="occupe ? 'true' : undefined">Enregistrer le nom</button>
            </div>
          </form>
          <div v-if="estOuvert('webhook', 'supprimer', w.id)" :id="`pnl-webhook-supprimer-${w.id}`" class="pnl">
            <div class="cf" role="alertdialog" tabindex="-1" :aria-label="`Supprimer le webhook « ${w.name} »`">
              <p><b>Supprimer le webhook « {{ w.name }} » ?</b> Les messages déjà envoyés restent sur Discord. Vos messages enregistrés ne sont pas touchés.</p>
              <p v-if="suivisDuWebhook(w).length" class="hint">{{ phraseSuivis(w) }}</p>
              <div class="row">
                <button type="button" class="btn" @click="annulerPanneau">Annuler</button>
                <button type="button" class="btn dng" :aria-disabled="occupe ? 'true' : undefined" @click="validerSuppressionWebhook(w)">Oui, supprimer</button>
              </div>
            </div>
          </div>
        </li>
      </ul>
      <div class="item">
        <button
          type="button"
          class="btn full"
          :aria-disabled="compte.webhooksDisponibles ? undefined : 'true'"
          :aria-describedby="compte.webhooksDisponibles ? undefined : 'webhooks-indispo webhook-ajout-aide'"
          :aria-expanded="panneau && panneau.type === 'ajouter' ? 'true' : 'false'"
          @click="basculerAjout"
        >＋ Ajouter un webhook</button>
        <p v-if="!compte.webhooksDisponibles" id="webhook-ajout-aide" class="hint">Ajout impossible tant que la clé de chiffrement n’est pas rétablie.</p>
        <form v-if="compte.webhooksDisponibles && panneau && panneau.type === 'ajouter'" class="pnl" method="post" action="#/bibliotheque/webhooks" novalidate @submit.prevent="validerAjout">
          <label class="l" for="webhook-nom">Nom du webhook <span class="hint">(facultatif : sinon, celui de Discord)</span></label>
          <input id="webhook-nom" v-model="nomAjout" type="text" maxlength="80" autocomplete="off" />
          <label class="l" for="webhook-lien">Lien du webhook</label>
          <input id="webhook-lien" v-model="lienAjout" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Collez le lien du webhook ici" :aria-invalid="erreurPanneau ? 'true' : undefined" :aria-describedby="erreurPanneau ? 'err-webhook-lien webhook-aide' : 'webhook-aide'" />
          <NoteErreur id="err-webhook-lien" :texte="erreurPanneau" />
          <p id="webhook-aide" class="hint">Le lien est vérifié auprès de Discord, puis chiffré : seule la fin s’affiche ensuite.</p>
          <button type="submit" class="btn pri full" :aria-disabled="occupe ? 'true' : 'false'">{{ occupe ? 'Vérification…' : 'Vérifier et ajouter' }}</button>
        </form>
      </div>
      <p class="note in"><span aria-hidden="true">🔒</span><span>Les liens sont chiffrés et ne s’affichent jamais en entier.</span></p>
    </template>

    <!-- ───── Suivis ───── -->
    <OngletSuivis v-else />
  </div>

  <DialogueConfirmation
    v-if="confirmation"
    titre="Remplacer le message en cours ?"
    :texte="texteConfirmation"
    confirmer="Oui, ouvrir ce message"
    @annuler="annulerOuverture"
    @confirmer="confirmerOuverture"
  />
</template>
