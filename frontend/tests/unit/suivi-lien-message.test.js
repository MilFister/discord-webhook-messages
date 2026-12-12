import { describe, expect, it } from 'vitest'
import { analyserLienMessage, deduireFil, finIdentifiant } from '../../src/discord/lienMessage.js'

const S = '1203947561820330001'
const C = '1203947561820330002'
const M = '1203947561820336615'

describe('analyserLienMessage', () => {
  it.each([
    ['discord.com', `https://discord.com/channels/${S}/${C}/${M}`],
    ['discordapp.com', `https://discordapp.com/channels/${S}/${C}/${M}`],
    ['ptb.', `https://ptb.discord.com/channels/${S}/${C}/${M}`],
    ['canary.', `https://canary.discord.com/channels/${S}/${C}/${M}`],
    ['www.', `https://www.discord.com/channels/${S}/${C}/${M}`],
    ['entre chevrons', `<https://discord.com/channels/${S}/${C}/${M}>`],
    ['avec blancs et retours', `  https://discord.com/channels/${S}/\n${C}/${M}  `],
    ['barre finale, requête, ancre', `https://discord.com/channels/${S}/${C}/${M}/?x=1#a`],
    ['sans schéma', `discord.com/channels/${S}/${C}/${M}`],
    ['majuscules', `HTTPS://DISCORD.COM/channels/${S}/${C}/${M}`],
  ])('accepte un lien %s', (_, saisie) => {
    expect(analyserLienMessage(saisie)).toEqual({ ok: true, type: 'lien', serveurId: S, salonId: C, messageId: M })
  })

  it('accepte un identifiant seul (17 à 20 chiffres), en chaîne', () => {
    expect(analyserLienMessage(M)).toEqual({ ok: true, type: 'identifiant', messageId: M })
    expect(analyserLienMessage('12345678901234567').ok).toBe(true)
    expect(analyserLienMessage('12345678901234567890')).toMatchObject({ ok: true, messageId: '12345678901234567890' })
  })

  it('refuse le reste avec un message en français', () => {
    for (const saisie of [
      '1234567890123456', // 16 chiffres
      '123456789012345678901', // 21 chiffres
      `https://discord.com/channels/${S}/${C}`, // lien de salon
      `https://exemple.fr/channels/${S}/${C}/${M}`,
      `https://discord.com.evil.fr/channels/${S}/${C}/${M}`,
      `https://discord.com/api/webhooks/${S}/abcDEF`,
      'bonjour',
      `${M}abc`,
    ]) {
      const r = analyserLienMessage(saisie)
      expect(r.ok, saisie).toBe(false)
      expect(r.raison).toBe('format')
      expect(r.message).toMatch(/pas reconnu/)
    }
  })

  it('distingue vide et message privé', () => {
    expect(analyserLienMessage('   ')).toMatchObject({ ok: false, raison: 'vide' })
    expect(analyserLienMessage(null).raison).toBe('vide')
    const prive = analyserLienMessage(`https://discord.com/channels/@me/${C}/${M}`)
    expect(prive).toMatchObject({ ok: false, raison: 'prive' })
    expect(prive.message).toMatch(/message privé/)
  })

  it('finIdentifiant n’affiche que la fin', () => {
    expect(finIdentifiant(M)).toBe('…6615')
  })
})

describe('deduireFil', () => {
  const lien = analyserLienMessage(`https://discord.com/channels/${S}/${C}/${M}`)
  it('même salon que le webhook : pas de fil', () => {
    expect(deduireFil(lien, { salonId: C })).toEqual({ threadId: null, source: 'aucun' })
  })
  it('autre salon : le « salon » du lien est le fil', () => {
    expect(deduireFil(lien, { salonId: '999999999999999999' })).toEqual({ threadId: C, source: 'lien' })
  })
  it('identifiant seul : fil saisi, valide seulement', () => {
    const id = analyserLienMessage(M)
    expect(deduireFil(id, { salonId: C }, '')).toEqual({ threadId: null, source: 'aucun' })
    expect(deduireFil(id, { salonId: C }, C)).toEqual({ threadId: C, source: 'saisie' })
    expect(deduireFil(id, { salonId: C }, 'abc').threadId).toBeNull()
  })
})
