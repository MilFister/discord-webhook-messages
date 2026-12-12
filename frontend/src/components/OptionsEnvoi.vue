<script setup>
// Options d'envoi, partagées par l'éditeur (section 7) et l'écran d'envoi : elles lisent et écrivent le MÊME état
// (`message`), donc ce qui est réglé d'un côté apparaît de l'autre. `variante` : 'editeur' | 'envoi'.
// En variante « envoi », l'interrupteur « Protéger les notifications » est ajouté (même état `proteger`).
import { computed, ref } from 'vue'
import { LIMITES, compter } from '../discord/limits.js'
import { validerFil, validerTitreForum } from '../discord/options.js'
import { message } from '../state/message.js'
import { contientMentionGenerale } from '../discord/assistants.js'

const props = defineProps({ variante: { type: String, default: 'editeur' } })
const envoi = computed(() => props.variante === 'envoi')
const p = (id) => `${props.variante}-${id}`

const verifFil = computed(() => validerFil(message.filId))
const verifTitre = computed(() => validerTitreForum(message.forumTitre))
const nbTitre = computed(() => compter(message.forumTitre.trim()))
const titreTrop = computed(() => nbTitre.value > LIMITES.filTitre)
const exclusion = ref('')
const avertirTous = computed(() => !message.proteger && contientMentionGenerale(message.content))

function changerFil(e) {
  message.fil = e.target.checked
  exclusion.value = ''
  if (message.fil && message.forum) {
    message.forum = false
    exclusion.value = '« Créer un post de forum » a été décoché : un message part dans un fil ou crée un post, pas les deux.'
  }
}
function changerForum(e) {
  message.forum = e.target.checked
  exclusion.value = ''
  if (message.forum && message.fil) {
    message.fil = false
    exclusion.value = '« Publier dans un fil » a été décoché : un message part dans un fil ou crée un post, pas les deux.'
  }
}
</script>

<template>
  <section :id="envoi ? undefined : 's7'" class="sec options-envoi" :aria-labelledby="p('t')">
    <h2 :id="p('t')">{{ envoi ? 'Options d’envoi' : '7. Options d’envoi' }}</h2>

    <label v-if="envoi" class="sw">
      <span>Protéger les notifications<small :id="p('aide-proteger')">@everyone, @here et les mentions ne préviendront personne.</small></span>
      <input v-model="message.proteger" type="checkbox" :aria-describedby="p('aide-proteger')" />
    </label>
    <div v-if="envoi" :id="p('alerte-tous')" aria-live="polite" aria-atomic="true">
      <p v-if="avertirTous" class="note wa">
        <span aria-hidden="true">⚠</span>
        <span><b>Attention.</b> Le texte contient @everyone ou @here, et la protection est désactivée : tout le salon sera prévenu à l’envoi.</span>
      </p>
    </div>

    <label class="sw">
      <span>Envoi silencieux<small :id="p('aide-silencieux')">Pas de notification pour ce message.</small></span>
      <input v-model="message.silencieux" type="checkbox" :aria-describedby="p('aide-silencieux')" />
    </label>

    <label class="sw">
      <span>Masquer l’aperçu des liens<small :id="p('aide-liens')">Pas de carte pour les liens du texte.</small></span>
      <input v-model="message.masquerLiens" type="checkbox" :aria-describedby="p('aide-liens')" />
    </label>

    <div class="sw-x">
      <label class="sw">
        <span>Publier dans un fil<small :id="p('aide-fil')">Le message part dans un fil existant.</small></span>
        <input :checked="message.fil" type="checkbox" :aria-describedby="p('aide-fil')" @change="changerFil" />
      </label>
      <div v-if="message.fil" class="more">
        <label class="l" :for="p('fil-id')">Identifiant du fil</label>
        <input
          :id="p('fil-id')"
          v-model="message.filId"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          placeholder="Identifiant du fil (chiffres)"
          :aria-invalid="verifFil.ok ? 'false' : 'true'"
          :aria-describedby="p('aide-fil-id') + (verifFil.ok ? '' : ' ' + p('err-fil'))"
        />
        <p :id="p('aide-fil-id')" class="hint">Dans Discord : appui long sur le fil › Copier l’identifiant du fil.</p>
        <p v-if="!verifFil.ok" :id="p('err-fil')" class="note er"><span aria-hidden="true">✖</span><span>{{ verifFil.erreur }}</span></p>
      </div>
    </div>

    <div class="sw-x">
      <label class="sw">
        <span>Créer un post de forum<small :id="p('aide-forum')">Pour un salon forum : un titre est demandé.</small></span>
        <input :checked="message.forum" type="checkbox" :aria-describedby="p('aide-forum')" @change="changerForum" />
      </label>
      <div v-if="message.forum" class="more">
        <label class="l" :for="p('forum-titre')">Titre du post</label>
        <input
          :id="p('forum-titre')"
          v-model="message.forumTitre"
          type="text"
          autocomplete="off"
          placeholder="Titre du post de forum"
          :aria-invalid="verifTitre.ok ? 'false' : 'true'"
          :aria-describedby="p('cnt-titre') + (verifTitre.ok ? '' : ' ' + p('err-titre'))"
        />
        <p :id="p('cnt-titre')" class="cnt" :class="{ over: titreTrop }">{{ titreTrop ? '✖ ' : '' }}{{ nbTitre.toLocaleString('fr-FR') }} / {{ LIMITES.filTitre.toLocaleString('fr-FR') }}</p>
        <p v-if="!verifTitre.ok" :id="p('err-titre')" class="note er"><span aria-hidden="true">✖</span><span>{{ verifTitre.erreur }}</span></p>
      </div>
    </div>

    <p class="hint">« Publier dans un fil » et « Créer un post de forum » s’excluent : en choisir un décoche l’autre.</p>
    <p class="hint" aria-live="polite" data-exclusion>{{ exclusion }}</p>

    <p v-if="!envoi" class="hint">
      La protection des notifications est réglée plus haut, dans « Assistants » : elle est <b>{{ message.proteger ? 'activée' : 'désactivée' }}</b>.
    </p>
  </section>
</template>
