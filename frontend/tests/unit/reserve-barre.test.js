import { describe, expect, it, vi } from 'vitest'
import { poserHauteurBarre } from '../../src/reserveBarre.js'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const lire = (f) => readFileSync(resolve(process.cwd(), 'src/styles', f), 'utf8')
const mep = lire('mise-en-page.css')

describe('réserve de la barre collante', () => {
  it('est posée sur .app (après le pied de page), à la hauteur mesurée, 190 px en repli', () => {
    expect(mep).toMatch(/\.app\[data-ecran='editeur'\]:has\(\.bar:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*calc\(var\(--h-bar, 190px\) \+ 12px\)/)
  })
  it('n’a plus de réserve à partir de 768 px sur l’éditeur', () => {
    expect(mep).toMatch(/@media \(min-width: 768px\)[\s\S]*\.app\[data-ecran='editeur'\]:has\(\.bar:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*0;/)
  })
  it('reste active à toutes les largeurs sur l’écran d’envoi', () => {
    const horsMedia = mep.slice(0, mep.indexOf('@media'))
    expect(horsMedia).toMatch(/\.app:has\(\.bar-envoi:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*calc\(var\(--h-bar, 190px\)/)
  })
  it('ne réserve rien sous le pied de page après un envoi réussi (barre de l’éditeur masquée, pas de .bar-envoi)', () => {
    expect(mep).not.toMatch(/(^|\n)\.app:has\(\.bar:not\(\.demo\)\)/)
    expect(mep).not.toMatch(/\n\s+\.app:has\(\.bar:not\(\.demo\)\)\s*\{\s*padding-bottom:\s*0/)
    expect(readFileSync(resolve(process.cwd(), 'src/App.vue'), 'utf8')).toContain(':data-ecran="ecran"')
  })
  it('n’est plus posée sur .layout ni .page-envoi', () => {
    expect(mep).not.toMatch(/\.layout\s*\{\s*padding-bottom:\s*130px/)
    expect(lire('editeur.css')).not.toMatch(/\.page-envoi\s*\{[^}]*padding-bottom/)
  })

  it('mesure la barre avec un ResizeObserver et pose --h-bar sur .app par le CSSOM', () => {
    let rappel
    const disconnect = vi.fn()
    vi.stubGlobal('ResizeObserver', class { constructor(cb) { rappel = cb } observe() {} disconnect() { disconnect() } })
    const app = document.createElement('div'); app.className = 'app'
    const barre = document.createElement('div'); app.appendChild(barre)
    let h = 120.2
    barre.getBoundingClientRect = () => ({ height: h })
    const arreter = poserHauteurBarre(barre)
    expect(app.style.getPropertyValue('--h-bar')).toBe('121px')
    h = 200; rappel()
    expect(app.style.getPropertyValue('--h-bar')).toBe('200px')
    expect(app.getAttribute('style')).toContain('--h-bar')
    arreter()
    expect(disconnect).toHaveBeenCalled()
    expect(app.style.getPropertyValue('--h-bar')).toBe('')
    vi.unstubAllGlobals()
  })
})
