// « Modification seule » côté interface (architecture §18.9.3) : lecture du texte source des états et des écrans des
// messages suivis. Complète les tests dynamiques de ecrans-suivis.test.js (méthodes réellement envoyées).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { HASHS, ECRANS_CONNECTES, nomDepuisHash } from '../../src/state/route.js'

const lire = (f) => readFileSync(resolve(process.cwd(), 'src', f), 'utf8')
const ETATS = ['state/suivis.js', 'state/declarationSuivi.js', 'state/modificationSuivi.js']
const COMPOSANTS = ['OngletSuivis', 'CarteSuivi', 'DeclarationSuivi', 'AideLienMessage', 'EcranModificationSuivi', 'ConfirmeModificationSuivi', 'PiecesJointesSuivi'].map((c) => `components/${c}.vue`)

describe('états et écrans des messages suivis : aucune écriture vers Discord', () => {
  for (const f of [...ETATS, ...COMPOSANTS]) {
    it(`${f} : ni DELETE, ni fetch direct, ni envoi`, () => {
      const src = lire(f)
      expect(src).not.toMatch(/\bDELETE\b/)
      expect(src).not.toMatch(/\bfetch\(/)
      expect(src).not.toMatch(/transport\.js|state\/envoi/)
      expect(src).not.toMatch(/\benvoyer\(|envoyerMessage/)
      expect(src).not.toMatch(/discord\.com\/api\/v\d|webhooks\/\$\{/) // l'adresse de Discord n'est écrite que dans discord/suivi.js
    })
  }

  it('les composants n’ont ni v-html, ni attribut style en ligne, ni lien vers l’envoi', () => {
    for (const f of COMPOSANTS) {
      const src = lire(f)
      const gabarit = src.slice(src.indexOf('<template>'))
      expect(gabarit, f).not.toMatch(/v-html/)
      expect(gabarit, f).not.toMatch(/\sstyle=|:style=/)
      expect(gabarit, f).not.toMatch(/#\/envoi|#\/editeur/)
    }
  })

  it('l’état de modification n’importe ni le message, ni le brouillon, ni les fichiers de l’éditeur normal', () => {
    const src = lire('state/modificationSuivi.js')
    expect(src).not.toMatch(/from '\.\/(message|brouillon|fichiers|destination|bibliotheque)\.js'/)
    expect(src).not.toMatch(/(local|session)Storage\./)
    for (const f of ETATS) expect(lire(f)).not.toMatch(/(local|session)Storage\./)
  })

  it('l’écran de modification n’utilise aucun composant d’envoi', () => {
    const src = lire('components/EcranModificationSuivi.vue')
    for (const interdit of ['ChoixWebhook', 'FichiersEditeur', 'OptionsEnvoi', 'EnregistrerMessage', 'EnvoiMessage', 'ConfirmeNouveau']) expect(src).not.toContain(interdit)
  })

  it('nom et avatar : jamais de v-model sur l’identité', () => {
    expect(lire('components/EcranModificationSuivi.vue')).not.toMatch(/v-model="edition\.identite/)
  })
})

describe('routes des messages suivis', () => {
  it('deux hashs, réservés aux comptes connectés, sans identifiant ni lien', () => {
    expect(HASHS['bibliotheque-suivis']).toBe('#/bibliotheque/suivis')
    expect(HASHS['suivi-modification']).toBe('#/suivi/modification')
    expect(ECRANS_CONNECTES).toContain('bibliotheque-suivis')
    expect(ECRANS_CONNECTES).toContain('suivi-modification')
    expect(nomDepuisHash('#/bibliotheque/suivis')).toBe('bibliotheque-suivis')
    expect(nomDepuisHash('#/suivi/modification')).toBe('suivi-modification')
    for (const h of [HASHS['bibliotheque-suivis'], HASHS['suivi-modification']]) expect(h).not.toMatch(/\d|discord|webhook/i)
  })
})
