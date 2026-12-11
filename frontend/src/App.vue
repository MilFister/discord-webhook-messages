<script setup>
import { onMounted, ref } from 'vue'

const version = __APP_VERSION__
const API_ETAT = 'api/index.php?route=etat'

const choix = ref(window.dwmTheme ? window.dwmTheme.get() : 'auto')
const themes = [
  { id: 'auto', symbole: '◐', nom: 'Automatique' },
  { id: 'light', symbole: '☀', nom: 'Clair' },
  { id: 'dark', symbole: '☾', nom: 'Sombre' },
]
function choisir(id) {
  choix.value = id
  if (window.dwmTheme) window.dwmTheme.set(id)
}

// Chargement : 'attente' | 'ok' | 'erreur'
const statut = ref('attente')
const etat = ref(null)
async function charger() {
  statut.value = 'attente'
  try {
    const rep = await fetch(API_ETAT, { headers: { Accept: 'application/json' } })
    const json = await rep.json()
    if (!rep.ok || !json || !json.ok || !json.data) throw new Error('réponse inattendue')
    etat.value = json.data
    statut.value = 'ok'
  } catch (e) {
    etat.value = null
    statut.value = 'erreur'
  }
}
onMounted(charger)

const libelleBase = {
  ok: ['Joignable', true],
  unreachable: ['Injoignable', false],
  not_configured: ['Non configurée', false],
}
</script>

<template>
  <div class="app">
    <header class="top">
      <div class="brand">
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
          <rect class="logo-bg" width="34" height="34" rx="11" />
          <path class="logo-fg" d="M8 17 27 8l-5 19-5.5-6.7z" />
          <path class="logo-ln" d="M16.5 20.3 27 8" />
        </svg>
        <span>Discord Webhook <i>Messages</i></span>
      </div>
      <fieldset class="theme">
        <legend class="vh">Thème du site</legend>
        <label v-for="t in themes" :key="t.id">
          <input type="radio" name="theme" :value="t.id" :checked="choix === t.id" @change="choisir(t.id)" />
          <span aria-hidden="true">{{ t.symbole }}</span>
          <span class="vh">Thème {{ t.nom.toLowerCase() }}</span>
        </label>
      </fieldset>
    </header>

    <main class="page">
      <section class="sec">
        <h1>Bienvenue</h1>
        <p>Composez des messages Discord et envoyez-les par webhook, directement depuis votre navigateur.</p>
        <div class="note in" role="note">
          <span aria-hidden="true">ℹ</span>
          <span><b>Version de test v{{ version }}.</b> Cette page prouve seulement que l’installation fonctionne. L’éditeur de messages arrive dans les prochaines versions.</span>
        </div>
      </section>

      <section class="sec" aria-labelledby="titre-etat">
        <h2 id="titre-etat">État du site</h2>
        <div aria-live="polite">
          <p v-if="statut === 'attente'" class="hint">Vérification en cours…</p>

          <template v-else-if="statut === 'ok'">
            <ul class="etat">
              <li><span class="k">Version</span><span>{{ etat.version }}</span></li>
              <li>
                <span class="k">Installation</span>
                <span v-if="etat.installed" class="good">✔ Faite</span>
                <span v-else>
                  <span class="badv">✖ Pas encore faite</span>
                  — <a class="link" href="install.php">Lancer l’installation</a>
                </span>
              </li>
              <li>
                <span class="k">Base de données</span>
                <span :class="(libelleBase[etat.database] || [])[1] ? 'good' : 'badv'">
                  {{ (libelleBase[etat.database] || [])[1] ? '✔' : '✖' }}
                  {{ (libelleBase[etat.database] || ['État inconnu'])[0] }}
                </span>
              </li>
            </ul>
          </template>

          <div v-else class="note er" role="alert">
            <span aria-hidden="true">✖</span>
            <span>
              Impossible de joindre le serveur du site (erreur réseau ou réponse invalide).
              <button type="button" class="btn" @click="charger">Réessayer</button>
            </span>
          </div>
        </div>
      </section>
    </main>

    <footer class="foot">
      Service non affilié à Discord · Réservé aux 15 ans et plus<br />
      <span class="ver">Version {{ version }}</span>
    </footer>
  </div>
</template>
