<script setup>
// Écran de modification d'un message suivi (maquettes modification-mobile.html et modification-ordinateur.html,
// architecture §18.8.3 et §18.8.4). Le contenu actuel est relu depuis Discord ; on ne peut que le MODIFIER : il n'y a ici
// ni « Envoyer », ni « Renvoyer », ni « Dupliquer » vers un envoi, ni suppression sur Discord, ni option de notification.
// ÉTAT SÉPARÉ : cet écran n'utilise jamais le message, le brouillon ni les fichiers de l'éditeur normal.
// SÉCURITÉ : tout ce qui vient de Discord (nom, textes, pièces jointes) est rendu comme du texte ; nom et avatar sont en
// lecture seule (jamais de v-model dessus) ; le lien du webhook n'est jamais ici.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { compter, LIMITES } from '../discord/limits.js'
import { totalCaracteres } from '../discord/embeds.js'
import { finIdentifiant } from '../discord/lienMessage.js'
import { compte } from '../state/compte.js'
import { dateMessageDiscord } from '../state/formatBibliotheque.js'
import {
  aDesModifications, annulerConfirmation, confirmerModification, continuerAModifier, demanderEnregistrement, edition, etatSuivi,
  fermerSuivi, listerMessagesEnregistres, partirDeVide, partirDuMessageEnregistre, raisonBlocage, rechargerSuivi,
} from '../state/modificationSuivi.js'
import { aller, definirGardeSortie, retirerGardeSortie, sortieRetenue } from '../state/route.js'
import { suivreHauteurBarre } from '../reserveBarre.js'
import ApercuDiscord from './ApercuDiscord.vue'
import AssistantsEditeur from './AssistantsEditeur.vue'
import BarreOutils from './BarreOutils.vue'
import Compteurs from './Compteurs.vue'
import ConfirmeModificationSuivi from './ConfirmeModificationSuivi.vue'
import DialogueConfirmation from './DialogueConfirmation.vue'
import EmbedsEditeur from './EmbedsEditeur.vue'
import NoteErreur from './NoteErreur.vue'
import Pastille from './Pastille.vue'
import PiecesJointesSuivi from './PiecesJointesSuivi.vue'

const RETOUR = '#/bibliotheque/suivis'

const zoneTexte = ref(null)
const barre = ref(null)
suivreHauteurBarre(barre)

// ── Éditer / Aperçu (téléphone) ; côte à côte dès 768 px ──
const onglet = ref('edition')
const onglets = [
  { id: 'edition', libelle: '✏️ Éditer' },
  { id: 'apercu', libelle: '👁 Aperçu' },
]
const refsOnglets = {}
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
const requeteLarge = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 768px)') : null
const large = ref(requeteLarge ? requeteLarge.matches : true)
const surLargeur = (e) => (large.value = e.matches)

// ── « il y a quelques secondes » ──
const maintenant = ref(Date.now())
let minuteur = null
const ilYa = computed(() => {
  const s = Math.max(0, Math.round((maintenant.value - edition.chargeLe) / 1000))
  if (s < 15) return 'il y a quelques secondes'
  if (s < 60) return 'il y a moins d’une minute'
  const m = Math.floor(s / 60)
  return m < 60 ? `il y a ${m} min` : `il y a ${Math.floor(m / 60)} h`
})

// ── Compteurs et blocage ──
const fmt = (n) => n.toLocaleString('fr-FR')
const nbTexte = computed(() => compter(etatSuivi.content))
const texteTrop = computed(() => nbTexte.value > LIMITES.contenu)
const compteurs = computed(() => [
  { id: 'texte', libelle: 'Texte', valeur: nbTexte.value, max: LIMITES.contenu },
  { id: 'embeds', libelle: 'Embeds', valeur: etatSuivi.embeds.length, max: LIMITES.embeds },
  { id: 'embeds-total', libelle: 'Total embeds', valeur: totalCaracteres(etatSuivi.embeds), max: LIMITES.embedsTotal },
])
const raison = computed(() => (edition.actif ? raisonBlocage() : ''))
const modifie = computed(() => aDesModifications())
const occupe = computed(() => edition.occupe)

// ── Textes ──
const dateRepli = computed(() => {
  const d = edition.repli && edition.repli.modifieLe ? new Date(edition.repli.modifieLe) : null
  if (!d || Number.isNaN(d.getTime())) return ''
  const p = (n) => String(n).padStart(2, '0')
  return `${d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${p(d.getHours())}:${p(d.getMinutes())}`
})
const phraseReussite = computed(() => {
  const n = edition.reussite ? edition.reussite.nbPieces : 0
  return n === 0 ? '' : n === 1 ? ', et la pièce jointe est conservée' : `, et les ${n} pièces jointes sont conservées`
})

// ── Actions ──
const confirmationRecharge = ref(false)
let sortieDeGarde = false // la sortie vient du bouton Retour (garde) : l'entrée visée est juste avant dans l'historique
const sortie = ref(null) // hash visé, en attente de confirmation (quitter l'écran sans enregistrer)
const choixMessages = ref(false)
const erreurRepli = ref('')

// ── Focus rendu à la fermeture des boîtes (modèle : EditeurMessage.vue, fermer()) ──
// Annuler ou Échap : le focus retourne au bouton qui a ouvert la boîte. Après « Oui », il va sur la note qui annonce le
// résultat (échec, modifié ailleurs, contenu rechargé) ; la réussite d'une modification garde la main : son bandeau prend
// le focus. Les notes sont focalisables par programme (tabindex="-1").
const rechargeBouton = ref(null)
const boutonEnregistrer = ref(null) // mise en page large (.sendbox)
const boutonEnregistrerBarre = ref(null) // téléphone (.bar)
const noteErreur = ref(null)
const noteAilleurs = ref(null)
const noteRecharge = ref(null)
let ouvreurSortie = null
const retenir = (e) => (e && e.currentTarget && e.currentTarget.isConnected ? e.currentTarget : null)
function rendreFocus(...cibles) {
  nextTick(() => {
    const cible = cibles.map((c) => (typeof c === 'function' ? c() : c)).find((c) => c && c.isConnected)
    if (cible) cible.focus({ preventScroll: true })
  })
}
const boiteEnregistrer = () => (large.value ? boutonEnregistrer.value : boutonEnregistrerBarre.value)

function annulerConfirmationEtFocus() {
  annulerConfirmation()
  rendreFocus(boiteEnregistrer)
}
async function confirmerEtFocus() {
  const r = await confirmerModification()
  if (!r || r.ok || r.obsolete) return
  rendreFocus(() => noteErreur.value, () => noteAilleurs.value, boiteEnregistrer)
}
function annulerRecharge() {
  confirmationRecharge.value = false
  rendreFocus(() => rechargeBouton.value)
}
function annulerSortie() {
  sortie.value = null
  sortieDeGarde = false
  rendreFocus(ouvreurSortie, () => zoneTexte.value)
}

function enregistrer(e) {
  if (occupe.value) return
  if (raison.value) return document.getElementById(large.value ? 'why-suivi' : 'why-suivi-bar')?.focus()
  demanderEnregistrement()
}
async function recharger() {
  if (occupe.value) return
  if (edition.actif && modifie.value) {
    return (confirmationRecharge.value = true)
  }
  await rechargerSuivi()
}
async function rechargerConfirme() {
  confirmationRecharge.value = false
  await rechargerSuivi()
  rendreFocus(() => noteErreur.value, () => noteRecharge.value, () => rechargeBouton.value)
}
async function reessayer() {
  if (edition.note && edition.note.action === 'enregistrer') {
    demanderEnregistrement()
  } else await rechargerSuivi()
}
async function proposerMessages() {
  erreurRepli.value = ''
  choixMessages.value = !choixMessages.value
  if (choixMessages.value && edition.messagesEnregistres === null) {
    const r = await listerMessagesEnregistres()
    if (!r.ok) erreurRepli.value = r.message
  }
}
async function choisirMessageEnregistre(m) {
  const r = await partirDuMessageEnregistre(m.id)
  if (!r.ok) erreurRepli.value = r.message
  else choixMessages.value = false
}

// ── Quitter l'écran : confirmation si des changements ne sont gardés nulle part ──
function surClic(e) {
  const a = e.target && e.target.closest ? e.target.closest('a[href^="#/"]') : null
  if (!a) return
  const hash = a.getAttribute('href')
  if (hash === '#/suivi/modification') return
  if (edition.actif && modifie.value) {
    e.preventDefault()
    e.stopPropagation()
    ouvreurSortie = a
    sortieDeGarde = false
    sortie.value = hash
  }
}
function quitter() {
  const hash = sortie.value
  sortie.value = null
  const deGarde = sortieDeGarde
  sortieDeGarde = false
  fermerSuivi()
  // Sortie par la garde : la garde a ré-empilé l'écran, on revient à l'entrée visée au lieu d'en ajouter une.
  if (deGarde) history.back()
  else if (hash) location.hash = hash
}
const avantDecharger = (e) => {
  if (edition.actif && modifie.value) {
    e.preventDefault()
    e.returnValue = ''
  }
}
function retourListe(e) {
  if (edition.actif && modifie.value) {
    ouvreurSortie = retenir(e)
    sortieDeGarde = false
    sortie.value = RETOUR
  }
  else {
    fermerSuivi()
    aller('bibliotheque-suivis')
  }
}

// Bouton Retour du navigateur : la garde retient la sortie, on affiche la même confirmation.
watch(sortieRetenue, (hash) => {
  if (!hash) return
  sortieRetenue.value = ''
  ouvreurSortie = null // bouton Retour du navigateur : pas de bouton d'écran à retrouver
  sortieDeGarde = true
  sortie.value = hash
})

onMounted(() => {
  sortieRetenue.value = ''
  definirGardeSortie(() => edition.actif && aDesModifications())
  requeteLarge?.addEventListener('change', surLargeur)
  document.addEventListener('click', surClic, true)
  window.addEventListener('beforeunload', avantDecharger)
  minuteur = setInterval(() => (maintenant.value = Date.now()), 15000)
})
onBeforeUnmount(() => {
  retirerGardeSortie()
  requeteLarge?.removeEventListener('change', surLargeur)
  document.removeEventListener('click', surClic, true)
  window.removeEventListener('beforeunload', avantDecharger)
  clearInterval(minuteur)
  // Écran quitté normalement : tout est vidé, lien du webhook compris. Session perdue : les changements restent en mémoire.
  if (compte.statut === 'connecte') fermerSuivi()
})

// Réussite : le bandeau prend le focus (il est lu aux lecteurs d'écran).
const bandeauReussite = ref(null)
watch(() => edition.reussite, (r) => r && nextTick(() => bandeauReussite.value?.focus()))
</script>

<template>
  <div class="layout suivi-modif" :data-onglet="onglet">
    <div class="span suivi-haut">
      <div class="note in banniere" role="note">
        <span aria-hidden="true">✎</span>
        <span>Vous modifiez le message suivi <b>« {{ edition.nom }} »</b><template v-if="edition.webhookNom"> · Webhook « {{ edition.webhookNom }} »</template><template v-if="edition.messageId"> · message <span class="lnk">{{ finIdentifiant(edition.messageId) }}</span></template>. Il sera mis à jour à sa place sur Discord : aucun nouveau message n’apparaîtra.</span>
      </div>
      <div class="note in" role="note">
        <span aria-hidden="true">🔒</span>
        <span><b>Sur un message suivi, on peut seulement modifier.</b> Il n’y a ni renvoi, ni suppression sur Discord, ni option de notification : c’est voulu.</span>
      </div>

      <div v-if="edition.sessionFinie" class="note wa" role="status">
        <span aria-hidden="true">⚠</span>
        <span><b>Votre session a pris fin.</b> Vos changements sur « {{ edition.nom }} » sont gardés dans cet écran tant que la page reste ouverte : reconnectez-vous pour enregistrer la modification.</span>
      </div>
      <div v-if="edition.phase === 'ouverture'" class="note in" role="status">
        <span class="spin" aria-hidden="true"></span>
        <span><b>Lecture du message sur Discord…</b> Cela prend quelques secondes.</span>
      </div>

      <div v-if="edition.reussite" ref="bandeauReussite" class="note ok" role="status" tabindex="-1">
        <span aria-hidden="true">✔</span>
        <div>
          <p class="sans-marge"><b>Message « {{ edition.reussite.nom }} » modifié sur Discord.</b> Il a été mis à jour à sa place : aucun nouveau message n’a été publié{{ phraseReussite }}.</p>
          <div class="row">
            <a class="btn" :href="RETOUR" @click.prevent="retourListe">‹ Retour aux messages suivis</a>
            <button type="button" class="btn" @click="continuerAModifier">Continuer à modifier</button>
          </div>
        </div>
      </div>

      <div v-if="edition.ailleurs" ref="noteAilleurs" class="note wa" role="alert" tabindex="-1">
        <span aria-hidden="true">⚠</span>
        <div>
          <p class="sans-marge"><b>Ce message a changé sur Discord depuis que vous l’avez ouvert</b> (dans Discord ou avec un autre outil). Rien n’a été modifié. Vous pouvez voir la version actuelle (vos changements seront perdus) ou la remplacer quand même par la vôtre.</p>
          <div class="row">
            <button type="button" class="btn" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && rechargerSuivi()">Voir la version actuelle</button>
            <button type="button" class="btn dng" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && confirmerModification({ forcer: true })">Remplacer quand même</button>
          </div>
        </div>
      </div>

      <div v-if="edition.note && !(edition.phase === 'repli' && !edition.actif)" ref="noteErreur" :class="`note ${edition.note.niveau}`" :role="edition.note.role" tabindex="-1">
        <span aria-hidden="true">{{ edition.note.icone }}</span>
        <div>
          <p class="sans-marge"><b v-if="edition.note.titre">{{ edition.note.titre }}</b> {{ edition.note.texte }}</p>
          <div class="row">
            <button v-if="edition.note.reessayer" type="button" class="btn" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && reessayer($event)">↻ Réessayer</button>
            <a v-if="!edition.actif || !edition.note.reessayer" class="btn" :href="RETOUR" @click.prevent="retourListe">‹ Retour aux messages suivis</a>
          </div>
        </div>
      </div>

      <!-- Repli : la lecture sur Discord a échoué à l'ouverture et rien n'est encore chargé -->
      <section v-if="edition.phase === 'repli' && !edition.actif" class="sec repli" aria-labelledby="suivi-repli-t">
        <div class="note wa" role="status">
          <span aria-hidden="true">⚠</span>
          <span><b>Impossible de recharger le message depuis Discord.</b> Vérifiez votre connexion, puis réessayez. Vous pouvez aussi partir d’un autre contenu : enregistrer remplacera alors le message sur Discord, sans comparaison.</span>
        </div>
        <h2 id="suivi-repli-t">Que faire ?</h2>
        <button type="button" class="btn full" :aria-disabled="occupe ? 'true' : undefined" @click="!occupe && rechargerSuivi()">↻ Réessayer le rechargement</button>
        <button type="button" class="btn full" :aria-expanded="choixMessages ? 'true' : 'false'" @click="proposerMessages">Partir d’un message enregistré de ma bibliothèque</button>
        <div v-if="choixMessages" class="pnl">
          <p v-if="edition.messagesEnregistres === null" class="hint" role="status">Chargement de vos messages…</p>
          <p v-else-if="!edition.messagesEnregistres.length" class="hint">Aucun message enregistré dans votre bibliothèque.</p>
          <ul v-else class="liste-biblio">
            <li v-for="m in edition.messagesEnregistres" :key="m.id"><button type="button" class="btn full" @click="choisirMessageEnregistre(m)">{{ m.name }}</button></li>
          </ul>
        </div>
        <NoteErreur :texte="erreurRepli" />
        <button type="button" class="btn full" @click="partirDeVide">Partir d’un éditeur vide</button>
        <a class="btn full" :href="RETOUR" @click.prevent="retourListe">‹ Retour aux messages suivis</a>
      </section>
    </div>

    <template v-if="edition.actif">
      <div class="tabs mode span" role="tablist" aria-label="Affichage">
        <button
          v-for="o in onglets" :key="o.id" :id="'suivi-onglet-' + o.id" :ref="(el) => (refsOnglets[o.id] = el)" type="button" role="tab"
          :aria-selected="onglet === o.id ? 'true' : 'false'" :aria-controls="large ? undefined : o.id === 'edition' ? 'suivi-editeur' : 'suivi-apercu'"
          :tabindex="onglet === o.id ? 0 : -1" @click="choisirOnglet(o.id)" @keydown="ongletClavier"
        >{{ o.libelle }}</button>
      </div>

      <div id="suivi-editeur" class="col-ed" :role="large ? 'region' : 'tabpanel'" :aria-label="large ? 'Édition du message suivi' : undefined" :aria-labelledby="large ? undefined : 'suivi-onglet-edition'">
        <section class="sec" aria-labelledby="suivi-actuel-t">
          <h2 id="suivi-actuel-t">Contenu actuel</h2>
          <template v-if="edition.repli">
            <div class="note wa" role="status">
              <span aria-hidden="true">⚠</span>
              <span v-if="edition.repli.mode === 'enregistre'"><b>Impossible de recharger le message depuis Discord.</b> Nous sommes partis de <b>votre message enregistré « {{ edition.repli.nomMessage }} »</b> (bibliothèque<template v-if="dateRepli">, dernière modification le {{ dateRepli }}</template>). Il peut différer de ce qui est publié : relisez-le avant d’enregistrer. Enregistrer remplacera le message sur Discord par ce contenu.</span>
              <span v-else><b>Impossible de recharger le message depuis Discord.</b> Ce site ne garde pas le contenu des messages suivis et aucun message enregistré de votre bibliothèque n’a été choisi : l’éditeur est <b>vide</b>. Si vous enregistrez ainsi, le message sur Discord sera remplacé par ce que vous écrivez. Seules les pièces jointes restent en place.</span>
            </div>
            <button ref="rechargeBouton" type="button" class="btn full" :aria-disabled="occupe ? 'true' : undefined" @click="recharger">↻ Réessayer le rechargement</button>
          </template>
          <template v-else>
            <div ref="noteRecharge" class="note ok" role="status" tabindex="-1">
              <span aria-hidden="true">✔</span>
              <span><b>Contenu rechargé depuis Discord</b> {{ ilYa }} (texte et embeds).</span>
            </div>
            <button ref="rechargeBouton" type="button" class="btn full" :aria-disabled="occupe ? 'true' : undefined" @click="recharger">↻ Recharger depuis Discord</button>
            <p class="hint">Recharger efface vos modifications non enregistrées.</p>
          </template>
        </section>

        <section class="sec" aria-labelledby="suivi-identite-t">
          <h2 id="suivi-identite-t">Nom et avatar affichés <span aria-hidden="true">🔒</span></h2>
          <div class="lockrow">
            <Pastille :url="edition.identite.avatar" :nom="edition.identite.nom" :taille="48" />
            <div class="grow">
              <label for="suivi-nom-affiche">Nom affiché</label>
              <input id="suivi-nom-affiche" type="text" :value="edition.identite.nom" readonly aria-readonly="true" aria-describedby="suivi-nom-aide" />
              <p id="suivi-nom-aide" class="hint"><b>Lecture seule.</b> Discord ne permet pas de changer le nom ni l’avatar d’un message déjà publié. Seuls le texte et les embeds peuvent être modifiés.</p>
            </div>
          </div>
        </section>

        <section class="sec" aria-labelledby="suivi-texte-t">
          <h2 id="suivi-texte-t">Texte du message <span class="cnt" :class="{ over: texteTrop }">{{ texteTrop ? '✖ ' : '' }}{{ fmt(nbTexte) }} / {{ fmt(LIMITES.contenu) }}</span></h2>
          <label class="l" for="suivi-texte">Contenu du message</label>
          <BarreOutils :cible="() => zoneTexte" id="tb-suivi-texte" />
          <textarea id="suivi-texte" ref="zoneTexte" v-model="etatSuivi.content" rows="6" :aria-invalid="texteTrop ? 'true' : 'false'"></textarea>
        </section>

        <AssistantsEditeur :cible="() => zoneTexte" :etat="etatSuivi" suivi prefixe="suivi" />

        <div v-if="edition.ignores.apercus > 0" class="note in" role="note">
          <span aria-hidden="true">ℹ</span>
          <span>Les aperçus de liens ajoutés par Discord ne sont pas modifiables ici : Discord les recrée lui-même à partir des liens du texte.</span>
        </div>
        <div v-if="edition.imagesPieces" class="note in" role="note">
          <span aria-hidden="true">ℹ</span>
          <span>Une image d’embed vient d’une pièce jointe du message : elle est conservée tant que vous ne changez pas son adresse.</span>
        </div>
        <EmbedsEditeur :etat="etatSuivi" prefixe="suivi" ouvrir-premier />

        <PiecesJointesSuivi :pieces="edition.piecesJointes" :inconnues="!!edition.repli" />
      </div>

      <aside id="suivi-apercu" class="pv" :role="large ? 'region' : 'tabpanel'" :aria-label="large ? 'Aperçu du message modifié' : undefined" :aria-labelledby="large ? undefined : 'suivi-onglet-apercu'">
        <div class="pv-body" tabindex="0" role="region" aria-label="Aperçu du message, zone défilante">
          <h2>Aperçu</h2>
          <ApercuDiscord
            :texte="etatSuivi.content" :nom="edition.identite.nom" :avatar-url="edition.identite.avatar" :embeds="etatSuivi.embeds"
            :fichiers="edition.piecesJointes" :horodatage="dateMessageDiscord(edition.horodatage)" :modifie="true"
          />
          <div class="note in">
            <span aria-hidden="true">ℹ</span>
            <span>Voici le message tel qu’il sera <b>après la modification</b>. Rien n’est écrit sur Discord avant votre confirmation.</span>
          </div>
        </div>
        <div class="sendbox">
          <Compteurs :limites="compteurs" variante="box" />
          <button ref="boutonEnregistrer" type="button" class="btn pri full" :aria-disabled="raison || occupe ? 'true' : 'false'" :aria-describedby="raison ? 'why-suivi' : undefined" @click="enregistrer">Enregistrer la modification</button>
          <div id="why-suivi" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"><p v-if="raison" class="why">{{ raison }}</p></div>
        </div>
      </aside>
    </template>
  </div>

  <div v-if="edition.actif" ref="barre" class="bar">
    <Compteurs :limites="compteurs.slice(0, 2)" variante="bar" />
    <button ref="boutonEnregistrerBarre" type="button" class="btn pri full" :aria-disabled="raison || occupe ? 'true' : 'false'" :aria-describedby="raison ? 'why-suivi-bar' : undefined" @click="enregistrer">Enregistrer la modification</button>
    <div id="why-suivi-bar" role="status" aria-live="polite" aria-atomic="true" tabindex="-1"><p v-if="raison" class="why">{{ raison }}</p></div>
  </div>

  <ConfirmeModificationSuivi
    v-if="edition.confirmation"
    :nom="edition.nom" :webhook-nom="edition.webhookNom" :message-id="edition.messageId" :changements="edition.changements"
    :nb-pieces="edition.piecesJointes.length" :repli="!!edition.repli"
    @annuler="annulerConfirmationEtFocus" @confirmer="confirmerEtFocus"
  />
  <DialogueConfirmation
    v-if="confirmationRecharge"
    titre="Recharger depuis Discord ?"
    :texte="`Vos modifications non enregistrées sur « ${edition.nom} » seront perdues : le contenu actuel du message sur Discord les remplacera.`"
    confirmer="Oui, recharger"
    @annuler="annulerRecharge"
    @confirmer="rechargerConfirme"
  />
  <DialogueConfirmation
    v-if="sortie"
    titre="Quitter sans enregistrer ?"
    :texte="`Vos changements sur « ${edition.nom} » seront perdus : ils ne sont gardés nulle part.`"
    confirmer="Oui, quitter"
    @annuler="annulerSortie"
    @confirmer="quitter"
  />
</template>
