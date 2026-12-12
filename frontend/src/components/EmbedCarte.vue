<script setup>
// Une carte d'embed repliable (details.card) : tous les réglages d'un embed, en français, sans JSON.
// Les actions sur l'embed lui-même (dupliquer, monter, descendre, supprimer) sont remontées à la liste,
// qui change l'ordre, annonce et gère le focus. Les actions sur les champs sont traitées ici.
import { computed, nextTick, reactive, ref } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import {
  COULEURS, COULEUR_DEFAUT, ajouterChamp, annulerSuppressionChamp, creerMemoireAnnulation, descendreChamp,
  dupliquerChamp, monterChamp, problemesEmbed, supprimerChamp,
} from '../discord/embeds.js'
import BarreOutils from './BarreOutils.vue'
import ChampEmbed from './ChampEmbed.vue'

const props = defineProps({
  embed: { type: Object, required: true },
  index: { type: Number, required: true },
  nombre: { type: Number, required: true },
  ouvert: { type: Boolean, default: false },
})
const emit = defineEmits(['basculer', 'dupliquer', 'monter', 'descendre', 'supprimer', 'annonce'])

const e = props.embed // objet réactif : on le modifie sur place, sans recopie
const b = `emb-${e.id}` // base de tous les identifiants de la carte
const id = (s) => `${b}-${s}`
const numero = computed(() => props.index + 1)
const fmt = (n) => n.toLocaleString('fr-FR')
const focus = (ident) => nextTick(() => document.getElementById(ident)?.focus())

const titre = computed(() => props.embed.title.trim())
const resume = computed(() => `Embed ${numero.value} · ${titre.value || 'sans titre'}`)

// ── Validation, près du champ concerné ──
const problemes = computed(() => problemesEmbed(props.embed))
const erreur = (cible) =>
  problemes.value.filter((p) => p.cible === cible && p.champ === null).map((p) => p.texte).join(' ')
const erreurChamp = (i, cible) =>
  problemes.value.find((p) => p.cible === cible && p.champ === i)?.texte ?? ''
const idErr = (cible) => id('err-' + cible.replace('.', '-'))
// Attributs communs d'un champ de saisie : aria-invalid et aria-describedby (aide + erreur).
const attrs = (cible, aide = '') => {
  const msg = erreur(cible)
  const desc = [aide, msg ? idErr(cible) : ''].filter(Boolean).join(' ')
  return { 'aria-invalid': msg ? 'true' : 'false', 'aria-describedby': desc || undefined }
}

// ── Sous-parties : ouvertes au départ si elles contiennent déjà quelque chose ──
const a = e.author
const sousOuvert = reactive({
  auteur: !!(a.name || a.url || a.icon_url),
  champs: true,
  images: !!(e.thumbnail_url || e.image_url),
  pied: !!(e.footer_text || e.timestamp),
})
const basculeSous = (k) => (sousOuvert[k] = !sousOuvert[k])

// ── Description ──
const zoneDescription = ref(null)
const nbDescription = computed(() => compter(props.embed.description.trim()))
const descriptionTrop = computed(() => nbDescription.value > LIMITES.embedDescription)

// ── Couleur ──
const slug = (nom) => nom.toLowerCase()
const couleur = computed(() => props.embed.color.toLowerCase())
const pastille = computed(() => COULEURS.find((c) => c.hex === couleur.value))
const phraseCouleur = computed(() =>
  !couleur.value
    ? 'Aucune couleur choisie : la barre à gauche de l’embed est grise.'
    : `Couleur choisie : ${pastille.value ? pastille.value.nom : 'personnalisée'} (${couleur.value.toUpperCase()}). La même barre apparaît dans l’aperçu.`,
)
const valeurSelecteur = computed(() => (/^#[0-9a-f]{6}$/.test(couleur.value) ? couleur.value : COULEUR_DEFAUT))
const choisirCouleur = (hex) => (props.embed.color = hex)

// ── Date ──
const effacerDate = () => {
  props.embed.timestamp = ''
  focus(id('date'))
}

// ── Actions sur l'embed ──
const peutDupliquer = computed(() => props.nombre < LIMITES.embeds)
const idLimite = id('limite')
// Monter / Descendre aux bornes : une seule phrase visible, reliée aux boutons indisponibles.
const peutMonter = computed(() => props.index > 0)
const peutDescendre = computed(() => props.index < props.nombre - 1)
const idPosition = id('position')
const phrasePosition = computed(() =>
  props.nombre <= 1 ? 'Seul élément : rien à déplacer.'
    : !peutMonter.value ? 'Déjà en première position.'
      : !peutDescendre.value ? 'Déjà en dernière position.' : '',
)
const agir = (ok, nomEvent) => {
  if (ok) emit(nomEvent)
}

// ── Suppression de l'embed (confirmation dans la carte) ──
const confirme = ref(false)
const boutonAnnulerSuppr = ref(null)
const nbChamps = computed(() => props.embed.fields.length)
const phraseChamps = computed(() =>
  nbChamps.value === 0 ? '' : nbChamps.value === 1 ? ' Son champ est supprimé avec lui.' : ` Ses ${fmt(nbChamps.value)} champs sont supprimés avec lui.`,
)
const questionSuppr = computed(() => `Supprimer l’embed ${numero.value}${titre.value ? ' « ' + titre.value + ' »' : ''} ?`)
function basculeConfirme() {
  confirme.value = !confirme.value
  if (confirme.value) nextTick(() => boutonAnnulerSuppr.value?.focus())
}
function annulerSuppr() {
  confirme.value = false
  focus(id('supprimer'))
}

// ── Champs ──
const memoire = reactive(creerMemoireAnnulation())
const nouveaux = new Set() // champs créés pendant la session : ils s'ouvrent à l'affichage (lecture unique, non réactif)
const peutAjouterChamp = computed(() => nbChamps.value < LIMITES.embedChamps)
const idLimiteChamps = id('champs-limite')
const idChamp = (c) => id('c-' + c.id)
const libelleChamp = (c, i) => (c.name.trim() ? `« ${c.name.trim()} »` : String(i + 1))
const annoncer = (t) => emit('annonce', t)
const phraseLimiteChamps = `Limite atteinte : ${LIMITES.embedChamps} champs au plus par embed. Supprimez un champ pour en ajouter un autre.`

function ajouter() {
  if (!peutAjouterChamp.value) return
  const c = ajouterChamp(props.embed)
  nouveaux.add(c.id)
  annoncer(`Champ ${nbChamps.value} ajouté à l’embed ${numero.value}.`)
  focus(idChamp(c) + '-nom')
}
function dupliquer(i) {
  const c = props.embed.fields[i]
  const copie = dupliquerChamp(props.embed, i)
  if (!copie) return
  nouveaux.add(copie.id)
  annoncer(`Champ ${libelleChamp(c, i)} dupliqué : la copie est le champ ${i + 2} sur ${nbChamps.value}.`)
  focus(idChamp(copie) + '-resume')
}
function deplacer(i, delta) {
  const c = props.embed.fields[i]
  const j = delta < 0 ? monterChamp(props.embed, i) : descendreChamp(props.embed, i)
  if (j < 0) return
  annoncer(`Champ ${libelleChamp(c, j)} déplacé en position ${j + 1} sur ${nbChamps.value}.`)
  focus(idChamp(c) + (delta < 0 ? '-monter' : '-descendre'))
}
function supprimer(i) {
  const c = props.embed.fields[i]
  const etiquette = libelleChamp(c, i)
  if (!supprimerChamp(props.embed, i, memoire)) return
  annoncer(`Champ ${etiquette} supprimé. Vous pouvez l’annuler.`)
  const voisin = props.embed.fields[Math.min(i, nbChamps.value - 1)]
  focus(voisin ? idChamp(voisin) + '-resume' : id('annuler-champ'))
}
function annuler() {
  const remis = annulerSuppressionChamp([props.embed], memoire)
  if (!remis) return annoncer(`Impossible de rétablir le champ : l’embed contient déjà ${LIMITES.embedChamps} champs.`)
  nouveaux.add(remis.id)
  annoncer(`Champ ${libelleChamp(remis, props.embed.fields.indexOf(remis))} rétabli.`)
  focus(idChamp(remis) + '-resume')
}
const noteAnnulation = computed(() => {
  if (!memoire.champ || memoire.embedId !== props.embed.id) return ''
  const n = memoire.champ.name.trim()
  return n ? `champ « ${n} » supprimé.` : `champ ${memoire.index + 1} supprimé.`
})
</script>

<template>
  <details class="card" :open="ouvert">
    <summary :id="id('resume')" @click.prevent="emit('basculer')">
      <span
        class="dot"
        :class="{ none: !couleur }"
        :data-couleur="pastille ? slug(pastille.nom) : undefined"
        :style="couleur && !pastille ? { '--ec': couleur } : undefined"
      ></span>
      <span class="st">{{ resume }}</span>
      <span v-if="problemes.length" class="chip er">à corriger</span>
    </summary>
    <div v-if="ouvert" class="body">
      <div class="acts" role="group" :aria-label="`Actions sur l’embed ${numero}`">
        <button
          :id="id('dupliquer')" type="button" class="btn"
          :aria-disabled="peutDupliquer ? 'false' : 'true'"
          :aria-describedby="peutDupliquer ? undefined : idLimite"
          @click="agir(peutDupliquer, 'dupliquer')"
        >⧉ Dupliquer</button>
        <button
          :id="id('monter')" type="button" class="btn"
          :aria-disabled="peutMonter ? 'false' : 'true'"
          :aria-describedby="peutMonter ? undefined : idPosition"
          @click="agir(peutMonter, 'monter')"
        >↑ Monter</button>
        <button
          :id="id('descendre')" type="button" class="btn"
          :aria-disabled="peutDescendre ? 'false' : 'true'"
          :aria-describedby="peutDescendre ? undefined : idPosition"
          @click="agir(peutDescendre, 'descendre')"
        >↓ Descendre</button>
      </div>
      <p v-if="phrasePosition" :id="idPosition" class="hint">{{ phrasePosition }}</p>
      <p v-if="!peutDupliquer" :id="idLimite" class="hint">
        Limite atteinte : {{ LIMITES.embeds }} embeds au plus par message. Supprimez un embed pour en dupliquer un autre.
      </p>

      <p v-if="erreur('embed')" :id="idErr('embed')" class="note er" role="status">
        <span aria-hidden="true">✖</span><span>{{ erreur('embed') }}</span>
      </p>

      <label class="l premier" :for="id('titre')">Titre</label>
      <input :id="id('titre')" v-model="embed.title" type="text" autocomplete="off" v-bind="attrs('title')" />
      <p v-if="erreur('title')" :id="idErr('title')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('title') }}</span></p>

      <label class="l" :for="id('lien')">Lien du titre</label>
      <input
        :id="id('lien')" v-model="embed.url" type="text" inputmode="url" autocomplete="off" autocapitalize="off"
        spellcheck="false" placeholder="Collez l’adresse de la page" v-bind="attrs('url')"
      />
      <p v-if="erreur('url')" :id="idErr('url')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('url') }}</span></p>

      <div class="lb">
        <label :for="id('description')">Description</label>
        <span :id="id('cnt-description')" class="cnt" :class="{ over: descriptionTrop }">{{ descriptionTrop ? '✖ ' : '' }}{{ fmt(nbDescription) }} / {{ fmt(LIMITES.embedDescription) }}</span>
      </div>
      <BarreOutils :cible="() => zoneDescription" :id="'tb-' + id('description')" />
      <textarea
        :id="id('description')" ref="zoneDescription" v-model="embed.description" rows="5"
        v-bind="attrs('description', id('cnt-description'))"
      ></textarea>
      <p v-if="erreur('description')" :id="idErr('description')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('description') }}</span></p>

      <div :id="id('couleur-nom')" class="lb">Couleur</div>
      <div class="sws" role="radiogroup" :aria-labelledby="id('couleur-nom')">
        <label v-for="c in COULEURS" :key="c.hex" class="c" :data-couleur="slug(c.nom)">
          <input type="radio" :name="id('couleur')" :value="c.hex" :checked="couleur === c.hex" @change="choisirCouleur(c.hex)" />
          <span aria-hidden="true">✓</span><b class="vh">{{ c.nom }}</b>
        </label>
      </div>
      <label class="oth">
        <input type="color" :value="valeurSelecteur" @input="choisirCouleur($event.target.value)" />
        <span>Autre couleur : ouvre le sélecteur de votre appareil</span>
      </label>
      <p class="hint" role="status">{{ phraseCouleur }}</p>
      <p v-if="erreur('color')" :id="idErr('color')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('color') }}</span></p>

      <details class="sub" :open="sousOuvert.auteur">
        <summary @click.prevent="basculeSous('auteur')">Auteur</summary>
        <template v-if="sousOuvert.auteur">
          <label class="l" :for="id('auteur-nom')">Nom</label>
          <input :id="id('auteur-nom')" v-model="embed.author.name" type="text" autocomplete="off" v-bind="attrs('author.name')" />
          <p v-if="erreur('author.name')" :id="idErr('author.name')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('author.name') }}</span></p>
          <label class="l" :for="id('auteur-lien')">Lien de l’auteur</label>
          <input
            :id="id('auteur-lien')" v-model="embed.author.url" type="text" inputmode="url" autocomplete="off" autocapitalize="off"
            spellcheck="false" placeholder="Collez l’adresse de la page" v-bind="attrs('author.url')"
          />
          <p v-if="erreur('author.url')" :id="idErr('author.url')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('author.url') }}</span></p>
          <label class="l" :for="id('auteur-icone')">Icône (adresse d’une image)</label>
          <input
            :id="id('auteur-icone')" v-model="embed.author.icon_url" type="text" inputmode="url" autocomplete="off" autocapitalize="off"
            spellcheck="false" placeholder="Collez l’adresse d’une image" v-bind="attrs('author.icon_url')"
          />
          <p v-if="erreur('author.icon_url')" :id="idErr('author.icon_url')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('author.icon_url') }}</span></p>
        </template>
      </details>

      <details class="sub" :open="sousOuvert.champs">
        <summary :id="id('champs-resume')" @click.prevent="basculeSous('champs')">Champs ({{ nbChamps }} / {{ LIMITES.embedChamps }})</summary>
        <template v-if="sousOuvert.champs">
          <p v-if="erreur('fields')" :id="idErr('fields')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('fields') }}</span></p>
          <ChampEmbed
            v-for="(c, i) in embed.fields"
            :key="c.id"
            :champ="c"
            :index="i"
            :nombre="nbChamps"
            :base="idChamp(c)"
            :ouvert-depart="nouveaux.has(c.id)"
            :erreur-nom="erreurChamp(i, 'name')"
            :erreur-valeur="erreurChamp(i, 'value')"
            :peut-dupliquer="peutAjouterChamp"
            :limite-id="idLimiteChamps"
            @monter="deplacer(i, -1)"
            @descendre="deplacer(i, 1)"
            @dupliquer="dupliquer(i)"
            @supprimer="supprimer(i)"
          />
          <div role="status">
            <p v-if="noteAnnulation" class="note in undo">
              <span aria-hidden="true">↩</span>
              <span><b>{{ noteAnnulation }}</b></span>
              <button :id="id('annuler-champ')" type="button" class="btn" @click="annuler">Annuler</button>
            </p>
          </div>
          <button
            :id="id('ajouter-champ')" type="button" class="btn full"
            :aria-disabled="peutAjouterChamp ? 'false' : 'true'"
            :aria-describedby="peutAjouterChamp ? undefined : idLimiteChamps"
            @click="ajouter"
          >＋ Ajouter un champ</button>
          <p v-if="!peutAjouterChamp" :id="idLimiteChamps" class="hint">{{ phraseLimiteChamps }}</p>
        </template>
      </details>

      <details class="sub" :open="sousOuvert.images">
        <summary @click.prevent="basculeSous('images')">Miniature et image</summary>
        <template v-if="sousOuvert.images">
          <label class="l" :for="id('miniature')">Miniature (petite image à droite)</label>
          <input
            :id="id('miniature')" v-model="embed.thumbnail_url" type="text" inputmode="url" autocomplete="off" autocapitalize="off"
            spellcheck="false" placeholder="Collez l’adresse d’une image" v-bind="attrs('thumbnail_url')"
          />
          <p v-if="erreur('thumbnail_url')" :id="idErr('thumbnail_url')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('thumbnail_url') }}</span></p>
          <label class="l" :for="id('image')">Grande image</label>
          <input
            :id="id('image')" v-model="embed.image_url" type="text" inputmode="url" autocomplete="off" autocapitalize="off"
            spellcheck="false" placeholder="Collez l’adresse d’une image" v-bind="attrs('image_url')"
          />
          <p v-if="erreur('image_url')" :id="idErr('image_url')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('image_url') }}</span></p>
        </template>
      </details>

      <details class="sub" :open="sousOuvert.pied">
        <summary @click.prevent="basculeSous('pied')">Pied de page et date</summary>
        <template v-if="sousOuvert.pied">
          <label class="l" :for="id('pied')">Texte du pied de page</label>
          <input :id="id('pied')" v-model="embed.footer_text" type="text" autocomplete="off" v-bind="attrs('footer_text')" />
          <p v-if="erreur('footer_text')" :id="idErr('footer_text')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('footer_text') }}</span></p>
          <label class="l" :for="id('date')">Date du pied de page</label>
          <input :id="id('date')" v-model="embed.timestamp" type="datetime-local" v-bind="attrs('timestamp')" />
          <p v-if="erreur('timestamp')" :id="idErr('timestamp')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreur('timestamp') }}</span></p>
          <button v-if="embed.timestamp" type="button" class="btn full effacer-date" @click="effacerDate">✕ Effacer la date</button>
        </template>
      </details>

      <details class="conf" :open="confirme">
        <summary :id="id('supprimer')" class="btn dng nosum" @click.prevent="basculeConfirme">🗑 Supprimer l’embed {{ numero }}</summary>
        <div
          v-if="confirme" class="cf" role="alertdialog" :aria-label="`Supprimer l’embed ${numero}`"
          @keydown.esc.stop="annulerSuppr"
        >
          <p><b>{{ questionSuppr }}</b>{{ phraseChamps }} Le texte du message n’est pas touché.</p>
          <div class="row">
            <button ref="boutonAnnulerSuppr" type="button" class="btn" @click="annulerSuppr">Annuler</button>
            <button type="button" class="btn dng" @click="emit('supprimer')">Oui, supprimer</button>
          </div>
        </div>
      </details>
    </div>
  </details>
</template>
