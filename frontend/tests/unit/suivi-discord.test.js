import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { ADRESSE_API, corpsModification, lireMessageSuivi, lireWebhookSuivi, messageSuivi, modifierMessageSuivi } from '../../src/discord/suivi.js'
import * as suiviModule from '../../src/discord/suivi.js'
import { etatVersCorpsPatch } from '../../src/discord/conversionSuivi.js'

const WID = '1203947561820330099'
const TOKEN = 'SECRETtoken_abcDEF-0123456789'
const LIEN = `https://discord.com/api/webhooks/${WID}/${TOKEN}`
const MID = '1203947561820336615'
const TID = '1203947561820332216'

const rep = (statut, corps = {}, entetes = {}) => ({
  ok: statut >= 200 && statut < 300,
  status: statut,
  headers: { get: (n) => entetes[n.toLowerCase()] ?? null },
  json: async () => corps,
})
const fetchRep = (...args) => vi.fn().mockResolvedValue(rep(...args))
const msg = (extra = {}) => ({ id: MID, webhook_id: WID, content: 'Bonjour', embeds: [], attachments: [], ...extra })

describe('module Discord des messages suivis : méthodes', () => {
  it('n’expose que la lecture et la modification', () => {
    expect(Object.keys(suiviModule).sort()).toEqual(
      ['ADRESSE_API', 'adresseMessage', 'corpsModification', 'lireMessageSuivi', 'lireWebhookSuivi', 'messageSuivi', 'modifierMessageSuivi'].sort(),
    )
  })

  it('le fichier source n’écrit ni POST ni DELETE et n’importe pas l’envoi', () => {
    const src = readFileSync(resolve(process.cwd(), 'src/discord/suivi.js'), 'utf8')
    expect(src).not.toMatch(/\b(POST|DELETE)\b/)
    expect(src).not.toMatch(/transport\.js|state\/envoi/)
    expect([...new Set([...src.matchAll(/method:\s*'([A-Z]+)'/g)].map((m) => m[1]))].sort()).toEqual(['GET', 'PATCH'])
  })

  it('aucune requête POST ou DELETE ne part, quel que soit l’appel', async () => {
    const f = vi.fn().mockResolvedValue(rep(200, msg()))
    const o = { fetch: f }
    await lireWebhookSuivi(LIEN, o)
    await lireMessageSuivi(LIEN, { messageId: MID }, o)
    await lireMessageSuivi(LIEN, { messageId: MID, threadId: TID }, o)
    await modifierMessageSuivi(LIEN, { messageId: MID }, { content: 'x', embeds: [] }, o)
    await modifierMessageSuivi(LIEN, { messageId: MID, threadId: TID }, { content: 'x', embeds: [] }, o)
    expect(f.mock.calls.length).toBe(5)
    for (const [, opt] of f.mock.calls) expect(['GET', 'PATCH']).toContain(opt.method)
  })
})

describe('adresses et options', () => {
  it('lecture : adresse v10, thread_id par URLSearchParams, options sans cookie', async () => {
    const f = fetchRep(200, msg())
    await lireMessageSuivi(LIEN, { messageId: MID, threadId: TID }, { fetch: f })
    const [url, opt] = f.mock.calls[0]
    expect(ADRESSE_API).toBe('https://discord.com/api/v10')
    expect(url).toBe(`https://discord.com/api/v10/webhooks/${WID}/${TOKEN}/messages/${MID}?thread_id=${TID}`)
    expect(opt).toMatchObject({ method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', mode: 'cors', cache: 'no-store' })
    expect(opt.body).toBeUndefined()
  })

  it('sans fil : pas de thread_id ni de ?wait', async () => {
    const f = fetchRep(200, msg())
    await lireMessageSuivi(LIEN, { messageId: MID }, { fetch: f })
    expect(f.mock.calls[0][0]).toBe(`https://discord.com/api/v10/webhooks/${WID}/${TOKEN}/messages/${MID}`)
  })

  it('refuse des identifiants invalides sans appeler Discord', async () => {
    const f = fetchRep(200, msg())
    expect(await lireMessageSuivi(LIEN, { messageId: '12' }, { fetch: f })).toEqual({ ok: false, erreur: 'format' })
    expect(await lireMessageSuivi(LIEN, { messageId: MID, threadId: 'a&b=1' }, { fetch: f })).toEqual({ ok: false, erreur: 'format' })
    expect(await lireMessageSuivi('https://exemple.fr/x', { messageId: MID }, { fetch: f })).toEqual({ ok: false, erreur: 'format' })
    expect(f).not.toHaveBeenCalled()
  })

  it('lit le webhook : nom, avatar, salon, serveur', async () => {
    const f = fetchRep(200, { id: WID, name: ' Annonces ', avatar: 'abc123', channel_id: '1203947561820330002', guild_id: '1203947561820330001' })
    expect(await lireWebhookSuivi(LIEN, { fetch: f })).toEqual({
      ok: true, id: WID, nom: 'Annonces', avatar: 'abc123', salonId: '1203947561820330002', serveurId: '1203947561820330001',
    })
    expect(f.mock.calls[0][0]).toBe(`https://discord.com/api/v10/webhooks/${WID}/${TOKEN}`)
    expect(await lireWebhookSuivi(LIEN, { fetch: fetchRep(404, { code: 10015 }) })).toMatchObject({ ok: false, erreur: 'webhookSupprime' })
  })
})

describe('corps du PATCH', () => {
  const INTERDITS = ['attachments', 'files', 'payload_json', 'username', 'avatar_url', 'flags', 'thread_name', 'thread_id', 'components', 'poll', 'tts', 'wait']

  it('ne contient que content, embeds et allowed_mentions, même si on lui en passe trop', async () => {
    const f = fetchRep(200, msg())
    const sale = { content: 'Texte', embeds: [{ title: 'T' }], attachments: [], files: [1], username: 'x', avatar_url: 'https://a.fr/a.png', flags: 4096, thread_name: 'x', components: [], allowed_mentions: { parse: ['everyone'] } }
    await modifierMessageSuivi(LIEN, { messageId: MID, threadId: TID }, sale, { fetch: f })
    const [url, opt] = f.mock.calls[0]
    expect(opt.method).toBe('PATCH')
    expect(opt.headers['Content-Type']).toBe('application/json')
    expect(typeof opt.body).toBe('string') // jamais de FormData
    const corps = JSON.parse(opt.body)
    expect(Object.keys(corps).sort()).toEqual(['allowed_mentions', 'content', 'embeds'])
    expect(corps.allowed_mentions).toEqual({ parse: [] })
    for (const k of INTERDITS) expect(corps, k).not.toHaveProperty(k)
    expect(url).toContain(`?thread_id=${TID}`)
  })

  it('content et embeds sont toujours présents (effacer le texte, retirer les embeds)', () => {
    expect(corpsModification({})).toEqual({ content: '', embeds: [], allowed_mentions: { parse: [] } })
    expect(etatVersCorpsPatch({ content: '', embeds: [] })).toEqual({ content: '', embeds: [], allowed_mentions: { parse: [] } })
  })
})

describe('contrôle du webhook_id', () => {
  it('accepte un message du bon webhook', async () => {
    expect(await lireMessageSuivi(LIEN, { messageId: MID }, { fetch: fetchRep(200, msg()) })).toMatchObject({ ok: true })
  })
  it.each([
    ['autre webhook', { webhook_id: '1203947561820339999' }],
    ['absent (message d’une personne)', { webhook_id: undefined }],
  ])('refuse %s : autreAuteur', async (_, extra) => {
    const r = await lireMessageSuivi(LIEN, { messageId: MID }, { fetch: fetchRep(200, msg(extra)) })
    expect(r).toEqual({ ok: false, erreur: 'autreAuteur' })
  })
  it('refuse les composants v2 : nonModifiable', async () => {
    const r = await lireMessageSuivi(LIEN, { messageId: MID }, { fetch: fetchRep(200, msg({ flags: 32768 })) })
    expect(r).toEqual({ ok: false, erreur: 'nonModifiable' })
  })
})

describe('traduction des erreurs', () => {
  const lire = (statut, corps, args = { messageId: MID }, entetes) => lireMessageSuivi(LIEN, args, { fetch: fetchRep(statut, corps, entetes) })
  const toutLeTexte = (res, ctx) => {
    const m = messageSuivi(res, ctx)
    return `${m.titre} ${m.texte}`
  }

  it('10008 : introuvable (identifiant seul) ou introuvable pour ce webhook (lien, fil)', async () => {
    const a = await lireMessageSuivi(LIEN, { messageId: MID, saisie: 'identifiant' }, { fetch: fetchRep(404, { code: 10008 }) })
    expect(a.erreur).toBe('introuvable')
    expect(toutLeTexte(a)).toMatch(/Message introuvable ou supprimé.*collez le lien complet/)
    const b = await lireMessageSuivi(LIEN, { messageId: MID, saisie: 'lien' }, { fetch: fetchRep(404, { code: 10008 }) })
    expect(b.erreur).toBe('introuvablePourCeWebhook')
    const c = await lire(404, { code: 10008 }, { messageId: MID, threadId: TID })
    expect(c.erreur).toBe('introuvablePourCeWebhook')
    expect(toutLeTexte(c)).toMatch(/Message introuvable pour ce webhook/)
    expect(toutLeTexte(a, { phase: 'ouverture', nom: 'Règlement' })).toMatch(/« Règlement » n’existe plus sur Discord/)
  })

  it('10015 et 401 : webhook inconnu', async () => {
    for (const r of [await lire(404, { code: 10015 }), await lire(401, { code: 0 })]) {
      expect(r.erreur).toBe('webhookSupprime')
      expect(toutLeTexte(r)).toMatch(/Ce webhook n’existe plus/)
    }
    expect(toutLeTexte({ ok: false, erreur: 'webhookSupprime' }, { phase: 'ouverture', nom: 'Règlement' })).toMatch(/« Règlement » ne peut plus être modifié/)
  })

  it('fil introuvable', async () => {
    for (const r of [await lire(404, { code: 10003 }, { messageId: MID, threadId: TID }), await lire(404, {}, { messageId: MID, threadId: TID }), await lire(403, { code: 50001 }, { messageId: MID, threadId: TID })]) {
      expect(r.erreur).toBe('fil')
      expect(toutLeTexte(r)).toMatch(/Fil introuvable/)
    }
  })

  it('message d’un autre auteur à la modification', async () => {
    const r = await modifierMessageSuivi(LIEN, { messageId: MID }, {}, { fetch: fetchRep(403, { code: 50005 }) })
    expect(r.erreur).toBe('autreAuteur')
    expect(toutLeTexte(r, { phase: 'modification' })).toMatch(/Modification impossible.*pas été posté par ce webhook/)
    expect(toutLeTexte(r)).toMatch(/n’a pas été envoyé par ce webhook/)
  })

  it('400 : limite en cause, avec le champ, sans le jeton', async () => {
    const corps = { code: 50035, message: 'Invalid Form Body', errors: { embeds: { 0: { title: { _errors: [{ message: `Trop long ${TOKEN}` }] } } } } }
    const r = await modifierMessageSuivi(LIEN, { messageId: MID }, { content: '', embeds: [] }, { fetch: fetchRep(400, corps), etatEmbeds: [{ id: 'e1', title: 'T', url: '', description: '', author: { name: '', url: '', icon_url: '' }, fields: [], thumbnail_url: '', image_url: '', footer_text: '', timestamp: '' }] })
    expect(r.erreur).toBe('refuse')
    const t = toutLeTexte(r, { phase: 'modification' })
    expect(t).toMatch(/Modification refusée par Discord/)
    expect(t).toMatch(/l’embed 1, le titre/)
    expect(t).not.toContain(TOKEN)
  })

  it('fil archivé (50083)', async () => {
    const r = await modifierMessageSuivi(LIEN, { messageId: MID, threadId: TID }, {}, { fetch: fetchRep(400, { code: 50083 }) })
    expect(r.erreur).toBe('filArchive')
    expect(toutLeTexte(r)).toMatch(/Ce fil est archivé/)
  })

  it('429 : patienter, avec l’attente demandée', async () => {
    const r = await lire(429, { retry_after: 2.3 })
    expect(r).toEqual({ ok: false, erreur: 'limite', attente: 3 })
    expect(toutLeTexte(r)).toMatch(/Discord demande de patienter.*3 secondes/)
    expect((await lire(429, {}, undefined, { 'retry-after': '7' })).attente).toBe(7)
  })

  it('réseau et autre erreur', async () => {
    const f = vi.fn().mockRejectedValue(new TypeError(`échec ${LIEN}`))
    const r = await lireMessageSuivi(LIEN, { messageId: MID }, { fetch: f })
    expect(r).toEqual({ ok: false, erreur: 'reseau' })
    expect(toutLeTexte(r)).toMatch(/Discord ne répond pas/)
    expect(toutLeTexte(await modifierMessageSuivi(LIEN, { messageId: MID }, {}, { fetch: f }), { phase: 'modification' })).toMatch(/resté tel quel/)
    const a = await lire(500, {})
    expect(toutLeTexte(a)).toMatch(/Code 500/)
  })

  it('aucun message ni résultat ne contient le jeton', async () => {
    const corps = { code: 50035, message: `Jeton ${TOKEN} invalide`, errors: {} }
    const resultats = [
      await lire(400, corps, { messageId: MID, threadId: TID }),
      await modifierMessageSuivi(LIEN, { messageId: MID }, {}, { fetch: fetchRep(400, corps) }),
      await lire(404, { code: 10008, message: TOKEN }),
      await lire(429, { message: TOKEN }),
      await lire(500, { message: TOKEN }),
    ]
    for (const r of resultats) {
      for (const phase of ['declaration', 'ouverture', 'modification']) {
        expect(JSON.stringify(r)).not.toContain(TOKEN)
        expect(toutLeTexte(r, { phase, nom: 'Règlement' })).not.toContain(TOKEN)
      }
    }
  })
})
