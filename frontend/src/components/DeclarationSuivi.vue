<script setup>
// « Suivre un nouveau message » (maquettes suivis-mobile.html et suivis-ordinateur.html) : nom, webhook (enregistré ou
// collé), lien ou identifiant du message, fil éventuel, aide illustrée ; vérification auprès de Discord, puis aperçu
// « C’est bien celui-ci ? » avant d'enregistrer. Rien n'est écrit sur Discord ici : seulement une lecture.
// SÉCURITÉ : le contenu relu est rendu comme du texte (aperçu qui échappe tout) ; le lien d'un webhook enregistré
// n'arrive jamais jusqu'ici ; seuls les quatre derniers chiffres des identifiants sont affichés.
import { computed, nextTick, onBeforeUnmount, ref, watch, watchEffect } from 'vue'
import { analyserLienMessage, finIdentifiant } from '../discord/lienMessage.js'
import { bibliotheque } from '../state/bibliotheque.js'
import { compte } from '../state/compte.js'
import {
  MESSAGE_QUOTA_PLEIN, NOM_MAX, changer, choisirLienManuel, choisirWebhookEnregistre, declaration, quotaPlein,
  reinitialiserDeclaration, suivre, suivreSansVerification, verifier,
} from '../state/declarationSuivi.js'
import { dateMessageDiscord } from '../state/formatBibliotheque.js'
import { suivis } from '../state/suivis.js'
import AideLienMessage from './AideLienMessage.vue'
import ApercuDiscord from './ApercuDiscord.vue'
import NoteErreur from './NoteErreur.vue'

const MESSAGE_CLE_ABSENTE = 'Les messages suivis sont indisponibles tant que la clé n’est pas restaurée.'

const cleOk = computed(() => compte.webhooksDisponibles)
const webhooks = computed(() => bibliotheque.webhooks)
const plein = computed(() => quotaPlein())
const occupe = computed(() => declaration.phase === 'verification' || declaration.phase === 'enregistrement')
const bloque = computed(() => plein.value || occupe.value || !cleOk.value)
const e = computed(() => declaration.erreursChamps)

// Aperçu immédiat sous le champ du message (n'affiche que la fin des identifiants).
const touche = ref(false)
const analyse = computed(() => (declaration.saisie.trim() ? analyserLienMessage(declaration.saisie) : null))
const erreurSaisie = computed(() => e.value.saisie || (touche.value && analyse.value && !analyse.value.ok ? analyse.value.message : ''))
// Identifiants réellement rendus sous le champ : aucune référence vers un élément absent.
const descriptionSaisie = computed(() => ['suivi-message-aide', erreurSaisie.value ? 'suivi-message-er' : '', analyse.value && analyse.value.ok ? 'suivi-message-ok' : ''].filter(Boolean).join(' '))
const identifiantSeul = computed(() => !!analyse.value && analyse.value.ok && analyse.value.type === 'identifiant')
const titreTrouve = ref(null)

const genre = computed(() => {
  const t = declaration.trouve
  if (!t || !t.threadId) return ''
  return t.threadId === t.messageId ? `dans le post de forum ${finIdentifiant(t.threadId)}` : `dans le fil ${finIdentifiant(t.threadId)}`
})

async function lancer() {
  if (bloque.value) return
  touche.value = true
  const r = await verifier()
  await nextTick()
  if (r.code === 'champs') {
    const premier = document.querySelector('#declaration-suivi [aria-invalid="true"]')
    premier?.focus()
  } else if (declaration.phase === 'trouve') titreTrouve.value?.focus()
}
async function oui() {
  const r = await suivre()
  if (r.ok) nextTick(() => document.getElementById('declaration-suivi-titre')?.focus())
}
function non() {
  changer()
  nextTick(() => document.getElementById('suivi-nom')?.focus())
}

// Quitter l'onglet : le formulaire et un éventuel lien collé sont vidés.
onBeforeUnmount(reinitialiserDeclaration)
watch(() => declaration.reussite, () => (touche.value = false))

const choixWebhook = computed({
  get: () => (declaration.manuel ? 'manuel' : declaration.webhookId),
  set: (v) => (v === 'manuel' ? choisirLienManuel() : choisirWebhookEnregistre(v)),
})
// Choix par défaut, dès que la liste des webhooks enregistrés est connue : le premier, ou le lien collé s'il n'y en a aucun.
watchEffect(() => {
  if (!bibliotheque.webhooksCharges || declaration.webhookId !== null || declaration.manuel) return
  if (webhooks.value.length && cleOk.value) choisirWebhookEnregistre(webhooks.value[0].id)
  else choisirLienManuel()
})
</script>

<template>
  <section id="declaration-suivi" class="decl" aria-labelledby="declaration-suivi-titre">
    <h2 id="declaration-suivi-titre" class="state-h" tabindex="-1">Suivre un nouveau message</h2>

    <div class="vh" role="status" aria-live="polite" aria-atomic="true">{{ declaration.annonce }}</div>
    <div v-if="declaration.reussite" class="note ok" role="status">
      <span aria-hidden="true">✔</span><span>{{ declaration.reussite }}</span>
    </div>

    <!-- ───── Message trouvé : « C’est bien celui-ci ? » ───── -->
    <section v-if="declaration.phase === 'trouve' || (declaration.phase === 'enregistrement' && declaration.trouve)" class="sec" aria-labelledby="decl-trouve">
      <div class="note ok" role="status">
        <span aria-hidden="true">✔</span>
        <span><b>Message trouvé</b> <template v-if="genre">{{ genre }}, </template>posté par le webhook « {{ declaration.trouve.webhookNom }} ».</span>
      </div>
      <h3 id="decl-trouve" ref="titreTrouve" tabindex="-1" class="decl-h">C’est bien celui-ci ?</h3>
      <p class="hint"><b>Aperçu indicatif</b> : le rendu réel sur Discord peut légèrement varier. Comparez le contenu avec votre message.</p>
      <ApercuDiscord
        :texte="declaration.trouve.etat.content"
        :nom="declaration.trouve.identite.nom"
        :avatar-url="declaration.trouve.identite.avatar"
        :embeds="declaration.trouve.etat.embeds"
        :fichiers="declaration.trouve.piecesJointes"
        :horodatage="dateMessageDiscord(declaration.trouve.horodatage)"
        :modifie="!!declaration.trouve.modifieLe"
      />
      <NoteErreur :texte="declaration.note && !declaration.note.titre ? declaration.note.texte : ''" />
      <div class="row">
        <button type="button" class="btn" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && non()">Non, changer</button>
        <button type="button" class="btn pri" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && oui()">Oui, le suivre</button>
      </div>
      <p class="hint">« Oui, le suivre » ajoute « {{ declaration.nom.trim() }} » à votre liste. Le message n’est pas modifié sur Discord.</p>
    </section>

    <!-- ───── Formulaire ───── -->
    <form v-else class="sec" method="post" action="#/bibliotheque/suivis" novalidate @submit.prevent="lancer">
      <label class="l" for="suivi-nom">Nom (pour vous)</label>
      <input id="suivi-nom" v-model="declaration.nom" type="text" :maxlength="NOM_MAX" autocomplete="off" :aria-invalid="e.nom ? 'true' : undefined" :aria-describedby="e.nom ? 'suivi-nom-aide suivi-nom-er' : 'suivi-nom-aide'" />
      <NoteErreur id="suivi-nom-er" :texte="e.nom" />
      <p id="suivi-nom-aide" class="hint">Il n’apparaît que chez vous, pour vous y retrouver. Exemple : « Règlement ».</p>

      <p v-if="!cleOk" id="suivi-cle" class="note wa" role="note"><span aria-hidden="true">⚠</span><span>{{ MESSAGE_CLE_ABSENTE }}</span></p>

      <fieldset class="choix-webhook" :aria-describedby="e.webhook ? 'suivi-webhook-er' : undefined">
        <legend class="l">Quel webhook a posté ce message ?</legend>
        <label v-for="w in webhooks" :key="w.id" class="opt">
          <input v-model="choixWebhook" type="radio" name="suivi-webhook" :value="w.id" :disabled="!cleOk" />
          <span class="rd" aria-hidden="true"></span>
          <span><b>{{ w.name }}</b><small>Webhook enregistré · …{{ w.hint }}</small></span>
        </label>
        <label class="opt">
          <input v-model="choixWebhook" type="radio" name="suivi-webhook" value="manuel" :disabled="!cleOk" />
          <span class="rd" aria-hidden="true"></span>
          <span><b>Coller un lien à la main</b><small>Pour un webhook non enregistré</small></span>
        </label>
      </fieldset>
      <NoteErreur id="suivi-webhook-er" :texte="e.webhook" />

      <div v-if="declaration.manuel" class="paste">
        <label class="l" for="suivi-lien-webhook">Lien du webhook</label>
        <input
          id="suivi-lien-webhook" v-model="declaration.lienWebhook" type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"
          placeholder="https://discord.com/api/webhooks/…" :disabled="!cleOk"
          :aria-invalid="e.lienWebhook ? 'true' : undefined" :aria-describedby="e.lienWebhook ? 'suivi-lien-aide suivi-lien-er' : 'suivi-lien-aide'"
        />
        <NoteErreur id="suivi-lien-er" :texte="e.lienWebhook" />
        <p id="suivi-lien-aide" class="hint">Collez le lien du webhook qui a posté le message. Il est chiffré avant d’être gardé : seuls les quatre derniers caractères (« …a1b2 ») s’affichent ensuite.</p>
      </div>

      <p class="note wa">
        <span aria-hidden="true">⚠</span>
        <span><b>Une limite de Discord.</b> Un webhook ne peut suivre que <b>les messages qu’il a lui-même postés</b>. Un message écrit par une personne, par un bot ou par un autre webhook ne peut pas être suivi.</span>
      </p>

      <label class="l" for="suivi-message">Lien ou identifiant du message</label>
      <input
        id="suivi-message" v-model="declaration.saisie" type="text" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false"
        :aria-invalid="erreurSaisie ? 'true' : undefined" :aria-describedby="descriptionSaisie"
        @blur="touche = true"
      />
      <p id="suivi-message-aide" class="hint">Collez le lien copié depuis Discord, ou seulement l’identifiant du message (des chiffres).</p>
      <NoteErreur id="suivi-message-er" :texte="erreurSaisie" />
      <div v-if="analyse && analyse.ok" id="suivi-message-ok" class="note ok" role="status">
        <span aria-hidden="true">✔</span>
        <div v-if="analyse.type === 'lien'">
          <b>Lien reconnu.</b>
          <dl class="found">
            <dt>Message</dt><dd><span class="lnk">{{ finIdentifiant(analyse.messageId) }}</span></dd>
            <dt>Salon ou fil</dt><dd><span class="lnk">{{ finIdentifiant(analyse.salonId) }}</span> indiqué dans le lien : s’il s’agit d’un fil, le message sera cherché dedans.</dd>
          </dl>
        </div>
        <span v-else><b>Identifiant reconnu :</b> <span class="lnk">{{ finIdentifiant(analyse.messageId) }}</span>. Pas de fil indiqué.</span>
      </div>

      <template v-if="identifiantSeul">
        <label class="l" for="suivi-fil">Identifiant du fil (facultatif)</label>
        <input
          id="suivi-fil" v-model="declaration.fil" type="text" inputmode="numeric" autocomplete="off" placeholder="Seulement si le message est dans un fil"
          :aria-invalid="e.fil ? 'true' : undefined" :aria-describedby="e.fil ? 'suivi-fil-aide suivi-fil-er' : 'suivi-fil-aide'"
        />
        <NoteErreur id="suivi-fil-er" :texte="e.fil" />
        <p id="suivi-fil-aide" class="hint">Avec un lien, ce champ n’est pas nécessaire. Avec l’identifiant seul d’un message de fil ou de post de forum, indiquez aussi celui du fil.</p>
      </template>

      <AideLienMessage />

      <div v-if="declaration.note" :class="`note ${declaration.note.niveau}`" :role="declaration.note.role">
        <span aria-hidden="true">{{ declaration.note.icone }}</span>
        <span><b v-if="declaration.note.titre">{{ declaration.note.titre }}</b> {{ declaration.note.texte }}</span>
      </div>
      <template v-if="declaration.sansVerification">
        <p class="note wa"><span aria-hidden="true">⚠</span><span>Le site n’a pas pu demander ce message à Discord. Il sera suivi sans vérification : s’il n’a pas été posté par ce webhook, la modification échouera.</span></p>
        <button type="button" class="btn full" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && suivreSansVerification()">Suivre sans vérification</button>
      </template>

      <div v-if="plein" class="note wa" role="alert">
        <span aria-hidden="true">⚠</span>
        <span><b>{{ suivis.quota.used }} / {{ suivis.quota.max }} messages suivis.</b> {{ MESSAGE_QUOTA_PLEIN }}</span>
      </div>
      <div v-if="declaration.phase === 'verification'" class="note in" role="status">
        <span class="spin" aria-hidden="true"></span>
        <span><b>Vérification en cours…</b> Nous demandons le message à Discord. Cela prend quelques secondes.</span>
      </div>
      <button type="submit" class="btn pri full grand" :aria-disabled="bloque ? 'true' : undefined" :aria-describedby="plein ? 'suivi-quota-aide' : undefined">Vérifier le message</button>
      <p v-if="plein" id="suivi-quota-aide" class="hint">Le bouton se réactive dès qu’une place se libère.</p>
    </form>
  </section>
</template>
