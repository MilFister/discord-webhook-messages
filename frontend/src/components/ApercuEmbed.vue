<script setup>
// Un embed dans l'aperçu, à la manière de Discord. Aucun HTML n'est injecté : tout passe par des nœuds texte Vue.
// Les images ne sont chargées que si l'adresse est en https ; sinon rien n'est affiché.
import { computed, ref, watch } from 'vue'
import TexteDiscord from './TexteDiscord.js'
import { adresseHttp } from '../discord/markdown.js'
import { adresseHttps, dateAffichee, rangeesChamps } from '../discord/embeds.js'

const props = defineProps({ embed: { type: Object, required: true } })

const net = (v) => String(v ?? '').trim()
const titre = computed(() => net(props.embed.titre))
const lienTitre = computed(() => (titre.value && adresseHttp(net(props.embed.url)) ? net(props.embed.url) : ''))
const auteur = computed(() => net(props.embed.auteur.nom))
const lienAuteur = computed(() => (adresseHttp(net(props.embed.auteur.url)) ? net(props.embed.auteur.url) : ''))
const description = computed(() => net(props.embed.description))
const rangees = computed(() => rangeesChamps(props.embed.champs))
const pied = computed(() => net(props.embed.pied.texte))
const date = computed(() => dateAffichee(props.embed.date))
const piedComplet = computed(() => [pied.value, date.value].filter(Boolean).join(' • '))
const couleur = computed(() => (/^#[0-9a-f]{6}$/i.test(props.embed.couleur) ? props.embed.couleur : undefined))

// Une image qui ne charge pas disparaît (comme dans Discord) ; on retente si l'adresse change.
const casse = ref({ image: false, miniature: false, auteur: false, pied: false })
const https = (v) => (adresseHttps(net(v)) ? net(v) : '')
const adresses = computed(() => ({
  image: https(props.embed.image),
  miniature: https(props.embed.miniature),
  auteur: auteur.value ? https(props.embed.auteur.icone) : '',
  pied: pied.value ? https(props.embed.pied.icone) : '',
}))
watch(adresses, (n, o) => {
  for (const k of Object.keys(n)) if (n[k] !== o[k]) casse.value[k] = false
})
const src = (k) => (casse.value[k] ? '' : adresses.value[k])
</script>

<template>
  <div class="em" :style="couleur ? { '--ec': couleur } : undefined">
    <div v-if="auteur" class="ea">
      <img v-if="src('auteur')" class="ic" :src="src('auteur')" alt="" referrerpolicy="no-referrer" loading="lazy" @error="casse.auteur = true" />
      <a v-if="lienAuteur" :href="lienAuteur" target="_blank" rel="noopener noreferrer">{{ auteur }}</a>
      <span v-else>{{ auteur }}</span>
    </div>
    <div class="top3">
      <img v-if="src('miniature')" class="th" :src="src('miniature')" alt="Miniature de l’embed" referrerpolicy="no-referrer" loading="lazy" @error="casse.miniature = true" />
      <div v-if="titre" class="et" :class="{ nl: !lienTitre }">
        <a v-if="lienTitre" :href="lienTitre" target="_blank" rel="noopener noreferrer">{{ titre }}</a>
        <template v-else>{{ titre }}</template>
      </div>
      <div v-if="description" class="ed"><TexteDiscord :source="description" /></div>
    </div>
    <div v-if="rangees.length" class="fl">
      <div v-for="(r, i) in rangees" :key="i" class="fr" :style="{ '--n': r.length }">
        <div v-for="c in r" :key="c.cle" class="fc">
          <b>{{ c.nom.trim() }}</b>
          <TexteDiscord :source="c.valeur.trim()" />
        </div>
      </div>
    </div>
    <img v-if="src('image')" class="im" :src="src('image')" alt="Image de l’embed" referrerpolicy="no-referrer" loading="lazy" @error="casse.image = true" />
    <div v-if="piedComplet" class="ft">
      <img v-if="src('pied')" class="ic" :src="src('pied')" alt="" referrerpolicy="no-referrer" loading="lazy" @error="casse.pied = true" />
      <span>{{ piedComplet }}</span>
    </div>
  </div>
</template>
