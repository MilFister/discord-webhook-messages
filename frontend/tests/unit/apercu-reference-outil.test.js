// Garde-fous de l'outil tests/navigateur/apercu-reference.html (non livré) : CSP stricte, pas de script ni de style en ligne,
// aucun enregistrement du lien du webhook, aucune suppression possible.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const lire = (f) => readFileSync(resolve(import.meta.dirname, '../../../tests/navigateur', f), 'utf8')
const html = lire('apercu-reference.html')
const jsBrut = lire('apercu-reference.js')
const js = jsBrut.replace(/^\s*\/\/.*$/gm, '') // sans les commentaires

describe('outil de comparaison avec Discord', () => {
  it('a une CSP stricte, sans script ni style en ligne', () => {
    const csp = /Content-Security-Policy" content="([^"]+)"/.exec(html)[1]
    expect(csp).toContain("script-src 'self'")
    expect(csp).toContain("style-src 'self'")
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/)
    expect(csp).toMatch(/connect-src https:\/\/discord\.com/)
    const corps = html.replace(/<!--[\s\S]*?-->/g, '')
    expect(corps).not.toMatch(/<script(?![^>]*\ssrc=)/i)
    expect(corps).not.toMatch(/<style|\sstyle=|\son[a-z]+=/i)
  })

  it('n’enregistre jamais le lien et ne sait pas supprimer', () => {
    expect(js).not.toMatch(/localStorage|sessionStorage|document\.cookie|indexedDB|history\.(push|replace)State|location\./)
    expect(js).not.toMatch(/DELETE|supprimer|\.delete\(/i)
    expect(js).not.toMatch(/innerHTML|v-html/)
    expect(html).toMatch(/id="lien" type="password"/)
    expect(html).toMatch(/autocomplete="off"/)
  })

  it('passe par envoyerMessage (POST, mentions jamais notifiées)', () => {
    expect(js).toContain('envoyerMessage(lien, corpsVersEtat(m.corps))')
  })
})
