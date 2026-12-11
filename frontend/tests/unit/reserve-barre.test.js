import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const lire = (f) => readFileSync(resolve(process.cwd(), 'src/styles', f), 'utf8')
const mep = lire('mise-en-page.css')

describe('réserve de la barre collante', () => {
  it('est posée sur .app (après le pied de page), avec la zone de sécurité', () => {
    expect(mep).toMatch(/\.app:has\(\.bar:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*calc\(190px \+ env\(safe-area-inset-bottom\)\)/)
  })
  it('reste active à toutes les largeurs sur l’écran d’envoi', () => {
    expect(mep).toMatch(/\.app:has\(\.bar-envoi:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*calc\(190px/)
  })
  it('n’est plus posée sur .layout ni .page-envoi', () => {
    expect(mep).not.toMatch(/\.layout\s*\{\s*padding-bottom:\s*130px/)
    expect(lire('editeur.css')).not.toMatch(/\.page-envoi\s*\{[^}]*padding-bottom/)
  })
})
