<script setup>
// Un champ d'embed : carte repliable details.fld (nom, valeur, « Afficher en ligne ») et ses actions.
// Les actions sont remontées à la carte de l'embed, qui change la liste, annonce et gère le focus.
// Les erreurs arrivent en textes (et non en listes) pour que les 25 champs ne se redessinent pas à chaque frappe ailleurs.
import { computed, ref } from 'vue'

const props = defineProps({
  champ: { type: Object, required: true },
  index: { type: Number, required: true },
  nombre: { type: Number, required: true },
  base: { type: String, required: true }, // identifiant du champ, dérivé des identifiants locaux
  ouvertDepart: { type: Boolean, default: false },
  erreurNom: { type: String, default: '' },
  erreurValeur: { type: String, default: '' },
  limiteId: { type: String, default: undefined }, // explication affichée quand on ne peut plus dupliquer
  peutDupliquer: { type: Boolean, default: true },
})
const emit = defineEmits(['monter', 'descendre', 'dupliquer', 'supprimer'])

const ouvert = ref(props.ouvertDepart)
const bascule = () => (ouvert.value = !ouvert.value)

const nom = computed(() => props.champ.name.trim())
const nomCourt = computed(() => nom.value || `Champ ${props.index + 1}`)
const valeurCourte = computed(() => props.champ.value.trim() || 'Valeur vide')
const nomGroupe = computed(() => `Actions sur le champ ${nom.value ? '« ' + nom.value + ' »' : props.index + 1}`)
const id = (s) => `${props.base}-${s}`

// Monter / Descendre aux bornes : une seule phrase visible, reliée aux boutons indisponibles.
const peutMonter = computed(() => props.index > 0)
const peutDescendre = computed(() => props.index < props.nombre - 1)
const phrasePosition = computed(() =>
  props.nombre <= 1 ? 'Seul élément : rien à déplacer.'
    : !peutMonter.value ? 'Déjà en première position.'
      : !peutDescendre.value ? 'Déjà en dernière position.' : '',
)

// Un bouton indisponible garde le focus (aria-disabled) : on ignore simplement le clic.
const agir = (e, ok, nomEvent) => {
  if (ok) emit(nomEvent)
}
</script>

<template>
  <details class="fld" :open="ouvert">
    <summary :id="id('resume')" @click.prevent="bascule">
      <span class="t">
        <b>{{ nomCourt }}<span v-if="champ.inline" class="chip">en ligne</span></b>
        <span class="v">{{ valeurCourte }}</span>
      </span>
    </summary>
    <div v-if="ouvert" class="in">
      <label class="l" :for="id('nom')">Nom du champ</label>
      <input
        :id="id('nom')"
        v-model="champ.name"
        type="text"
        autocomplete="off"
        :aria-invalid="erreurNom ? 'true' : 'false'"
        :aria-describedby="erreurNom ? id('err-nom') : undefined"
      />
      <p v-if="erreurNom" :id="id('err-nom')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreurNom }}</span></p>
      <label class="l" :for="id('valeur')">Valeur</label>
      <textarea
        :id="id('valeur')"
        v-model="champ.value"
        :aria-invalid="erreurValeur ? 'true' : 'false'"
        :aria-describedby="erreurValeur ? id('err-valeur') : undefined"
      ></textarea>
      <p v-if="erreurValeur" :id="id('err-valeur')" class="note er"><span aria-hidden="true">✖</span><span>{{ erreurValeur }}</span></p>
      <label class="chk">
        <input v-model="champ.inline" type="checkbox" />
        <span>Afficher en ligne<small>À côté des autres champs en ligne</small></span>
      </label>
      <div class="acts" role="group" :aria-label="nomGroupe">
        <button
          :id="id('monter')" type="button" class="btn"
          :aria-disabled="peutMonter ? 'false' : 'true'"
          :aria-describedby="peutMonter ? undefined : id('position')"
          @click="agir($event, peutMonter, 'monter')"
        >↑ Monter</button>
        <button
          :id="id('descendre')" type="button" class="btn"
          :aria-disabled="peutDescendre ? 'false' : 'true'"
          :aria-describedby="peutDescendre ? undefined : id('position')"
          @click="agir($event, peutDescendre, 'descendre')"
        >↓ Descendre</button>
        <button
          :id="id('dupliquer')" type="button" class="btn"
          :aria-disabled="peutDupliquer ? 'false' : 'true'"
          :aria-describedby="peutDupliquer ? undefined : limiteId"
          @click="agir($event, peutDupliquer, 'dupliquer')"
        >⧉ Dupliquer</button>
        <button :id="id('supprimer')" type="button" class="btn dng" @click="emit('supprimer')">✕ Supprimer le champ</button>
      </div>
      <p v-if="phrasePosition" :id="id('position')" class="hint">{{ phrasePosition }}</p>
    </div>
  </details>
</template>
