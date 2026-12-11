<script setup>
// Écran « Éditeur de message » : onglets Éditer/Aperçu (mobile), deux colonnes (≥ 768 px), sommaire (≥ 1 200 px).
// Les deux colonnes restent dans le DOM : le CSS (mise-en-page.css) n'affiche que la bonne, donc la saisie
// est conservée quand on change d'onglet. Les sections suivantes (embeds, fichiers, comptes…) viendront plus tard.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { estVide, message, reinitialiser } from '../state/message.js'
import { demarrerSauvegarde, effacerBrouillon, restaurerBrouillon, stockageDisponible } from '../state/brouillon.js'
import BarreOutils from './BarreOutils.vue'
import ApercuDiscord from './ApercuDiscord.vue'
import ConfirmeNouveau from './ConfirmeNouveau.vue'

const zoneTexte = ref(null)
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

onMounted(() => {
  stockageOk.value = stockageDisponible()
  if (stockageOk.value) {
    enregistre.value = restaurerBrouillon()
    arreter = demarrerSauvegarde({ onEnregistre: (ok) => (enregistre.value = ok) })
  }
})
onBeforeUnmount(() => arreter && arreter())

// ── Nouveau message ──
const confirmation = ref(false)
const boutonNouveau = ref(null)

function nouveau() {
  if (estVide()) return // rien à perdre : pas de confirmation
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

// ── Compteurs ──
const nbContenu = computed(() => compter(message.content))
const nbNom = computed(() => compter(message.username))
const contenuTrop = computed(() => nbContenu.value > LIMITES.contenu)
const nomTrop = computed(() => nbNom.value > LIMITES.nomMax)
const pct = computed(() => Math.min(100, Math.round((nbContenu.value / LIMITES.contenu) * 100)))
const fmt = (n) => n.toLocaleString('fr-FR')
const texteCompteur = (n, max, trop) => `${trop ? '✖ ' : ''}${fmt(n)} / ${fmt(max)}`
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
        :aria-controls="o.id === 'edition' ? 'editeur' : 'apercu'"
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
      <a href="#apercu" @click="aller($event, 'apercu')">Aperçu et envoi</a>
    </nav>

    <div class="col-ed" id="editeur" role="region" aria-label="Éditeur du message">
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
          aria-describedby="aide-lien"
        />
        <p id="aide-lien" class="hint">
          Collez le lien du webhook de votre salon. Pour votre sécurité, le lien n’est pas mémorisé : il contient un jeton secret.
        </p>
      </section>

      <section id="s2" class="sec" aria-labelledby="t-s2">
        <h2 id="t-s2">2. Nom et avatar du message</h2>
        <label class="l" for="nom">Nom affiché <span class="hint">(facultatif)</span></label>
        <input
          id="nom"
          v-model="message.username"
          type="text"
          autocomplete="off"
          :aria-invalid="nomTrop ? 'true' : 'false'"
          aria-describedby="cnt-nom"
        />
        <p id="cnt-nom" class="cnt" :class="{ over: nomTrop }">
          {{ texteCompteur(nbNom, LIMITES.nomMax, nomTrop) }}
        </p>
        <label class="l" for="avatar">Adresse de l’avatar <span class="hint">(facultatif)</span></label>
        <input
          id="avatar"
          v-model="message.avatar_url"
          type="url"
          inputmode="url"
          autocomplete="off"
          spellcheck="false"
          placeholder="https://…"
        />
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
    </div>

    <aside class="pv" id="apercu" aria-label="Aperçu et envoi">
      <div class="pv-body">
        <h2>Aperçu</h2>
        <ApercuDiscord :texte="message.content" :nom="message.username" :avatar-url="message.avatar_url" />
      </div>
      <div class="sendbox">
        <div class="lim" :class="{ over: contenuTrop }">
          <div class="r"><span>Texte</span><span class="cnt">{{ texteCompteur(nbContenu, LIMITES.contenu, contenuTrop) }}</span></div>
          <div class="t"><i :style="{ '--p': pct }"></i></div>
        </div>
        <button type="button" class="btn pri full" aria-disabled="true" aria-describedby="why-envoi">Vérifier et envoyer ›</button>
        <p id="why-envoi" class="hint">L’envoi sera disponible dans une prochaine version.</p>
      </div>
    </aside>
  </div>

  <div class="bar">
    <div class="cnt" :class="{ over: contenuTrop }">
      <span>Texte</span><span>{{ texteCompteur(nbContenu, LIMITES.contenu, contenuTrop) }}</span>
    </div>
    <button type="button" class="btn pri full" aria-disabled="true" aria-describedby="why-envoi-bar">Vérifier et envoyer ›</button>
    <p id="why-envoi-bar" class="vh">L’envoi sera disponible dans une prochaine version.</p>
  </div>

  <ConfirmeNouveau v-if="confirmation" @annuler="fermer" @confirmer="effacer" />
</template>
