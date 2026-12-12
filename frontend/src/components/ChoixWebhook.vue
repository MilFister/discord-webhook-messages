<script setup>
// « Où envoyer ? » : webhooks enregistrés du compte (boutons radio) et « Coller un lien à la main » (maquette envoi-mobile.html).
// Sans compte, ou sans webhook enregistré : seul le champ du lien est proposé, comme avant (v0.4).
// Le lien complet d'un webhook enregistré n'apparaît jamais ici : seuls le nom et « …a1b2 » (architecture §17.10.6).
// `prefixe` distingue les identifiants quand le bloc est affiché sur deux écrans à la fois (éditeur et envoi) ; vide = éditeur.
import { computed } from 'vue'
import { analyserLien, lienTronque, messageVerification } from '../discord/webhook.js'
import { bibliotheque } from '../state/bibliotheque.js'
import { compte, MESSAGE_WEBHOOKS_INDISPONIBLES } from '../state/compte.js'
import { choisirEnregistre, choisirManuel, destination } from '../state/destination.js'
import { message } from '../state/message.js'
import { verifierMaintenant, webhook } from '../state/webhook.js'
import { lienEnvoi } from '../state/destination.js'
import NoteErreur from './NoteErreur.vue'
import Pastille from './Pastille.vue'

const props = defineProps({ prefixe: { type: String, default: '' }, titre: { type: String, default: '1. Où envoyer ?' } })
const id = (n) => (props.prefixe ? `${props.prefixe}-${n}` : n)

const connecte = computed(() => compte.statut === 'connecte')
const avecListe = computed(() => connecte.value && bibliotheque.webhooks.length > 0)
const indisponibles = computed(() => !compte.webhooksDisponibles)
const manuel = computed(() => destination.mode === 'manuel')
const peutEnregistrer = computed(() => connecte.value && compte.webhooksDisponibles && manuel.value)

const lien = computed(() => analyserLien(lienEnvoi.value))
const lienFaux = computed(() => webhook.statut === 'format')
const tronque = computed(() => lienTronque(lien.value))
const messageLien = computed(() => messageVerification(webhook.statut, webhook.attente, webhook.nom))
const niveauLien = computed(
  () => ({ format: 'er', verification: 'in', attente: 'in', ok: 'ok', supprime: 'er', limite: 'wa', reseau: 'er' })[webhook.statut],
)
const iconeLien = computed(() => ({ er: '✖', in: 'ℹ', ok: '✔', wa: '⚠' })[niveauLien.value])

function choisir(w) {
  choisirEnregistre(w)
}
</script>

<template>
  <section :id="prefixe ? undefined : 's1'" class="sec" :aria-labelledby="id('t-s1')">
    <h2 :id="id('t-s1')">{{ titre }}</h2>

    <fieldset v-if="avecListe" class="choix-webhook">
      <legend class="vh">Destination du message</legend>
      <p v-if="indisponibles" :id="id('webhooks-indispo')" class="note wa" role="note">
        <span aria-hidden="true">⚠</span><span>{{ MESSAGE_WEBHOOKS_INDISPONIBLES }}</span>
      </p>
      <label v-for="w in bibliotheque.webhooks" :key="w.id" class="opt">
        <input
          type="radio"
          :name="id('destination')"
          :checked="destination.mode === 'enregistre' && destination.webhookId === w.id"
          :disabled="indisponibles"
          :aria-describedby="indisponibles ? id('webhooks-indispo') : undefined"
          @change="choisir(w)"
        />
        <span class="rd" aria-hidden="true"></span>
        <span>
          <b>{{ w.name }}</b>
          <small>Webhook enregistré · …{{ w.hint }}</small>
        </span>
      </label>
      <label class="opt">
        <input type="radio" :name="id('destination')" :checked="manuel" @change="choisirManuel" />
        <span class="rd" aria-hidden="true"></span>
        <span>
          <b>Coller un lien à la main</b>
          <small>Pour un autre salon, sans l’enregistrer</small>
        </span>
      </label>
      <p v-if="destination.chargement" class="hint" role="status">Récupération du lien du webhook…</p>
      <NoteErreur :texte="destination.erreur" />
    </fieldset>

    <template v-if="manuel">
      <label class="l" :for="id('lien')">Lien du webhook</label>
      <input
        :id="id('lien')"
        v-model="message.webhookUrl"
        type="url"
        inputmode="url"
        autocomplete="off"
        autocapitalize="off"
        spellcheck="false"
        placeholder="https://discord.com/api/webhooks/…"
        :aria-invalid="lienFaux ? 'true' : 'false'"
        :aria-describedby="`${id('aide-lien')} ${id('lien-etat')}`"
      />
      <p :id="id('aide-lien')" class="hint">
        Collez le lien du webhook de votre salon. Pour votre sécurité, le lien n’est pas mémorisé : il contient un jeton secret.
      </p>
      <label v-if="peutEnregistrer" class="chk">
        <input v-model="destination.enregistrer" type="checkbox" />
        <span>
          Enregistrer ce webhook dans mes webhooks
          <small>Le lien est chiffré et ne s’affiche jamais en entier. Il est enregistré après un envoi réussi.</small>
        </span>
      </label>
    </template>
    <p v-else :id="id('aide-lien')" class="hint">Le lien complet reste dans la mémoire de cette page : il n’est jamais affiché ni enregistré sur l’appareil.</p>

    <div :id="id('lien-etat')" aria-live="polite" aria-atomic="true">
      <p v-if="niveauLien" class="note" :class="niveauLien">
        <span aria-hidden="true">{{ iconeLien }}</span>
        <span><b>{{ messageLien.titre }}</b>{{ messageLien.texte ? ' ' + messageLien.texte : '' }}</span>
      </p>
    </div>
    <div v-if="lien.ok && webhook.statut === 'ok'" class="id">
      <Pastille :url="webhook.avatar" :nom="webhook.nom" :taille="48" />
      <div>
        <b>{{ webhook.nom }}</b>
        <div class="hint">Nom et avatar du webhook · lien {{ tronque }}</div>
      </div>
    </div>
    <button
      v-if="lien.ok"
      type="button"
      class="btn full"
      :aria-disabled="webhook.statut === 'verification' ? 'true' : 'false'"
      @click="webhook.statut !== 'verification' && verifierMaintenant()"
    >
      Vérifier le lien
    </button>
  </section>
</template>
