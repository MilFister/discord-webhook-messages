<script setup>
// Carte d'embed de l'aperçu (docs/apercu-fidelite.md). Tout est rendu par des nœuds de texte Vue : jamais de HTML brut.
// Mise en forme par zone : complète (description, valeur de champ), en ligne (titre, nom de champ), texte brut (auteur, pied).
import { computed } from 'vue'
import TexteDiscord from './TexteDiscord.js'
import ImageApercu from './ImageApercu.vue'
import { champAffichable, classeRangee, couleurBarre, formaterDate, imageSure, lienSur, rangeesDeChamps } from '../discord/apercu.js'

const props = defineProps({
  embed: { type: Object, required: true },
  maintenant: { type: [Date, String, Number], default: null },
})

const texte = (v) => (typeof v === 'string' ? v : '')
const plein = (v) => texte(v).trim() !== ''
const e = computed(() => props.embed ?? {})
const auteur = computed(() => (e.value.author && typeof e.value.author === 'object' ? e.value.author : {}))
const couleur = computed(() => couleurBarre(e.value.color))
const lienTitre = computed(() => lienSur(e.value.url))
const lienAuteur = computed(() => lienSur(auteur.value.url))
const iconeAuteur = computed(() => imageSure(auteur.value.icon_url))
const miniature = computed(() => imageSure(e.value.thumbnail_url))
const grande = computed(() => imageSure(e.value.image_url))
const date = computed(() => formaterDate(e.value.timestamp, props.maintenant ?? new Date()))
const dateIso = computed(() => (date.value ? new Date(e.value.timestamp).toISOString() : undefined))
const champs = computed(() => (Array.isArray(e.value.fields) ? e.value.fields.filter(champAffichable) : []))
const rangees = computed(() =>
  rangeesDeChamps(champs.value, miniature.value !== '').map((r) => ({ classe: classeRangee(r.length), champs: r })),
)
const aPied = computed(() => plein(e.value.footer_text) || date.value !== '')
const aAuteur = computed(() => plein(auteur.value.name))
const LIEN = { target: '_blank', rel: 'noopener noreferrer nofollow' }
</script>

<template>
  <div class="em" :style="{ '--ec': couleur || undefined }">
    <div class="top3">
      <ImageApercu v-if="miniature" :src="miniature" alt="Miniature de l’embed" classe="th" />
      <div v-if="aAuteur" class="ea">
        <ImageApercu v-if="iconeAuteur" :src="iconeAuteur" alt="Icône de l’auteur" classe="ic" />
        <a v-if="lienAuteur" :href="lienAuteur" v-bind="LIEN">{{ texte(auteur.name) }}</a>
        <span v-else>{{ texte(auteur.name) }}</span>
      </div>
      <div v-if="plein(e.title)" class="et" :class="{ nl: !lienTitre }">
        <a v-if="lienTitre" :href="lienTitre" v-bind="LIEN"><TexteDiscord :source="texte(e.title)" en-ligne /></a>
        <TexteDiscord v-else :source="texte(e.title)" en-ligne />
      </div>
      <div v-if="plein(e.description)" class="ed"><TexteDiscord :source="texte(e.description)" :maintenant="maintenant" /></div>
      <div v-if="champs.length" class="fl">
        <template v-for="(r, i) in rangees" :key="i">
          <div v-for="(c, j) in r.champs" :key="i + '-' + j" :class="r.classe">
            <b><TexteDiscord :source="texte(c.name)" en-ligne /></b>
            <TexteDiscord :source="texte(c.value)" :maintenant="maintenant" />
          </div>
        </template>
      </div>
    </div>
    <ImageApercu v-if="grande" :src="grande" alt="Image de l’embed" classe="im" />
    <div v-if="aPied" class="ft">
      <span class="ftx">
        <span v-if="plein(e.footer_text)" class="ftt">{{ texte(e.footer_text) }}</span>
        <span v-if="plein(e.footer_text) && date" class="sep" aria-hidden="true">•</span>
        <time v-if="date" :datetime="dateIso">{{ date }}</time>
      </span>
    </div>
  </div>
</template>
