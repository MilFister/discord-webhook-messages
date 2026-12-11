<script setup>
// Une carte d'embed repliable (details/summary) : tous les réglages d'un embed, en français, sans JSON.
// Les actions sur l'embed lui-même (dupliquer, déplacer, supprimer) sont remontées au parent, qui gère le focus.
import { computed, nextTick, ref } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { COULEURS, embedEstVide, problemesEmbed } from '../discord/embeds.js'
import { ajouterChamp, deplacerChamp, dupliquerChamp, supprimerChamp } from '../state/embeds.js'
import BarreOutils from './BarreOutils.vue'
import ChampEmbed from './ChampEmbed.vue'
import ConfirmeSuppression from './ConfirmeSuppression.vue'

const props = defineProps({
  embed: { type: Object, required: true },
  index: { type: Number, required: true },
  total: { type: Number, required: true },
  peutDupliquer: { type: Boolean, default: true },
})
const emit = defineEmits(['dupliquer', 'monter', 'descendre', 'supprimer', 'annonce'])

const e = props.embed
const p = (suffixe) => `${e.cle}-${suffixe}`
const numero = computed(() => props.index + 1)
const probleme = computed(() => problemesEmbed(props.embed))
const erreurs = (cible) => probleme.value.filter((x) => x.cible === cible).map((x) => x.texte)
const vide = computed(() => embedEstVide(props.embed))

const titreCarte = computed(() => {
  const t = props.embed.titre.trim()
  return t ? `Embed ${numero.value} · ${t}` : `Embed ${numero.value}`
})

// Sous-sections ouvertes au départ seulement si elles contiennent déjà quelque chose.
const initial = {
  auteur: !!(e.auteur.nom || e.auteur.url || e.auteur.icone),
  champs: e.champs.length > 0,
  images: !!(e.image || e.miniature),
  pied: !!(e.pied.texte || e.pied.icone || e.date),
}

// ── Description et barre d'outils ──
const zoneDescription = ref(null)

// ── Couleur ──
const couleurNom = computed(() => COULEURS.find((c) => c.hex === props.embed.couleur)?.nom)
const texteCouleur = computed(() =>
  !props.embed.couleur
    ? 'Aucune couleur choisie : la barre à gauche de l’embed est grise.'
    : `Couleur choisie : ${couleurNom.value ? couleurNom.value + ' ' : 'personnalisée '}(${props.embed.couleur}). La même barre apparaît dans l’aperçu.`,
)
function choisirCouleur(hex) {
  props.embed.couleur = hex
}

// ── Date ──
function maintenant() {
  const d = new Date()
  const z = (n) => String(n).padStart(2, '0')
  props.embed.date = `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:${z(d.getMinutes())}`
}

// ── Suppression de l'embed (confirmation dans la carte) ──
const confirmeEmbed = ref(false)
function annulerSuppressionEmbed() {
  confirmeEmbed.value = false
  nextTick(() => document.getElementById(p('supprimer'))?.focus())
}

// ── Champs ──
const peutAjouterChamp = computed(() => props.embed.champs.length < LIMITES.embedChamps)
const confirmeChamp = ref(-1)
const nomChamp = (c, i) => (c.nom.trim() ? `le champ ${i + 1} « ${c.nom.trim()} »` : `le champ ${i + 1}`)
const idChamp = (c, s) => `${e.cle}-c${c.cle}-${s}`

function agirChamp(texte, focusId) {
  if (texte) emit('annonce', texte)
  if (focusId) nextTick(() => document.getElementById(focusId)?.focus())
}
function ajouter() {
  if (!peutAjouterChamp.value) return
  const t = ajouterChamp(props.embed)
  const c = props.embed.champs[props.embed.champs.length - 1]
  agirChamp(t, idChamp(c, 'nom'))
}
function dupliquer(i) {
  if (!peutAjouterChamp.value) return
  const t = dupliquerChamp(props.embed, i)
  agirChamp(t, idChamp(props.embed.champs[i + 1], 'resume'))
}
function deplacer(i, delta) {
  const c = props.embed.champs[i]
  const t = deplacerChamp(props.embed, i, delta)
  agirChamp(t, idChamp(c, delta < 0 ? 'monter' : 'descendre'))
}
function confirmerChamp(i) {
  const t = supprimerChamp(props.embed, i)
  confirmeChamp.value = -1
  const voisin = props.embed.champs[Math.min(i, props.embed.champs.length - 1)]
  agirChamp(t, voisin ? idChamp(voisin, 'resume') : p('ajouter-champ'))
}
function annulerChamp(c) {
  confirmeChamp.value = -1
  nextTick(() => document.getElementById(idChamp(c, 'supprimer'))?.focus())
}
const champOk = (c) => c.nom.trim() !== '' && c.valeur.trim() !== ''
const apercuValeur = (c) => (c.valeur.trim() || 'valeur vide').slice(0, 80)
</script>

<template>
  <details class="card" :open="embed.ouvert" @toggle="embed.ouvert = $event.target.open">
    <summary :id="p('resume')">
      <span class="dot" :style="embed.couleur ? { background: embed.couleur } : undefined"></span>
      <span class="st">{{ titreCarte }}</span>
      <span v-if="probleme.length" class="chip tag er">à corriger</span>
    </summary>
    <div v-if="embed.ouvert" class="body">
      <p v-if="vide" class="note in">
        <span aria-hidden="true">ℹ</span>
        <span>Cet embed est vide : il ne sera pas envoyé. Ajoutez un titre, une description, un champ, une image ou un pied.</span>
      </p>

      <div class="acts" role="group" :aria-label="`Actions sur l’embed ${numero}`">
        <button type="button" class="btn" :aria-disabled="peutDupliquer ? 'false' : 'true'" @click="peutDupliquer && emit('dupliquer')">
          <span aria-hidden="true">⧉</span> Dupliquer
        </button>
        <button :id="p('monter')" type="button" class="btn" :aria-disabled="index === 0 ? 'true' : 'false'" @click="emit('monter')">
          <span aria-hidden="true">↑</span> Monter
        </button>
        <button :id="p('descendre')" type="button" class="btn" :aria-disabled="index === total - 1 ? 'true' : 'false'" @click="emit('descendre')">
          <span aria-hidden="true">↓</span> Descendre
        </button>
        <button :id="p('supprimer')" type="button" class="btn dng" @click="confirmeEmbed = true">
          <span aria-hidden="true">✕</span> Supprimer l’embed
        </button>
      </div>
      <p v-if="!peutDupliquer" class="hint">Dupliquer est impossible : un message contient {{ LIMITES.embeds }} embeds au plus.</p>
      <ConfirmeSuppression
        v-if="confirmeEmbed"
        :objet="`l’embed ${numero}${embed.titre.trim() ? ' « ' + embed.titre.trim() + ' »' : ''}`"
        @annuler="annulerSuppressionEmbed"
        @confirmer="confirmeEmbed = false; emit('supprimer')"
      />

      <ChampEmbed v-model="embed.titre" :id="p('titre')" libelle="Titre" :max="LIMITES.embedTitre" :erreurs="erreurs('titre')" />
      <ChampEmbed
        v-model="embed.url"
        :id="p('url')"
        libelle="Lien du titre"
        type="url"
        placeholder="Collez l’adresse de la page"
        aide="Facultatif. Le titre devient cliquable ; il faut un titre."
        :erreurs="erreurs('url')"
      />

      <label class="l" :for="p('description')">Description</label>
      <BarreOutils :cible="() => zoneDescription" :id="p('tb')" libelle="Mise en forme de la description" />
      <textarea
        :id="p('description')"
        ref="zoneDescription"
        v-model="embed.description"
        rows="5"
        :aria-invalid="erreurs('description').length ? 'true' : 'false'"
        :aria-describedby="p('description-cnt')"
      ></textarea>
      <p :id="p('description-cnt')" class="cnt" :class="{ over: compter(embed.description.trim()) > LIMITES.embedDescription }">
        {{ compter(embed.description.trim()) > LIMITES.embedDescription ? '✖ ' : '' }}{{ compter(embed.description.trim()).toLocaleString('fr-FR') }} / {{ LIMITES.embedDescription.toLocaleString('fr-FR') }}
      </p>
      <p v-for="t in erreurs('description')" :key="t" class="note er"><span aria-hidden="true">✖</span><span>{{ t }}</span></p>

      <fieldset class="coul">
        <legend class="l">Couleur de la barre</legend>
        <div class="pal">
          <label v-for="c in COULEURS" :key="c.hex" class="c" :style="{ background: c.hex }">
            <input type="radio" :name="p('couleur')" :checked="embed.couleur === c.hex" @change="choisirCouleur(c.hex)" />
            <span aria-hidden="true">✓</span>
            <b class="vh">{{ c.nom }}</b>
          </label>
        </div>
        <label class="oth">
          <input type="color" :value="embed.couleur || COULEURS[0].hex" @input="choisirCouleur($event.target.value.toLowerCase())" />
          <span>Autre couleur : ouvre le sélecteur de votre appareil</span>
        </label>
        <p class="hint">{{ texteCouleur }}</p>
        <button v-if="embed.couleur" type="button" class="btn" @click="choisirCouleur('')">Retirer la couleur</button>
      </fieldset>

      <details class="sub" :open="initial.auteur">
        <summary>Auteur</summary>
        <ChampEmbed v-model="embed.auteur.nom" :id="p('auteur-nom')" libelle="Nom de l’auteur" :max="LIMITES.embedAuteur" :erreurs="erreurs('auteurNom')" />
        <ChampEmbed v-model="embed.auteur.url" :id="p('auteur-url')" libelle="Lien de l’auteur" type="url" placeholder="https://…" :erreurs="erreurs('auteurUrl')" />
        <ChampEmbed
          v-model="embed.auteur.icone"
          :id="p('auteur-icone')"
          libelle="Icône de l’auteur (adresse d’une image)"
          type="url"
          placeholder="https://…"
          aide="Adresse en https://. L’icône n’apparaît qu’avec un nom d’auteur."
          :erreurs="erreurs('auteurIcone')"
        />
      </details>

      <details class="sub" :open="initial.champs">
        <summary>Champs ({{ embed.champs.length }} / {{ LIMITES.embedChamps }})</summary>
        <p v-if="!embed.champs.length" class="hint">Un champ est un petit bloc « nom + valeur ». Les champs « en ligne » se placent côte à côte (3 au plus par rangée).</p>
        <details
          v-for="(c, i) in embed.champs"
          :key="c.cle"
          class="fld"
          :open="c.ouvert"
          @toggle="c.ouvert = $event.target.open"
        >
          <summary :id="idChamp(c, 'resume')">
            <span class="t">
              <b>{{ c.nom.trim() || `Champ ${i + 1}` }}<span v-if="c.enLigne" class="chip">en ligne</span><span v-if="erreurs('champ:' + (i + 1)).length" class="chip tag er">à corriger</span></b>
              <span class="v">{{ apercuValeur(c) }}</span>
            </span>
          </summary>
          <div v-if="c.ouvert" class="in">
            <ChampEmbed v-model="c.nom" :id="idChamp(c, 'nom')" libelle="Nom du champ" :max="LIMITES.champNom" />
            <ChampEmbed v-model="c.valeur" :id="idChamp(c, 'valeur')" libelle="Valeur" type="textarea" :lignes="3" :max="LIMITES.champValeur" :erreurs="erreurs('champ:' + (i + 1))" />
            <label class="chk">
              <input v-model="c.enLigne" type="checkbox" />
              <span>Afficher en ligne<small>À côté des autres champs en ligne</small></span>
            </label>
            <div class="acts" role="group" :aria-label="`Actions sur le champ ${i + 1}`">
              <button :id="idChamp(c, 'monter')" type="button" class="btn" :aria-disabled="i === 0 ? 'true' : 'false'" @click="deplacer(i, -1)">
                <span aria-hidden="true">↑</span> Monter
              </button>
              <button :id="idChamp(c, 'descendre')" type="button" class="btn" :aria-disabled="i === embed.champs.length - 1 ? 'true' : 'false'" @click="deplacer(i, 1)">
                <span aria-hidden="true">↓</span> Descendre
              </button>
              <button type="button" class="btn" :aria-disabled="peutAjouterChamp ? 'false' : 'true'" @click="dupliquer(i)">
                <span aria-hidden="true">⧉</span> Dupliquer
              </button>
              <button :id="idChamp(c, 'supprimer')" type="button" class="btn dng" @click="confirmeChamp = i">
                <span aria-hidden="true">✕</span> Supprimer le champ
              </button>
            </div>
            <ConfirmeSuppression
              v-if="confirmeChamp === i"
              :objet="nomChamp(c, i)"
              @annuler="annulerChamp(c)"
              @confirmer="confirmerChamp(i)"
            />
          </div>
        </details>
        <button :id="p('ajouter-champ')" type="button" class="btn full" :aria-disabled="peutAjouterChamp ? 'false' : 'true'" @click="ajouter">
          ＋ Ajouter un champ
        </button>
        <p v-if="!peutAjouterChamp" class="hint">Limite atteinte : {{ LIMITES.embedChamps }} champs au plus par embed.</p>
      </details>

      <details class="sub" :open="initial.images">
        <summary>Image et miniature</summary>
        <ChampEmbed
          v-model="embed.image"
          :id="p('image')"
          libelle="Image (adresse https://)"
          type="url"
          placeholder="https://…"
          aide="Grande image sous le texte."
          :erreurs="erreurs('image')"
        />
        <ChampEmbed
          v-model="embed.miniature"
          :id="p('miniature')"
          libelle="Miniature (adresse https://)"
          type="url"
          placeholder="https://…"
          aide="Petite image en haut à droite."
          :erreurs="erreurs('miniature')"
        />
      </details>

      <details class="sub" :open="initial.pied">
        <summary>Pied de page et date</summary>
        <ChampEmbed v-model="embed.pied.texte" :id="p('pied-texte')" libelle="Texte du pied" :max="LIMITES.embedPied" :erreurs="erreurs('piedTexte')" />
        <ChampEmbed
          v-model="embed.pied.icone"
          :id="p('pied-icone')"
          libelle="Icône du pied (adresse https://)"
          type="url"
          placeholder="https://…"
          aide="Sans texte de pied, l’icône n’est pas affichée."
          :erreurs="erreurs('piedIcone')"
        />
        <label class="l" :for="p('date')">Date et heure</label>
        <input :id="p('date')" v-model="embed.date" type="datetime-local" :aria-invalid="erreurs('date').length ? 'true' : 'false'" :aria-describedby="erreurs('date').length ? p('date-err') : undefined" />
        <p v-for="t in erreurs('date')" :id="p('date-err')" :key="t" class="note er"><span aria-hidden="true">✖</span><span>{{ t }}</span></p>
        <div class="acts">
          <button type="button" class="btn" @click="maintenant">Date et heure actuelles</button>
          <button v-if="embed.date" type="button" class="btn" @click="embed.date = ''">Retirer la date</button>
        </div>
      </details>
    </div>
  </details>
</template>
