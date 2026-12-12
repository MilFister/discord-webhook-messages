import { describe, expect, it } from 'vitest'
import {
  MESSAGE_LIEN_INVALIDE,
  analyserLien,
  lienTronque,
  raisonIndisponible,
  urlAvatarWebhook,
  validerAvatar,
  validerNom,
} from '../../src/discord/webhook.js'

const ID = '123456789012345678'
const JETON = 'AbC-def_GHI0123456789xyz'
const CANON = `https://discord.com/api/webhooks/${ID}/${JETON}`

describe('analyse du lien', () => {
  const valides = [
    [CANON, CANON],
    [`  ${CANON}  \n`, CANON],
    [`https://discord.com/api/webhooks/${ID}/${JETON}/`, CANON],
    [`https://discord.com/api/v10/webhooks/${ID}/${JETON}`, CANON],
    [`https://discordapp.com/api/webhooks/${ID}/${JETON}`, CANON],
    [`https://canary.discord.com/api/webhooks/${ID}/${JETON}`, CANON],
    [`https://ptb.discord.com/api/v9/webhooks/${ID}/${JETON}/`, CANON],
    [`discord.com/api/webhooks/${ID}/${JETON}`, CANON], // sans https://, comme la maquette
    [`discord.com/api/webhooks/123456789012345678/EXEMPLE-a1b2`, `https://discord.com/api/webhooks/123456789012345678/EXEMPLE-a1b2`],
    [`discordapp.com/api/webhooks/${ID}/${JETON}`, CANON],
    [`canary.discord.com/api/v10/webhooks/${ID}/${JETON}/`, CANON],
    [`ptb.discord.com/api/webhooks/${ID}/${JETON}`, CANON],
    [`DISCORD.com/api/webhooks/${ID}/${JETON}`, CANON],
    [`https://discord.com/api/webhooks/12345678901234567/${JETON}`, `https://discord.com/api/webhooks/12345678901234567/${JETON}`],
    [`https://discord.com/api/webhooks/12345678901234567890/${JETON}`, `https://discord.com/api/webhooks/12345678901234567890/${JETON}`],
    [`https://discord.com/api/webhooks/${ID}/${JETON.slice(0, 10)}\n${JETON.slice(10)}`, CANON], // coupé par un retour à la ligne
  ]
  it.each(valides)('accepte %j', (saisie, url) => {
    const r = analyserLien(saisie)
    expect(r.ok).toBe(true)
    expect(r.url).toBe(url)
    expect(r.id).toBe(url.split('/')[5])
    expect(r.token).toBe(url.split('/')[6])
  })

  const invalides = [
    ['http, pas https', `http://discord.com/api/webhooks/${ID}/${JETON}`],
    ['autre domaine', `https://exemple.fr/api/webhooks/${ID}/${JETON}`],
    ['domaine déguisé', `https://discord.com.exemple.fr/api/webhooks/${ID}/${JETON}`],
    ['sous-domaine inconnu', `https://evil.discord.com/api/webhooks/${ID}/${JETON}`],
    ['sans schéma, hôte inconnu', `exemple.fr/api/webhooks/${ID}/${JETON}`],
    ['sans schéma, hôte déguisé', `discord.com.exemple.fr/api/webhooks/${ID}/${JETON}`],
    ['sans schéma, sous-domaine inconnu', `evil.discord.com/api/webhooks/${ID}/${JETON}`],
    ['schéma étranger', `ftp://discord.com/api/webhooks/${ID}/${JETON}`],
    ['id trop court', `https://discord.com/api/webhooks/1234567890123456/${JETON}`],
    ['id trop long', `https://discord.com/api/webhooks/123456789012345678901/${JETON}`],
    ['id non numérique', `https://discord.com/api/webhooks/12345678901234567x/${JETON}`],
    ['jeton absent', `https://discord.com/api/webhooks/${ID}/`],
    ['jeton avec caractère interdit', `https://discord.com/api/webhooks/${ID}/ab$cd`],
    ['mauvais chemin', 'https://discord.com/channels/123456/789012'],
    ['paramètres en plus', `${CANON}?thread_id=1`],
    ['segment en plus', `${CANON}/slack`],
    ['version invalide', `https://discord.com/api/vx/webhooks/${ID}/${JETON}`],
  ]
  it.each(invalides)('refuse : %s', (_nom, saisie) => {
    const r = analyserLien(saisie)
    expect(r.ok).toBe(false)
    expect(r.raison).toBe('format')
  })

  it('champ vide : raison « vide »', () => {
    expect(analyserLien('   ')).toEqual({ ok: false, raison: 'vide' })
    expect(analyserLien(undefined).raison).toBe('vide')
  })

  it('lien tronqué : seulement les 4 derniers caractères du jeton', () => {
    expect(lienTronque(CANON)).toBe('…' + JETON.slice(-4))
    expect(lienTronque(CANON)).not.toContain(ID)
    expect(lienTronque('n’importe quoi')).toBe('')
  })

  it('le message d’erreur du format est en français et sans lien', () => {
    expect(MESSAGE_LIEN_INVALIDE).toContain('« /api/webhooks/ »')
    expect(MESSAGE_LIEN_INVALIDE).toContain('Copier l’URL du webhook')
  })
})

describe('avatar du webhook', () => {
  it('avatar propre : adresse du CDN avec size=128', () => {
    expect(urlAvatarWebhook(ID, 'abc123')).toBe(`https://cdn.discordapp.com/avatars/${ID}/abc123.png?size=128`)
  })
  it('sans avatar : avatar par défaut (id >> 22) % 6', () => {
    const attendu = (BigInt(ID) >> 22n) % 6n
    expect(urlAvatarWebhook(ID, null)).toBe(`https://cdn.discordapp.com/embed/avatars/${attendu}.png`)
    expect(urlAvatarWebhook('1048213377040142386', '')).toBe(
      `https://cdn.discordapp.com/embed/avatars/${(1048213377040142386n >> 22n) % 6n}.png`,
    )
  })
})

describe('nom affiché', () => {
  it('vide : accepté, non personnalisé', () => {
    expect(validerNom('   ')).toEqual({ ok: true, perso: false, nom: '' })
  })
  it('1 à 80 caractères après trim', () => {
    expect(validerNom('  Forge Bot ')).toEqual({ ok: true, perso: true, nom: 'Forge Bot' })
    expect(validerNom('a'.repeat(80)).ok).toBe(true)
    const long = validerNom('a'.repeat(81))
    expect(long.ok).toBe(false)
    expect(long.erreur).toContain('80')
    expect(validerNom('😀'.repeat(80)).ok).toBe(true) // en points de code
  })
  it.each(['Discord', 'mon DISCORD bot', 'ClydE', 'xclydex', 'Bot Discordien'])('refuse %s', (nom) => {
    const r = validerNom(nom)
    expect(r.ok).toBe(false)
    expect(r.erreur).toMatch(/discord.*clyde/)
  })
})

describe('adresse de l’avatar', () => {
  it('https seulement', () => {
    expect(validerAvatar('').perso).toBe(false)
    expect(validerAvatar(' https://exemple.fr/a.png ')).toEqual({ ok: true, perso: true, url: 'https://exemple.fr/a.png' })
    for (const mauvais of ['http://exemple.fr/a.png', 'javascript:alert(1)', 'data:image/png;base64,AA', 'exemple.fr/a.png', 'https://', 'ftp://x/y']) {
      const r = validerAvatar(mauvais)
      expect(r.ok, mauvais).toBe(false)
      expect(r.erreur).toContain('https://')
    }
  })
})

describe('règles d’activation du bouton', () => {
  const base = { webhookUrl: CANON, statut: 'ok', content: 'Bonjour', username: '', avatar_url: '' }
  it('prêt : aucune raison', () => {
    expect(raisonIndisponible(base)).toBeNull()
    expect(raisonIndisponible({ ...base, username: 'Forge Bot', avatar_url: 'https://a.fr/x.png' })).toBeNull()
  })
  it('lien absent ou au mauvais format', () => {
    expect(raisonIndisponible({ ...base, webhookUrl: '', statut: 'aucun' })).toMatch(/Collez le lien/)
    expect(raisonIndisponible({ ...base, webhookUrl: 'http://discord.com/x', statut: 'format' })).toMatch(/bon format/)
  })
  it('texte vide, texte trop long', () => {
    expect(raisonIndisponible({ ...base, content: '  \n ' })).toBe('Écrivez un texte, ajoutez un embed ou joignez un fichier : Discord refuse un message vide.')
    expect(raisonIndisponible({ ...base, content: 'a'.repeat(2000) })).toBeNull()
    expect(raisonIndisponible({ ...base, content: 'a'.repeat(2001) })).toMatch(/^✖ Le texte dépasse de 1 caractère : Discord n’en accepte que 2.000\. Raccourcissez-le : le bouton se réactive dès que la limite est respectée\.$/)
    expect(raisonIndisponible({ ...base, content: 'a'.repeat(2143) })).toMatch(/dépasse de 143 caractères : Discord n’en accepte que 2.000\./)
    expect(raisonIndisponible({ ...base, content: '😀'.repeat(2001) })).toMatch(/dépasse de 1 caractère :/)
    expect(raisonIndisponible({ ...base, content: 'a'.repeat(4000) })).toMatch(/dépasse de 2.000 caractères/)
  })
  it('nom et avatar invalides', () => {
    expect(raisonIndisponible({ ...base, username: 'Discord' })).toMatch(/discord/)
    expect(raisonIndisponible({ ...base, username: 'a'.repeat(81) })).toMatch(/trop long.*dépasse de 1\)/)
    expect(raisonIndisponible({ ...base, avatar_url: 'http://a.fr/x.png' })).toMatch(/https:\/\//)
  })
  it('le webhook doit être vérifié ; un échec réseau n’empêche pas d’essayer', () => {
    expect(raisonIndisponible({ ...base, statut: 'attente' })).toMatch(/en cours/)
    expect(raisonIndisponible({ ...base, statut: 'verification' })).toMatch(/en cours/)
    expect(raisonIndisponible({ ...base, statut: 'supprime' })).toMatch(/n’existe plus/)
    expect(raisonIndisponible({ ...base, statut: 'limite' })).toMatch(/attendre/)
    expect(raisonIndisponible({ ...base, statut: 'reseau' })).toBeNull()
  })
  it('aucune explication ne contient le lien', () => {
    for (const statut of ['attente', 'supprime', 'limite', 'format', 'reseau', 'ok'])
      for (const content of ['', 'x']) expect(String(raisonIndisponible({ ...base, statut, content }))).not.toContain(JETON)
  })
})
