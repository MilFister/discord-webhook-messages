// Page de démonstration des styles (développement seulement, hors build) : petits réglages sans style en ligne.
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]

// Sélecteur de thème du site (◐ ☀ ☾) : même API que l'application (theme-init.js).
const choix = window.dwmTheme ? window.dwmTheme.get() : 'auto'
for (const r of $$('input[name=theme]')) {
  r.checked = r.value === choix
  r.addEventListener('change', () => window.dwmTheme && window.dwmTheme.set(r.value))
}

// Jauges : --p posé par le DOM (CSSOM), jamais d'attribut style dans le HTML.
for (const i of $$('.lim .t i[data-p]')) i.style.setProperty('--p', i.dataset.p)

// Thème de l'aperçu : attribut sur le conteneur .dc ; absent = comme le site.
for (const r of $$('input[name=pv]')) {
  r.addEventListener('change', () => {
    const dc = $('#dc-demo')
    if (r.value) dc.dataset.dTheme = r.value
    else delete dc.dataset.dTheme
  })
}

// Onglets Éditer / Aperçu (mobile).
const layout = $('#mise-en-page')
for (const [id, vue] of [['tab-ed', 'edition'], ['tab-ap', 'apercu']]) {
  $('#' + id).addEventListener('click', () => {
    layout.dataset.onglet = vue
    $('#tab-ed').setAttribute('aria-selected', String(vue === 'edition'))
    $('#tab-ap').setAttribute('aria-selected', String(vue === 'apercu'))
  })
}

// Spoilers : un toucher les révèle.
for (const s of $$('.spo[role=button]')) {
  const bascule = () => s.setAttribute('aria-pressed', String(s.getAttribute('aria-pressed') !== 'true'))
  s.addEventListener('click', bascule)
  s.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bascule() } })
}

// Boîte de dialogue.
const dlg = $('#dlg')
$('#ouvrir-dlg').addEventListener('click', () => { dlg.hidden = false; $('#fermer-dlg').focus() })
$('#fermer-dlg').addEventListener('click', () => { dlg.hidden = true; $('#ouvrir-dlg').focus() })

// Couleur libre d'un embed : variable --ec posée par le DOM (CSSOM), jamais d'attribut style dans le HTML.
for (const e of $$('[data-ec]')) e.style.setProperty('--ec', e.dataset.ec)
