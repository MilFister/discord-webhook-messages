<script setup>
// Pages légales (maquette docs/maquettes/pages-legales.html) : sommaire, quatre sections, texte de src/legal/textes.js.
// Une adresse par section (#/legal/mentions…) : le pied de page y mène, le bouton Retour du navigateur marche,
// et l'écran fait défiler jusqu'à la section demandée.
import { nextTick, onBeforeUnmount, onMounted, watch } from 'vue'
import { SECTIONS } from '../legal/textes.js'
import { analyser, adresseValide } from '../legal/inline.js'
import { chargerLegal, legal } from '../state/legal.js'
import { HASHS, route } from '../state/route.js'
import TexteLegal from './TexteLegal.vue'

const SECTION_DE_ROUTE = {
  'legal-mentions': 'mentions',
  'legal-confidentialite': 'confidentialite',
  'legal-cgu': 'cgu',
  'legal-contact': 'contact',
}
const ROUTE_DE_SECTION = Object.fromEntries(Object.entries(SECTION_DE_ROUTE).map(([r, s]) => [s, r]))
const LIBELLES_SOMMAIRE = { mentions: 'Mentions légales', confidentialite: 'Confidentialité', cgu: 'CGU', contact: 'Contact' }
const lien = (id) => HASHS[ROUTE_DE_SECTION[id]]
const TEL = (texte) => analyser(texte)
// Un paragraphe réduit à « **{{contact}}** » devient le bouton de la maquette (✉ adresse).
const estBoutonContact = (b) => b.t === 'p' && b.lignes.length === 1 && b.lignes[0] === '**{{contact}}**'

function aller() {
  const id = SECTION_DE_ROUTE[route.value]
  const cible = id ? document.getElementById(id) : null
  if (cible) {
    cible.scrollIntoView?.({ block: 'start' })
    cible.setAttribute('tabindex', '-1')
    cible.focus({ preventScroll: true })
  } else {
    window.scrollTo?.(0, 0)
    const h1 = document.querySelector('header h1')
    if (h1) {
      h1.setAttribute('tabindex', '-1')
      h1.focus()
    }
  }
}
// Un clic sur un lien dont le href égale déjà l'adresse en cours ne déclenche pas hashchange : on relance aller()
// à la main (sommaire, « ↑ Haut de la page », pied de page). Touches de modification : comportement du navigateur.
function surClic(e) {
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
  const a = e.target instanceof Element ? e.target.closest('.toc a, .legal a.lnkrow, nav.foot-liens a') : null
  if (!a || a.target === '_blank') return
  const href = a.getAttribute('href')
  if (!href || !href.startsWith('#/legal') || href !== location.hash) return
  e.preventDefault()
  aller()
}
onMounted(() => {
  chargerLegal()
  nextTick(aller)
  document.addEventListener('click', surClic)
})
onBeforeUnmount(() => document.removeEventListener('click', surClic))
watch(route, () => nextTick(aller))
</script>

<template>
  <div class="legal">
    <nav class="toc" aria-label="Pages légales">
      <a v-for="s in SECTIONS" :key="s.id" :href="lien(s.id)" :aria-current="SECTION_DE_ROUTE[route] === s.id ? 'location' : undefined">{{ LIBELLES_SOMMAIRE[s.id] }}</a>
    </nav>

    <article v-for="s in SECTIONS" :id="s.id" :key="s.id" class="sec doc" :aria-labelledby="s.id + '-titre'">
      <h2 :id="s.id + '-titre'">{{ s.titre }}</h2>
      <p class="upd">{{ s.maj }}</p>
      <template v-for="(b, i) in s.blocs" :key="i">
        <h3 v-if="b.t === 'h3'"><TexteLegal :segments="TEL(b.texte)" /></h3>
        <p v-else-if="estBoutonContact(b)">
          <a v-if="adresseValide(legal.contact)" class="btn pri" :href="'mailto:' + legal.contact">✉ {{ legal.contact }}</a>
          <strong v-else><TexteLegal :segments="TEL(b.lignes[0])" /></strong>
        </p>
        <p v-else-if="b.t === 'p'">
          <template v-for="(l, j) in b.lignes" :key="j">
            <br v-if="j > 0" />
            <TexteLegal :segments="TEL(l)" />
          </template>
        </p>
        <ul v-else-if="b.t === 'ul'">
          <li v-for="(it, j) in b.items" :key="j"><TexteLegal :segments="TEL(it)" /></li>
        </ul>
        <dl v-else-if="b.t === 'dl'">
          <template v-for="(e, j) in b.entrees" :key="j">
            <dt><TexteLegal :segments="TEL(e.terme)" /></dt>
            <dd>
              <template v-for="(l, k) in e.lignes" :key="k">
                <br v-if="k > 0" />
                <TexteLegal :segments="TEL(l)" />
              </template>
            </dd>
          </template>
        </dl>
        <div v-else-if="b.t === 'table'" class="table-legal" role="region" :aria-label="'Tableau : ' + b.entetes[0]" tabindex="0">
          <table>
            <thead>
              <tr>
                <th v-for="(h, j) in b.entetes" :key="j" scope="col"><TexteLegal :segments="TEL(h)" /></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(ligne, j) in b.lignes" :key="j">
                <td v-for="(c, k) in ligne" :key="k"><TexteLegal :segments="TEL(c)" /></td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>

      <template v-if="s.id === 'mentions'">
        <a class="lnkrow" href="licences.txt">Licences des bibliothèques et polices (licences.txt)</a>
      </template>
      <p v-if="s.id === 'confidentialite'">
        <a class="btn" href="#/compte/export">Exporter mes données</a>
      </p>
      <a class="lnkrow" :href="HASHS.legal">↑ Haut de la page</a>
    </article>
  </div>
</template>
