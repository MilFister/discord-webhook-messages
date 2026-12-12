<script setup>
// Écran « Éditeur de message » : onglets Éditer/Aperçu (mobile), deux colonnes (≥ 768 px), sommaire (≥ 1 200 px).
// Les deux colonnes restent dans le DOM : le CSS (mise-en-page.css) n'affiche que la bonne, donc la saisie
// est conservée quand on change d'onglet. Les sections suivantes (comptes…) viendront plus tard.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { estVide, message, reinitialiser } from '../state/message.js'
import { analyserLien, lienTronque, messageVerification, validerAvatar, validerNom } from '../discord/webhook.js'
import { identite, raison, verifierMaintenant, webhook } from '../state/webhook.js'
import { compteurs } from '../state/compteurs.js'
import { aller as allerEcran } from '../state/route.js'
import Compteurs from './Compteurs.vue'
import Pastille from './Pastille.vue'
import { demarrerSauvegarde, effacerBrouillon, restaurerBrouillon, stockageDisponible } from '../state/brouillon.js'
import BarreOutils from './BarreOutils.vue'
import ApercuDiscord from './ApercuDiscord.vue'
import ConfirmeNouveau from './ConfirmeNouveau.vue'
import AssistantsEditeur from './AssistantsEditeur.vue'
import EmbedsEditeur from './EmbedsEditeur.vue'
import FichiersEditeur from './FichiersEditeur.vue'
import OptionsEnvoi from './OptionsEnvoi.vue'
import { fichiers } from '../state/fichiers.js'
import { suivreHauteurBarre } from '../reserveBarre.js'

const zoneTexte = ref(null)
const barre = ref(null)
suivreHauteurBarre(barre)
const onglet = ref('edition')
const onglets = [
  { id: 'edition', libelle: '✏️ Éditer' },
  { id: 'apercu', libelle: '👁 Aperçu' },
]
const refsOnglets = {} // non réactif : simple accès aux boutons

function choisirOnglet(id, focus = false) {
  onglet.value = id
  if (focus) nextTick(() => refsOnglets[id]?.focus())
}
function ongletClavier(e) {
  const i = onglets.findIndex((o) => o.id === onglet.value)
  let n = null
  if (e.key === 'ArrowRight') n = (i + 1) % onglets.length
  else if (e.key === 'ArrowLeft') n = (i - 1 + onglets.length) % onglets.length
  else if (e.key === 'Home') n = 0
  else if (e.key === 'End') n = onglets.length - 1
  if (n === null) return
  e.preventDefault()
  choisirOnglet(onglets[n].id, true)
}

// Les ancres (sommaire, liens d'évitement) ne touchent pas au hash : il est réservé au routage (#/…).
function aller(e, id) {
  e.preventDefault()
  if (id === 'apercu') onglet.value = 'apercu'
  else onglet.value = 'edition'
  nextTick(() => {
    const cible = document.getElementById(id)
    if (!cible) return
    cible.setAttribute('tabindex', '-1')
    cible.scrollIntoView?.()
    cible.focus({ preventScroll: true })
  })
}

// ── Brouillon sur l'appareil ──
const stockageOk = ref(true)
const enregistre = ref(false)
let arreter = null

// Sous 768 px, les deux zones sont les panneaux des onglets ; au-delà, les onglets sont masqués : simples régions.
const requeteLarge = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 768px)') : null
const large = ref(requeteLarge ? requeteLarge.matches : true)
const surChangementLargeur = (e) => (large.value = e.matches)

onMounted(() => {
  requeteLarge?.addEventListener('change', surChangementLargeur)
  stockageOk.value = stockageDisponible()
  if (stockageOk.value) {
    enregistre.value = restaurerBrouillon()
    arreter = demarrerSauvegarde({ onEnregistre: (ok) => (enregistre.value = ok) })
  }
})
onBeforeUnmount(() => {
  requeteLarge?.removeEventListener('change', surChangementLargeur)
  if (arreter) arreter()
})

// ── Nouveau message ──
const confirmation = ref(false)
const boutonNouveau = ref(null)

function nouveau() {
  if (estVide() && fichiers.liste.length === 0) {
    // rien à perdre : pas de confirmation, mais le lien du webhook et sa vérification sont quand même vidés
    reinitialiser()
    nextTick(() => zoneTexte.value?.focus())
    return
  }
  confirmation.value = true
}
function fermer() {
  confirmation.value = false
  nextTick(() => boutonNouveau.value?.focus())
}
function effacer() {
  reinitialiser()
  effacerBrouillon()
  enregistre.value = false
  fermer()
}

// ── Compteurs et règles d'envoi ──
const nbContenu = computed(() => compter(message.content))
const nbNom = computed(() => compter(message.username.trim()))
const contenuTrop = computed(() => nbContenu.value > LIMITES.contenu)
const nomTrop = computed(() => nbNom.value > LIMITES.nomMax)
const fmt = (n) => n.toLocaleString('fr-FR')
const texteCompteur = (n, max, trop) => `${trop ? '✖ ' : ''}${fmt(n)} / ${fmt(max)}`

// ── Lien du webhook ──
const lien = computed(() => analyserLien(message.webhookUrl))
const lienFaux = computed(() => webhook.statut === 'format')
const lienTronqueAffiche = computed(() => lienTronque(lien.value))
const messageLien = computed(() => messageVerification(webhook.statut, webhook.attente, webhook.nom))
const niveauLien = computed(
  () => ({ format: 'er', verification: 'in', attente: 'in', ok: 'ok', supprime: 'er', limite: 'wa', reseau: 'er' })[webhook.statut],
)
const iconeLien = computed(() => ({ er: '✖', in: 'ℹ', ok: '✔', wa: '⚠' })[niveauLien.value])

// ── Nom et avatar personnalisés ──
const verifNom = computed(() => validerNom(message.username))
const verifAvatar = computed(() => validerAvatar(message.avatar_url))
function reprendre() {
  message.username = ''
  message.avatar_url = ''
}

// ── Bouton principal ──
function verifierEtEnvoyer() {
  if (raison.value) return
  allerEcran('envoi')
}
</script>

<template>
  <div class="layout has-rail" :data-onglet="onglet">
    <div class="tabs mode span" role="tablist" aria-label="Affichage">
      <button
        v-for="o in onglets"
        :key="o.id"
        :id="'onglet-' + o.id"
        :ref="(el) => (refsOnglets[o.id] = el)"
        type="button"
        role="tab"
        :aria-selected="onglet === o.id ? 'true' : 'false'"
        :aria-controls="large ? undefined : o.id === 'edition' ? 'editeur' : 'apercu'"
        :tabindex="onglet === o.id ? 0 : -1"
        @click="choisirOnglet(o.id)"
        @keydown="ongletClavier"
      >
        {{ o.libelle }}
      </button>
    </div>

    <nav class="rail" aria-label="Sommaire de l’éditeur">
      <h2>Sommaire</h2>
      <a href="#s1" @click="aller($event, 's1')">1. Où envoyer ?</a>
      <a href="#s2" @click="aller($event, 's2')">2. Nom et avatar</a>
      <a href="#s3" @click="aller($event, 's3')">3. Texte</a>
      <a href="#s4" @click="aller($event, 's4')">4. Assistants</a>
      <a href="#s5" @click="aller($event, 's5')">5. Embeds</a>
      <a href="#s6" @click="aller($event, 's6')">6. Fichiers</a>
      <a href="#s7" @click="aller($event, 's7')">7. Options d’envoi</a>
      <a href="#apercu" @click="aller($event, 'apercu')">Aperçu et envoi</a>
    </nav>

    <div class="col-ed" id="editeur"
      :role="large ? 'region' : 'tabpanel'"
      :aria-label="large ? 'Éditeur du message' : undefined"
      :aria-labelledby="large ? undefined : 'onglet-edition'">
      <div class="sec">
        <div class="row">
          <button ref="boutonNouveau" type="button" class="btn" @click="nouveau">＋ Nouveau message</button>
        </div>
        <p v-if="!stockageOk" class="note wa" role="status">
          <span aria-hidden="true">⚠</span>
          <span>Brouillon indisponible : ce navigateur refuse d’enregistrer sur l’appareil (navigation privée ?). Vous pouvez écrire quand même, mais rien ne sera gardé si vous fermez la page.</span>
        </p>
        <p v-else class="hint" role="status">
          <template v-if="enregistre">💾 Brouillon enregistré sur cet appareil</template>
        </p>
      </div>

      <section id="s1" class="sec" aria-labelledby="t-s1">
        <h2 id="t-s1">1. Où envoyer ?</h2>
        <label class="l" for="lien">Lien du webhook</label>
        <input
          id="lien"
          v-model="message.webhookUrl"
          type="url"
          inputmode="url"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="https://discord.com/api/webhooks/…"
          :aria-invalid="lienFaux ? 'true' : 'false'"
          aria-describedby="aide-lien lien-etat"
        />
        <p id="aide-lien" class="hint">
          Collez le lien du webhook de votre salon. Pour votre sécurité, le lien n’est pas mémorisé : il contient un jeton secret.
        </p>
        <div id="lien-etat" aria-live="polite" aria-atomic="true">
          <p v-if="niveauLien" class="note" :class="niveauLien">
            <span aria-hidden="true">{{ iconeLien }}</span>
            <span><b>{{ messageLien.titre }}</b>{{ messageLien.texte ? ' ' + messageLien.texte : '' }}</span>
          </p>
        </div>
        <div v-if="lien.ok && webhook.statut === 'ok'" class="id">
          <Pastille :url="webhook.avatar" :nom="webhook.nom" :taille="48" />
          <div>
            <b>{{ webhook.nom }}</b>
            <div class="hint">Nom et avatar du webhook · lien {{ lienTronqueAffiche }}</div>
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

      <section id="s2" class="sec" aria-labelledby="t-s2">
        <h2 id="t-s2">2. Nom et avatar du message</h2>
        <p class="hint">Facultatif. Sans réglage, Discord affiche le nom et l’avatar du webhook.</p>
        <div class="id">
          <Pastille :url="identite.avatar" :nom="identite.nom" :taille="48" />
          <div>
            <b>{{ identite.nom }}</b>
            <div class="hint">Tel que le message apparaîtra</div>
          </div>
        </div>
        <label class="l" for="nom">Nom affiché <span class="hint">(facultatif)</span></label>
        <input
          id="nom"
          v-model="message.username"
          type="text"
          autocomplete="off"
          :aria-invalid="verifNom.ok ? 'false' : 'true'"
          aria-describedby="cnt-nom err-nom"
        />
        <p id="cnt-nom" class="cnt" :class="{ over: nomTrop }">
          {{ texteCompteur(nbNom, LIMITES.nomMax, nomTrop) }}
        </p>
        <p v-if="!verifNom.ok" id="err-nom" class="note er"><span aria-hidden="true">✖</span><span>{{ verifNom.erreur }}</span></p>
        <label class="l" for="avatar">Avatar (adresse d’une image) <span class="hint">(facultatif)</span></label>
        <input
          id="avatar"
          v-model="message.avatar_url"
          type="url"
          inputmode="url"
          autocomplete="off"
          autocapitalize="off"
          spellcheck="false"
          placeholder="https://…"
          :aria-invalid="verifAvatar.ok ? 'false' : 'true'"
          aria-describedby="err-avatar"
        />
        <p v-if="!verifAvatar.ok" id="err-avatar" class="note er"><span aria-hidden="true">✖</span><span>{{ verifAvatar.erreur }}</span></p>
        <button type="button" class="btn full" @click="reprendre">↺ Reprendre le nom et l’avatar du webhook</button>
      </section>

      <section id="s3" class="sec" aria-labelledby="t-s3">
        <h2 id="t-s3">
          3. Texte du message
        </h2>
        <label class="l" for="texte">Texte du message</label>
        <BarreOutils :cible="() => zoneTexte" id="tb-texte" />
        <textarea
          id="texte"
          ref="zoneTexte"
          v-model="message.content"
          rows="6"
          :aria-invalid="contenuTrop ? 'true' : 'false'"
          aria-describedby="cnt-texte"
        ></textarea>
        <p class="hint">Les boutons ajoutent la mise en forme pour vous : vous n’avez rien à écrire à la main.</p>
        <p id="cnt-texte" class="cnt" :class="{ over: contenuTrop }">
          {{ texteCompteur(nbContenu, LIMITES.contenu, contenuTrop) }}
        </p>
      </section>

      <AssistantsEditeur :cible="() => zoneTexte" />

      <EmbedsEditeur />

      <FichiersEditeur />

      <OptionsEnvoi variante="editeur" />
    </div>

    <aside class="pv" id="apercu"
      :role="large ? 'region' : 'tabpanel'"
      :aria-label="large ? 'Aperçu et envoi' : undefined"
      :aria-labelledby="large ? undefined : 'onglet-apercu'">
      <div class="pv-body" tabindex="0" role="region" aria-label="Aperçu du message, zone défilante">
        <h2>Aperçu</h2>
        <ApercuDiscord :texte="message.content" :nom="identite.nom" :avatar-url="identite.avatar" :embeds="message.embeds" :fichiers="fichiers.liste" />
      </div>
      <div class="sendbox">
        <Compteurs :limites="compteurs" variante="box" />
        <button
          type="button"
          class="btn pri full"
          :aria-disabled="raison ? 'true' : 'false'"
          :aria-describedby="raison ? 'why-envoi' : undefined"
          @click="verifierEtEnvoyer"
        >
          Vérifier et envoyer ›
        </button>
        <div id="why-envoi" role="status" aria-live="polite" aria-atomic="true">
          <p v-if="raison" class="why">{{ raison }}</p>
        </div>
      </div>
    </aside>
  </div>

  <div ref="barre" class="bar">
    <Compteurs :limites="compteurs" variante="bar" />
    <button
      type="button"
      class="btn pri full"
      :aria-disabled="raison ? 'true' : 'false'"
      :aria-describedby="raison ? 'why-envoi-bar' : undefined"
      @click="verifierEtEnvoyer"
    >
      Vérifier et envoyer ›
    </button>
    <div id="why-envoi-bar" role="status" aria-live="polite" aria-atomic="true">
      <p v-if="raison" class="why">{{ raison }}</p>
    </div>
  </div>

  <ConfirmeNouveau v-if="confirmation" :fichiers="fichiers.liste.length" @annuler="fermer" @confirmer="effacer" />
</template>
