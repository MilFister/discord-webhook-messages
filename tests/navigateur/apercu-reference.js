// Outil de comparaison : affiche les 10 messages de référence (clair et sombre) avec les composants du site,
// et peut envoyer chacun vers un webhook de TEST collé à la main. Compatible CSP stricte : script externe, aucun style en ligne.
// Garde-fous : le lien n'est jamais enregistré (ni localStorage, ni URL, ni cookie), jamais affiché en entier ;
// la seule requête réseau est un POST vers Discord (envoyerMessage) ; aucune suppression n'existe ici.
import { createApp } from 'vue'
import ApercuMessage from '../../frontend/src/components/ApercuMessage.vue'
import { corpsVersEtat } from '../../frontend/src/discord/embeds.js'
import { analyserLien, lienTronque } from '../../frontend/src/discord/webhook.js'
import { envoyerMessage, messageEnvoi } from '../../frontend/src/discord/transport.js'
import MESSAGES, { CONTEXTE_REFERENCE } from '../../frontend/tests/fixtures/messages-reference.js'

const $ = (id) => document.getElementById(id)
const el = (nom, props = {}, ...enfants) => {
  const n = document.createElement(nom)
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
    else n.setAttribute(k, v)
  }
  n.append(...enfants)
  return n
}

let maintenant = null
const apps = []

function vue(parent, etat, theme, etiquette, titre) {
  const boite = el('div', { class: 'ref-vue' }, el('p', { class: 'l' }, titre))
  const cible = el('div')
  boite.append(cible)
  parent.append(boite)
  const props = {
    texte: etat.content, nom: etat.username, avatarUrl: etat.avatar_url, embeds: etat.embeds, theme, etiquette, maintenant,
  }
  const app = createApp(ApercuMessage, props)
  app.mount(cible)
  apps.push(app)
}

function dessiner() {
  const racine = $('messages')
  for (const a of apps.splice(0)) a.unmount()
  racine.replaceChildren()
  MESSAGES.forEach((m, i) => {
    const etat = corpsVersEtat(m.corps)
    const bouton = el('button', { type: 'button', class: 'btn' }, 'Envoyer ce message vers le webhook de test')
    bouton.addEventListener('click', () => envoyer(m, bouton))
    const paires = el('div', { class: 'ref-paires' })
    racine.append(
      el('section', { class: 'ref-msg', 'aria-labelledby': 'm-' + m.id },
        el('h2', { id: 'm-' + m.id }, `${i + 1}. ${m.titre}`),
        el('p', { class: 'ref-but' }, m.but),
        paires,
        bouton,
      ),
    )
    vue(paires, etat, 'light', `Aperçu en Discord clair : ${m.titre}`, 'Discord clair')
    vue(paires, etat, 'dark', `Aperçu en Discord sombre : ${m.titre}`, 'Discord sombre')
  })
}

function annoncer(niveau, texte) {
  const r = $('resultat')
  r.hidden = false
  r.dataset.niveau = niveau
  r.textContent = texte
}

async function envoyer(m, bouton) {
  const lien = analyserLien($('lien').value)
  if (!lien.ok) {
    annoncer('er', 'Collez d’abord le lien d’un webhook de test (zone « Lien du webhook de test », en haut de la page).')
    $('lien').focus()
    return
  }
  bouton.disabled = true
  annoncer('wa', `Envoi de « ${m.titre} »…`)
  // Même chemin que le site : corps → état → corps d'envoi (mentions jamais notifiées).
  const res = await envoyerMessage(lien, corpsVersEtat(m.corps))
  const msg = messageEnvoi(res)
  annoncer(msg.niveau, `${msg.icone} ${m.titre} : ${msg.titre} ${msg.texte}`.trim())
  bouton.disabled = false
}

$('lien').addEventListener('input', () => {
  const a = analyserLien($('lien').value)
  $('masque').textContent = a.ok ? `Webhook reconnu (${lienTronque(a)}).` : $('lien').value.trim() ? 'Ce n’est pas un lien de webhook.' : 'Aucun lien saisi.'
})
$('largeur').addEventListener('change', (e) => (document.querySelector('main').dataset.largeur = e.target.value))
$('maintenant').addEventListener('change', (e) => {
  maintenant = e.target.value === 'reel' ? null : CONTEXTE_REFERENCE.maintenant[e.target.value]
  dessiner()
})

document.querySelector('main').dataset.largeur = 'libre'
dessiner()
