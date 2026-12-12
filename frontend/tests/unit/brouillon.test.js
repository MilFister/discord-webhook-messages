import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { LIMITES } from '../../src/discord/limits.js'
import { ajouterChamp, ajouterEmbed } from '../../src/discord/embeds.js'
import { estVide, message, reinitialiser } from '../../src/state/message.js'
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
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON)).v).toBe(3)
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

  it('enregistre les embeds (sans identifiants locaux) et les restaure', () => {
    message.content = 'a'
    const e = ajouterEmbed(message.embeds)
    e.title = 'Titre'
    e.color = '#2563b8'
    ajouterChamp(e)
    e.fields[0].name = 'n'
    e.fields[0].value = 'v'
    e.fields[0].inline = true
    ecrireBrouillon()
    const brut = JSON.parse(localStorage.getItem(CLE_BROUILLON))
    expect(brut.v).toBe(3)
    expect(brut.embeds[0]).not.toHaveProperty('id')
    expect(brut.embeds[0].fields[0]).toEqual({ name: 'n', value: 'v', inline: true })
    reinitialiser()
    expect(restaurerBrouillon()).toBe(true)
    expect(message.embeds).toHaveLength(1)
    expect(message.embeds[0]).toMatchObject({ title: 'Titre', color: '#2563b8' })
    expect(message.embeds[0].fields[0]).toMatchObject({ name: 'n', value: 'v', inline: true })
    expect(message.embeds[0].id).toBeTruthy()
  })

  it('migre un brouillon v1 de la v0.2 sans perte', () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 1, content: 'Salut 😀', username: 'Bot', avatar_url: 'https://a.fr/a.png' }))
    expect(restaurerBrouillon()).toBe(true)
    expect(message).toMatchObject({ content: 'Salut 😀', username: 'Bot', avatar_url: 'https://a.fr/a.png', embeds: [] })
    ecrireBrouillon()
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON))).toEqual({
      v: 3, content: 'Salut 😀', username: 'Bot', avatar_url: 'https://a.fr/a.png', embeds: [], proteger: true, silencieux: false, masquerLiens: false, fil: false, filId: '', forum: false, forumTitre: '',
    })
  })

  it('nettoie un brouillon v2 douteux : types, longueurs, 10 embeds, 25 champs', () => {
    const champs = Array.from({ length: 30 }, () => ({ name: 'n', value: 'v' }))
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({
      v: 2, content: 12, username: null,
      embeds: [
        ...Array.from({ length: 12 }, () => ({ title: 'x'.repeat(LIMITES.embedTitre * 5), color: 'rouge', fields: champs, timestamp: 'hier' })),
        'pas un embed',
      ],
    }))
    const d = lireBrouillon()
    expect(d.content).toBe('')
    expect(d.embeds).toHaveLength(LIMITES.embeds)
    expect(d.embeds[0].fields).toHaveLength(LIMITES.embedChamps)
    expect(d.embeds[0].title.length).toBe(LIMITES.embedTitre * LIMITES.margeBrouillon)
    expect(d.embeds[0]).toMatchObject({ color: '', timestamp: '' })
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 2, embeds: 'cassé' }))
    expect(lireBrouillon().embeds).toEqual([])
  })

  it('estVide tient compte des embeds ; un embed vierge ne compte pas', () => {
    expect(estVide()).toBe(true)
    ajouterEmbed(message.embeds)
    expect(estVide()).toBe(true)
    message.embeds[0].description = 'x'
    expect(estVide()).toBe(false)
    expect(ecrireBrouillon()).toBe(true)
  })

  it('« Nouveau message » (reinitialiser) vide les embeds', () => {
    ajouterEmbed(message.embeds).title = 'x'
    reinitialiser()
    expect(message.embeds).toEqual([])
    expect(localStorage.getItem(CLE_BROUILLON)).toBeNull()
  })

  it('n’écrit jamais le lien du webhook', () => {
    message.webhookUrl = 'https://discord.com/api/webhooks/123/SECRET-TOKEN'
    message.content = 'bonjour'
    ecrireBrouillon()
    ajouterEmbed(message.embeds).title = 'avec embed'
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
