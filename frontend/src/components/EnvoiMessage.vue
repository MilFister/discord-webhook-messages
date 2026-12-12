<script setup>
// Écran « Envoyer le message » (#/envoi) : récapitulatif, compteurs, résultat de l'envoi.
// Les options d'envoi et les fichiers viendront au lot 4. Le lien n'est montré que tronqué.
import { computed, nextTick, onMounted, ref } from 'vue'
import { message, reinitialiser } from '../state/message.js'
import { effacerBrouillon } from '../state/brouillon.js'
import { identite, raison, webhook } from '../state/webhook.js'
import { compteurs } from '../state/compteurs.js'
import { envoi, envoyer, reinitialiserEnvoi } from '../state/envoi.js'
import { aller } from '../state/route.js'
import { lienTronque } from '../discord/webhook.js'
import Compteurs from './Compteurs.vue'
import Pastille from './Pastille.vue'
import ConfirmeNouveau from './ConfirmeNouveau.vue'
import { contientMentionGenerale } from '../discord/assistants.js'
import { suivreHauteurBarre } from '../reserveBarre.js'

const confirmation = ref(false)
const barre = ref(null)
suivreHauteurBarre(barre)
const boutonNouveau = ref(null)
const zoneResultat = ref(null)
const bandeauResultat = ref(null)
const tronque = computed(() => lienTronque(message.webhookUrl))
const avertirTous = computed(() => contientMentionGenerale(message.content))
const enCours = computed(() => envoi.etat === 'envoi')
const envoye = computed(() => envoi.etat === 'ok')

onMounted(reinitialiserEnvoi)

async function lancer() {
  if (enCours.value || envoye.value || raison.value) return
  await envoyer()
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
      <Compteurs :limites="compteurs" variante="box" />
      <p class="note ok">
        <span aria-hidden="true">✔</span>
        <span>Tout est dans les limites de Discord. Le format du lien est valide.</span>
      </p>
      <p v-if="message.proteger" class="note in">
        <span aria-hidden="true">ℹ</span>
        <span>Protection des notifications activée : @everyone, @here et les mentions ne préviendront personne.</span>
      </p>
      <p v-else class="note wa">
        <span aria-hidden="true">⚠</span>
        <span>Protection des notifications désactivée : les mentions préviendront les personnes concernées{{ avertirTous ? ', et @everyone ou @here préviendra tout le salon' : '' }}.</span>
      </p>
      <a class="btn full" href="#/editeur">‹ Modifier le message</a>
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
      :aria-disabled="enCours ? 'true' : 'false'"
      @click="lancer"
    >
      {{ enCours ? 'Envoi…' : 'Envoyer le message ›' }}
    </button>
  </div>

  <ConfirmeNouveau v-if="confirmation" @annuler="fermer" @confirmer="effacer" />
</template>
