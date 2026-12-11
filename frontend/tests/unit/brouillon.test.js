import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { message, reinitialiser } from '../../src/state/message.js'
import {
  CLE_BROUILLON,
  demarrerSauvegarde,
  ecrireBrouillon,
  effacerBrouillon,
  lireBrouillon,
  restaurerBrouillon,
} from '../../src/state/brouillon.js'

beforeEach(() => {
  localStorage.clear()
  reinitialiser()
})
afterEach(() => vi.useRealTimers())

describe('brouillon sur l’appareil', () => {
  it('sauvegarde puis restaure texte, nom et avatar', () => {
    Object.assign(message, { content: 'Salut 😀', username: 'Bot', avatar_url: 'https://exemple.fr/a.png' })
    expect(ecrireBrouillon()).toBe(true)
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON)).v).toBe(1)
    reinitialiser()
    expect(restaurerBrouillon()).toBe(true)
    expect(message.content).toBe('Salut 😀')
    expect(message.username).toBe('Bot')
    expect(message.avatar_url).toBe('https://exemple.fr/a.png')
  })

  it('ignore un brouillon corrompu ou d’une version inconnue', () => {
    localStorage.setItem(CLE_BROUILLON, '{pas du json')
    expect(lireBrouillon()).toBeNull()
    expect(restaurerBrouillon()).toBe(false)
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 99, content: 'x' }))
    expect(restaurerBrouillon()).toBe(false)
    expect(message.content).toBe('')
    localStorage.setItem(CLE_BROUILLON, '[1,2]')
    expect(lireBrouillon()).toBeNull()
  })

  it('n’écrit jamais le lien du webhook', () => {
    message.webhookUrl = 'https://discord.com/api/webhooks/123/SECRET-TOKEN'
    message.content = 'bonjour'
    ecrireBrouillon()
    const tout = JSON.stringify({ ...localStorage })
    expect(tout).not.toContain('SECRET-TOKEN')
    expect(tout).not.toContain('webhook')
  })

  it('écrit en différé (400 ms) et à pagehide', async () => {
    vi.useFakeTimers()
    const arret = demarrerSauvegarde()
    message.content = 'a'
    await nextTick()
    vi.advanceTimersByTime(399)
    expect(localStorage.getItem(CLE_BROUILLON)).toBeNull()
    vi.advanceTimersByTime(2)
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON)).content).toBe('a')
    message.content = 'ab'
    await nextTick()
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON)).content).toBe('ab')
    arret()
  })

  it('Nouveau message vide l’état et le stockage', () => {
    Object.assign(message, { content: 'x', username: 'y', webhookUrl: 'https://z' })
    ecrireBrouillon()
    reinitialiser()
    effacerBrouillon()
    expect(message).toMatchObject({ content: '', username: '', avatar_url: '', webhookUrl: '' })
    expect(localStorage.getItem(CLE_BROUILLON)).toBeNull()
  })
})
