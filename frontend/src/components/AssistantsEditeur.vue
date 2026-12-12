<script setup>
// Section « 4. Assistants » : protection des notifications, aide aux mentions, dates dynamiques.
// Les insertions se font au curseur de la zone de texte du message (prop `cible`, comme BarreOutils).
import { computed, ref } from 'vue'
import { message } from '../state/message.js'
import { inserer } from '../discord/format.js'
import {
  STYLES_DATE, TYPES_MENTION, contientMentionGenerale, formaterDateDiscord, secondesDepuis, texteDate, texteMention, validerIdentifiant,
} from '../discord/assistants.js'
import { LIMITES } from '../discord/limits.js'

const props = defineProps({ cible: { type: Function, required: true } })

const avertir = computed(() => !message.proteger && contientMentionGenerale(message.content))

function placer(texte) {
  const el = props.cible()
  if (!el || !texte) return
  const mod = inserer(el.selectionStart ?? el.value.length, el.selectionEnd ?? el.value.length, texte)
  el.focus()
  el.setRangeText(mod.insere, mod.de, mod.a, 'end')
  el.setSelectionRange(mod.debut, mod.fin)
  el.dispatchEvent(new Event('input', { bubbles: true }))
}

// ── Mention ──
const type = ref('role')
const identifiant = ref('')
const verifie = ref(false) // l'erreur n'apparaît qu'après avoir quitté le champ ou touché « Insérer la mention »
const verifId = computed(() => validerIdentifiant(identifiant.value))
const erreurId = computed(() => (verifie.value && !verifId.value.ok ? verifId.value.erreur : ''))
const champId = ref(null)

function insererMention() {
  verifie.value = true
  const texte = texteMention(type.value, identifiant.value)
  if (!texte) {
    champId.value?.focus()
    return
  }
  placer(texte)
}

// ── Date ──
const valeurDate = ref('')
const style = ref('f')
const maintenant = new Date()
const secondes = computed(() => secondesDepuis(valeurDate.value))
const libelleStyle = (s) => {
  const ex = secondes.value === null ? '' : formaterDateDiscord(secondes.value, s.code, { maintenant })
  return ex ? `${s.libelle} : « ${ex} »` : s.libelle
}
const dateChoisie = computed(() => secondes.value !== null)

function insererDate() {
  const texte = texteDate(valeurDate.value, style.value)
  if (texte) placer(texte)
}
</script>

<template>
  <section id="s4" class="sec" aria-labelledby="t-s4">
    <h2 id="t-s4">4. Assistants</h2>

    <label class="chk">
      <input id="proteger" v-model="message.proteger" type="checkbox" aria-describedby="aide-proteger" />
      <span>
        <b>Empêcher @everyone, @here et les mentions de notifier</b>
        <small id="aide-proteger">Coché par défaut : personne n’est prévenu par erreur. Décochez pour que les mentions envoient une notification.</small>
      </span>
    </label>
    <div id="alerte-tous" aria-live="polite" aria-atomic="true">
      <p v-if="avertir" class="note wa">
        <span aria-hidden="true">⚠</span>
        <span><b>Attention.</b> Le texte contient @everyone ou @here, et la protection est désactivée : tout le salon sera prévenu à l’envoi.</span>
      </p>
    </div>

    <details class="sub" open>
      <summary>@ Mention d’un rôle, d’un membre ou d’un salon</summary>
      <div class="assist">
        <div class="row">
          <label class="vh" for="mention-type">Type de mention</label>
          <select id="mention-type" v-model="type">
            <option v-for="t in TYPES_MENTION" :key="t.code" :value="t.code">{{ t.libelle }}</option>
          </select>
          <label class="vh" for="mention-id">Identifiant ({{ LIMITES.identifiantMin }} à {{ LIMITES.identifiantMax }} chiffres)</label>
          <input
            id="mention-id"
            ref="champId"
            v-model="identifiant"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            placeholder="Identifiant (chiffres)"
            :aria-invalid="erreurId ? 'true' : 'false'"
            :aria-describedby="erreurId ? 'mention-err' : undefined"
            @blur="verifie = identifiant !== ''"
          />
        </div>
        <p v-if="erreurId" id="mention-err" class="note er" role="alert">
          <span aria-hidden="true">✖</span><span>{{ erreurId }}</span>
        </p>
        <details class="sub aide-id">
          <summary>Comment trouver l’identifiant ?</summary>
          <div class="how">
            <div><b>1 · Mode développeur</b>Paramètres › Avancés › activez « Mode développeur ».</div>
            <div><b>2 · Copier</b>Appui long sur le nom › « Copier l’identifiant ».</div>
          </div>
          <p class="hint">Rôle : Paramètres du serveur › Rôles. Membre : appui long sur son nom. Salon : appui long sur le salon. Collez ensuite les chiffres dans le champ ci-dessus.</p>
        </details>
        <button type="button" class="btn full" @click="insererMention">Insérer la mention</button>
      </div>
    </details>

    <details class="sub" open>
      <summary>🕒 Date dynamique</summary>
      <div class="assist">
        <label class="l" for="date-valeur">Date et heure</label>
        <input id="date-valeur" v-model="valeurDate" type="datetime-local" />
        <label class="l" for="date-style">Comment l’afficher</label>
        <select id="date-style" v-model="style">
          <option v-for="s in STYLES_DATE" :key="s.code" :value="s.code">{{ libelleStyle(s) }}</option>
        </select>
        <p class="hint">Chacun voit la date à son heure, dans sa langue. Si vous choisissez « dans combien de temps », le message se met à jour tout seul.</p>
        <button
          type="button"
          class="btn full"
          :aria-disabled="dateChoisie ? 'false' : 'true'"
          :aria-describedby="dateChoisie ? undefined : 'date-pourquoi'"
          @click="dateChoisie && insererDate()"
        >
          Insérer la date
        </button>
        <p v-if="!dateChoisie" id="date-pourquoi" class="why">Choisissez d’abord une date et une heure.</p>
      </div>
    </details>
  </section>
</template>
