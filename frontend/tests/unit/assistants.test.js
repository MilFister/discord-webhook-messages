// Lot 4 (v0.4) : protection des notifications, aide aux mentions, dates dynamiques et leur rendu dans l'aperçu.
// Fuseau fixé avant tout calcul de date : Europe/Paris (UTC+1 en décembre).
process.env.TZ = 'Europe/Paris'

import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import EnvoiMessage from '../../src/components/EnvoiMessage.vue'
import TexteDiscord from '../../src/components/TexteDiscord.js'
import { construireCorps } from '../../src/discord/transport.js'
import { inserer } from '../../src/discord/format.js'
import { analyser } from '../../src/discord/markdown.js'
import {
  contientMentionGenerale, formaterDateDiscord, secondesDepuis, texteDate, texteMention, validerIdentifiant,
} from '../../src/discord/assistants.js'
import { CLE_BROUILLON, VERSION_BROUILLON, ecrireBrouillon, lireBrouillon, restaurerBrouillon } from '../../src/state/brouillon.js'
import { message, reinitialiser } from '../../src/state/message.js'
import { webhook } from '../../src/state/webhook.js'

const ID = '123456789012345678'
const MAINTENANT = new Date('2026-12-11T19:00:00Z')
const T = Math.floor(new Date('2026-12-18T20:00').getTime() / 1000) // 18/12/2026 20:00 heure de Paris

beforeEach(() => {
  localStorage.clear()
  reinitialiser()
  webhook.statut = 'aucun'
})

describe('allowed_mentions selon la protection', () => {
  it('cochée (par défaut) : parse vide', () => {
    expect(message.proteger).toBe(true)
    expect(construireCorps({ content: '@everyone' }).allowed_mentions).toEqual({ parse: [] })
    expect(construireCorps({ content: 'a', proteger: true }).allowed_mentions).toEqual({ parse: [] })
  })
  it('décochée : utilisateurs, rôles et everyone', () => {
    expect(construireCorps({ content: 'a', proteger: false }).allowed_mentions).toEqual({ parse: ['users', 'roles', 'everyone'] })
  })
})

describe('brouillon v3', () => {
  it('relit un brouillon v2 sans perte, protection à vrai', () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 2, content: 'Salut', username: 'Bot', avatar_url: '', embeds: [] }))
    expect(lireBrouillon()).toMatchObject({ v: 3, content: 'Salut', username: 'Bot', proteger: true })
    message.proteger = false
    expect(restaurerBrouillon()).toBe(true)
    expect(message).toMatchObject({ content: 'Salut', proteger: true })
  })
  it('relit un brouillon v1 avec la protection à vrai', () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 1, content: 'Vieux' }))
    expect(lireBrouillon()).toMatchObject({ v: 3, content: 'Vieux', embeds: [], proteger: true })
  })
  it('garde la protection décochée dans le brouillon v3', () => {
    Object.assign(message, { content: 'a', proteger: false })
    ecrireBrouillon()
    expect(JSON.parse(localStorage.getItem(CLE_BROUILLON))).toMatchObject({ v: VERSION_BROUILLON, proteger: false })
    reinitialiser()
    restaurerBrouillon()
    expect(message.proteger).toBe(false)
  })
  it('« Nouveau message » remet la protection à vrai', () => {
    message.proteger = false
    reinitialiser()
    expect(message.proteger).toBe(true)
  })
})

describe('validation de l’identifiant', () => {
  it.each(['12345678901234567', ID, '12345678901234567890'])('accepte %s', (v) => expect(validerIdentifiant(v).ok).toBe(true))
  it.each(['', '1234567890123456', '123456789012345678901', '12345678901234567a', '1234 5678 9012 3456 78', '<@123456789012345678>'])(
    'refuse « %s » avec un message en français',
    (v) => {
      const r = validerIdentifiant(v)
      expect(r.ok).toBe(false)
      expect(r.erreur).toMatch(/identifiant/i)
      expect(r.erreur).toContain('17')
    },
  )
  it('ignore les espaces autour', () => expect(validerIdentifiant(` ${ID} `)).toMatchObject({ ok: true, id: ID }))
  it('compose la mention selon le type', () => {
    expect(texteMention('role', ID)).toBe(`<@&${ID}>`)
    expect(texteMention('membre', ID)).toBe(`<@${ID}>`)
    expect(texteMention('salon', ID)).toBe(`<#${ID}>`)
    expect(texteMention('role', '12')).toBeNull()
    expect(texteMention('autre', ID)).toBeNull()
  })
})

describe('insertion au curseur', () => {
  it('remplace la sélection et place le curseur après', () => {
    expect(inserer(6, 6, '<@1>')).toEqual({ de: 6, a: 6, insere: '<@1>', debut: 10, fin: 10 })
    expect(inserer(2, 5, 'X')).toMatchObject({ de: 2, a: 5, debut: 3, fin: 3 })
  })
  it('secondes justes pour l’heure locale choisie', () => {
    expect(secondesDepuis('2026-12-18T20:00')).toBe(Date.UTC(2026, 11, 18, 19, 0) / 1000)
    expect(secondesDepuis('')).toBeNull()
    expect(texteDate('2026-12-18T20:00', 'R')).toBe(`<t:${T}:R>`)
    expect(texteDate('', 'R')).toBeNull()
  })
})

describe('éditeur : section Assistants', () => {
  let w
  const monter = () => (w = mount(EditeurMessage, { attachTo: document.body }))
  const zone = () => w.find('#texte').element
  const placerCurseur = (v, pos) => {
    message.content = v
    return w.vm.$nextTick().then(() => zone().setSelectionRange(pos, pos))
  }

  it('affiche la section 4, la protection cochée, et les embeds en section 5', () => {
    monter()
    expect(w.find('#t-s4').text()).toBe('4. Assistants')
    expect(w.find('#t-s5').text()).toContain('5. Embeds')
    expect(w.find('#proteger').element.checked).toBe(true)
    expect(w.find('#aide-proteger').text()).toBe('Coché par défaut : personne n’est prévenu par erreur. Décochez pour que les mentions envoient une notification.')
    const rail = w.find('nav.rail').text()
    expect(rail).toContain('4. Assistants')
    expect(rail).toContain('5. Embeds')
    expect(w.findAll('nav.rail a').filter((a) => a.attributes('href') === '#s4' || a.attributes('href') === '#s5')).toHaveLength(2)
    w.unmount()
  })

  it('décocher met l’état à faux ; avertissement seulement avec @everyone ou @here', async () => {
    monter()
    message.content = 'Bonjour @everyone'
    await w.vm.$nextTick()
    expect(w.find('#s4 .note.wa').exists()).toBe(false) // protégé
    await w.find('#proteger').setValue(false)
    expect(message.proteger).toBe(false)
    expect(w.find('#s4 .note.wa').text()).toContain('tout le salon')
    message.content = 'Bonjour @here'
    await w.vm.$nextTick()
    expect(w.find('#s4 .note.wa').exists()).toBe(true)
    message.content = 'Bonjour <@&' + ID + '>'
    await w.vm.$nextTick()
    expect(w.find('#s4 .note.wa').exists()).toBe(false)
    w.unmount()
  })

  it('identifiant faux : erreur reliée au champ, rien d’inséré', async () => {
    monter()
    await w.find('#mention-id').setValue('123')
    await w.findAll('#s4 button').find((b) => b.text() === 'Insérer la mention').trigger('click')
    const err = w.find('#mention-err')
    expect(err.text()).toContain('17')
    expect(w.find('#mention-id').attributes('aria-describedby')).toBe('mention-err')
    expect(w.find('#mention-id').attributes('aria-invalid')).toBe('true')
    expect(message.content).toBe('')
    w.unmount()
  })

  it.each([['role', '<@&'], ['membre', '<@'], ['salon', '<#']])('insère une mention %s au curseur', async (type, debut) => {
    monter()
    await placerCurseur('Salut  !', 6)
    await w.find('#mention-type').setValue(type)
    await w.find('#mention-id').setValue(ID)
    await w.findAll('#s4 button').find((b) => b.text() === 'Insérer la mention').trigger('click')
    const m = `${debut}${ID}>`
    expect(message.content).toBe(`Salut ${m} !`)
    expect(zone().selectionStart).toBe(6 + m.length)
    expect(document.activeElement).toBe(zone())
    w.unmount()
  })

  it('date : bouton indisponible sans date, puis insère <t:SECONDES:STYLE>', async () => {
    monter()
    const bouton = () => w.findAll('#s4 button').find((b) => b.text() === 'Insérer la date')
    expect(bouton().attributes('aria-disabled')).toBe('true')
    expect(w.find('#date-pourquoi').text()).toContain('Choisissez')
    await placerCurseur('Rendez-vous : ', 14)
    await bouton().trigger('click')
    expect(message.content).toBe('Rendez-vous : ')
    await w.find('#date-valeur').setValue('2026-12-18T20:00')
    expect(bouton().attributes('aria-disabled')).toBe('false')
    await w.find('#date-style').setValue('R')
    await bouton().trigger('click')
    expect(message.content).toBe(`Rendez-vous : <t:${T}:R>`)
    expect(document.activeElement).toBe(zone())
    w.unmount()
  })

  it('propose les 5 styles, avec un exemple une fois la date choisie', async () => {
    monter()
    const opts = () => w.findAll('#date-style option').map((o) => o.text())
    expect(opts().map((o) => o.split(' :')[0])).toEqual(['Dans combien de temps', 'Date et heure', 'Avec le jour', 'Date seule', 'Heure seule'])
    await w.find('#date-valeur').setValue('2026-12-18T20:00')
    expect(opts()[1]).toBe('Date et heure : « 18 décembre 2026 à 20:00 »')
    expect(opts()[4]).toBe('Heure seule : « 20:00 »')
    expect(w.text()).toContain('Chacun voit la date à son heure, dans sa langue')
    w.unmount()
  })
})

describe('écran d’envoi', () => {
  it('dit l’état réel de la protection', async () => {
    const w = mount(EnvoiMessage)
    expect(w.text()).toContain('Protection des notifications activée')
    message.proteger = false
    message.content = '@everyone'
    await w.vm.$nextTick()
    expect(w.text()).toContain('Protection des notifications désactivée')
    expect(w.text()).toContain('tout le salon')
    expect(w.find('.note.wa').exists()).toBe(true)
    w.unmount()
  })
})

describe('rendu dans l’aperçu', () => {
  const rendre = (source, props = {}) => mount(TexteDiscord, { props: { source, maintenant: MAINTENANT, ...props } })

  it('rend chaque type de mention avec les 4 derniers chiffres', () => {
    const w = rendre(`<@${ID}> <@!${ID}> <@&${ID}> <#${ID}> @everyone @here`)
    expect(w.findAll('.mn').map((m) => m.text())).toEqual(['@membre …5678', '@membre …5678', '@rôle …5678', '#salon …5678', '@everyone', '@here'])
  })
  it('rend chaque style de date en français', () => {
    const attendu = {
      t: '20:00', T: '20:00:00', d: '18/12/2026', D: '18 décembre 2026',
      f: '18 décembre 2026 à 20:00', F: 'vendredi 18 décembre 2026 à 20:00', R: 'dans 7 jours',
    }
    for (const [style, texte] of Object.entries(attendu)) {
      expect(rendre(`<t:${T}:${style}>`).find('.dt').text(), style).toBe(texte)
    }
    expect(rendre(`<t:${T}>`).find('.dt').text()).toBe(attendu.f)
  })
  it('dates relatives : passé, futur, unités', () => {
    const r = (delta) => formaterDateDiscord(Math.floor(MAINTENANT.getTime() / 1000) + delta, 'R', { maintenant: MAINTENANT })
    expect(r(0)).toBe('maintenant')
    expect(r(-7200)).toBe('il y a 2 heures')
    expect(r(300)).toBe('dans 5 minutes')
    expect(r(86400 * 90)).toBe('dans 3 mois')
  })
  it('fuseau injectable', () => {
    expect(formaterDateDiscord(T, 't', { fuseau: 'UTC' })).toBe('19:00')
  })
  it('rend aussi dans la mise en forme (gras, liste, citation)', () => {
    const w = rendre(`**<@${ID}>**\n- <t:${T}:D>\n> @here`)
    expect(w.findAll('.mn, .dt')).toHaveLength(3)
  })
  it('une balise mal formée reste du texte brut', () => {
    const w = rendre('<@123> <@&abc> <#> <t:> <t:12:Z> <t:abc:R> @everyones <@' + ID)
    expect(w.find('.mn, .dt').exists()).toBe(false)
    expect(w.text()).toContain('<@123> <@&abc> <#> <t:> <t:12:Z> <t:abc:R> @everyones')
  })
  it('rien dans le code en ligne ni dans les blocs de code', () => {
    const w = rendre(`\`<@${ID}>\` et \`@everyone\`\n\`\`\`\n<t:${T}:R> <#${ID}> @here\n\`\`\``)
    expect(w.find('.mn, .dt').exists()).toBe(false)
    expect(w.find('pre').text()).toContain(`<t:${T}:R>`)
    expect(w.find('code').text()).toBe(`<@${ID}>`)
  })
  it('une barre oblique inverse empêche le rendu', () => {
    expect(rendre(`\\<@${ID}>`).find('.mn').exists()).toBe(false)
  })
  it('zones brutes ou en ligne : titre et nom de champ restent écrits tels quels', () => {
    const w = rendre(`<@${ID}> @everyone`, { enLigne: true })
    expect(w.find('.mn').exists()).toBe(false)
    expect(w.text()).toBe(`<@${ID}> @everyone`)
  })
  it('l’analyseur ne produit aucun HTML', () => {
    const j = analyser('<img src=x onerror=alert(1)> @everyone')[0].enfants
    expect(JSON.stringify(j)).not.toContain('onerror"')
    expect(rendre('<img src=x onerror=alert(1)>').find('img').exists()).toBe(false)
  })
  it('contientMentionGenerale', () => {
    expect(contientMentionGenerale('salut @everyone !')).toBe(true)
    expect(contientMentionGenerale('@here')).toBe(true)
    expect(contientMentionGenerale('mail@here.fr')).toBe(false)
    expect(contientMentionGenerale('@heres')).toBe(false)
  })
})
