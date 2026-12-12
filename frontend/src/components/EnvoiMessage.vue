<script setup>
// Écran « Envoyer le message » (#/envoi) : récapitulatif, compteurs, résultat de l'envoi.
// Les options d'envoi (silencieux, liens, fil, forum, protection) sont celles de l'éditeur. Le lien n'est montré que tronqué.
import { computed, nextTick, onMounted, ref } from 'vue'
import { message, reinitialiser } from '../state/message.js'
import { effacerBrouillon } from '../state/brouillon.js'
import { identite, raison, webhook } from '../state/webhook.js'
import { fichiers } from '../state/fichiers.js'
import { formaterTaille, libelleNombre } from '../discord/fichiers.js'
import { compteurs } from '../state/compteurs.js'
import { envoi, envoyer, reinitialiserEnvoi } from '../state/envoi.js'
import { aller } from '../state/route.js'
import { lienTronque } from '../discord/webhook.js'
import { compte } from '../state/compte.js'
import { destination, lienEnvoi } from '../state/destination.js'
import { bibliotheque, enregistrerWebhookCollé } from '../state/bibliotheque.js'
import ChoixWebhook from './ChoixWebhook.vue'
import Compteurs from './Compteurs.vue'
import Pastille from './Pastille.vue'
import OptionsEnvoi from './OptionsEnvoi.vue'
import ConfirmeNouveau from './ConfirmeNouveau.vue'
import { contientMentionGenerale } from '../discord/assistants.js'
import { suivreHauteurBarre } from '../reserveBarre.js'

const confirmation = ref(false)
const barre = ref(null)
suivreHauteurBarre(barre)
const boutonNouveau = ref(null)
const zoneResultat = ref(null)
const bandeauResultat = ref(null)
const tronque = computed(() => lienTronque(lienEnvoi.value) || (destination.mode === 'enregistre' && destination.indice ? '…' + destination.indice : ''))
const connecte = computed(() => compte.statut === 'connecte')
const avertirTous = computed(() => contientMentionGenerale(message.content))
const enCours = computed(() => envoi.etat === 'envoi')
const envoye = computed(() => envoi.etat === 'ok')

onMounted(() => {
  bibliotheque.noteWebhook = null
  reinitialiserEnvoi()
})

async function lancer() {
  if (enCours.value || envoye.value || raison.value) return
  const res = await envoyer()
  // Case « Enregistrer ce webhook » : seulement après un envoi réussi, et sans jamais toucher à son résultat.
  if (res && res.ok) await enregistrerWebhookCollé()
  await nextTick()
  // Envoi réussi : le bouton « Envoyer » disparaît, le focus passe au bandeau (role=status), lu dès l'arrivée du focus.
  // En cas d'erreur, le focus reste sur le bouton (toujours présent).
  if (envoye.value) bandeauResultat.value?.focus()
  zoneResultat.value?.scrollIntoView?.({ block: 'nearest' })
}

function fermer() {
  confirmation.value = false
  nextTick(() => boutonNouveau.value?.focus())
}
function effacer() {
  reinitialiser()
  effacerBrouillon()
  reinitialiserEnvoi()
  confirmation.value = false
  aller('editeur')
}
</script>

<template>
  <div class="page-envoi">
    <section class="sec" aria-labelledby="t-recap">
      <h2 id="t-recap">Prêt à envoyer</h2>
      <div class="id">
        <Pastille :url="identite.avatar" :nom="identite.nom" :taille="48" />
        <div>
          <b>{{ identite.nom }}</b>
          <div class="hint">
            {{ identite.nomPerso || identite.avatarPerso ? 'Nom et avatar choisis pour ce message' : 'Nom et avatar du webhook' }} · lien {{ tronque }}
          </div>
        </div>
      </div>
      <p class="recap">{{ libelleNombre(fichiers.liste.length) }}</p>
      <Compteurs :limites="compteurs" variante="box" />
      <p v-if="!raison" class="note ok">
        <span aria-hidden="true">✔</span>
        <span>Tout est dans les limites de Discord. Le format du lien est valide.</span>
      </p>
      <div id="envoi-note-protection">
        <p v-if="message.proteger" class="note in">
          <span aria-hidden="true">ℹ</span>
          <span>Protection des notifications activée : @everyone, @here et les mentions ne préviendront personne.</span>
        </p>
        <p v-else class="note wa">
          <span aria-hidden="true">⚠</span>
          <span>Protection des notifications désactivée : les mentions préviendront les personnes concernées.</span>
        </p>
      </div>
      <a class="btn full" href="#/editeur">‹ Modifier le message</a>
    </section>

    <ChoixWebhook v-if="connecte" prefixe="envoi" titre="Où envoyer ?" />

    <OptionsEnvoi variante="envoi" />

    <section v-if="fichiers.liste.length" class="sec" aria-labelledby="t-fic">
      <h2 id="t-fic">Fichier{{ fichiers.liste.length > 1 ? 's' : '' }} à joindre</h2>
      <ul class="liste-fichiers liste-envoi">
        <li v-for="f in fichiers.liste" :key="f.id"><span aria-hidden="true">{{ f.url ? '📷' : '📎' }}</span> {{ f.nom }} · {{ formaterTaille(f.taille) }}</li>
      </ul>
      <p class="note in">
        <span aria-hidden="true">ℹ</span>
        <span>{{ fichiers.liste.length > 1 ? 'Ils partent' : 'Il part' }} <b>directement vers Discord</b> et {{ fichiers.liste.length > 1 ? 'ne sont pas stockés' : 'n’est pas stocké' }} chez nous. Les fichiers ne sont pas enregistrés avec le message : il faudra les rajouter la prochaine fois.</span>
      </p>
    </section>

    <section ref="zoneResultat" class="sec" aria-labelledby="t-res" :hidden="!envoi.resultat">
      <h2 id="t-res" class="vh">Résultat de l’envoi</h2>
      <p
        v-if="envoi.resultat"
        ref="bandeauResultat"
        tabindex="-1"
        class="note"
        :class="envoi.resultat.niveau"
        :role="envoi.resultat.role"
      >
        <span aria-hidden="true">{{ envoi.resultat.icone }}</span>
        <span><b>{{ envoi.resultat.titre }}</b>{{ envoi.resultat.texte ? ' ' + envoi.resultat.texte : '' }}</span>
      </p>
      <p v-if="envoi.resultat && bibliotheque.noteWebhook" class="note" :class="bibliotheque.noteWebhook.niveau" role="status">
        <span aria-hidden="true">{{ bibliotheque.noteWebhook.niveau === 'ok' ? '✔' : bibliotheque.noteWebhook.niveau === 'wa' ? '⚠' : 'ℹ' }}</span>
        <span>{{ bibliotheque.noteWebhook.texte }}</span>
      </p>
      <button v-if="envoi.resultat && envoi.resultat.reessayer" type="button" class="btn full" @click="lancer">↻ Réessayer</button>
      <div v-if="envoye" class="acts">
        <button ref="boutonNouveau" type="button" class="btn" @click="confirmation = true">＋ Nouveau message</button>
        <a class="btn" href="#/editeur">Retour à l’éditeur</a>
      </div>
    </section>
  </div>

  <div v-if="!envoye" ref="barre" class="bar bar-envoi">
    <button
      type="button"
      class="btn pri full"
      :aria-disabled="enCours || raison ? 'true' : 'false'"
      :aria-describedby="raison ? 'envoi-raison' : undefined"
      @click="lancer"
    >
      {{ enCours ? 'Envoi…' : 'Envoyer le message ›' }}
    </button>
    <div id="envoi-raison" role="status" aria-live="polite" aria-atomic="true">
      <p v-if="raison" class="why">{{ raison }}</p>
    </div>
  </div>

  <ConfirmeNouveau v-if="confirmation" :fichiers="fichiers.liste.length" @annuler="fermer" @confirmer="effacer" />
</template>
