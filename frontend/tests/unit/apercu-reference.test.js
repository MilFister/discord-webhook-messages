// Validation de l'aperçu sur les 10 messages de référence (cahier des charges §6, critère 3), en clair et en sombre.
// Chaque message passe par corps → état (corpsVersEtat), puis est rendu par ApercuMessage. On vérifie la structure décrite
// dans docs/apercu-fidelite.md (blocs et ordre, colonnes, miniature, image, pied et date, mise en forme par zone, aucun HTML
// injecté), puis un instantané (snapshot) du rendu de chaque message dans chaque thème.
// Le fuseau est fixé (Europe/Paris) avant tout calcul de date : « 20:00 » est alors l'heure de 19:00 UTC.
process.env.TZ = 'Europe/Paris'

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ApercuMessage from '../../src/components/ApercuMessage.vue'
import { corpsVersEtat } from '../../src/discord/embeds.js'
import MESSAGES, { CONTEXTE_REFERENCE } from '../fixtures/messages-reference.js'

const THEMES = ['light', 'dark']
const MAINTENANT = CONTEXTE_REFERENCE.maintenant.aujourdhui
const message = (id) => MESSAGES.find((m) => m.id === id)

function rendre(id, theme, maintenant = MAINTENANT) {
  const etat = corpsVersEtat(message(id).corps)
  return mount(ApercuMessage, {
    props: { texte: etat.content, nom: etat.username, avatarUrl: etat.avatar_url, embeds: etat.embeds, theme, maintenant },
  })
}
const cartes = (w) => w.findAll('.em')
/** Blocs d'une carte, dans l'ordre d'apparition dans le DOM. */
const blocs = (carte) =>
  [...carte.element.querySelectorAll('.th, .ea, .et, .ed, .fl, .im, .ft')].map((n) => n.className.split(' ')[0])
const classesChamps = (carte) => [...carte.element.querySelectorAll('.fl > div')].map((d) => d.className)
const barre = (carte) => carte.element.style.getPropertyValue('--ec')

describe('aperçu : les 10 messages de référence', () => {
  it('le fuseau de test est bien celui de Paris', () => {
    expect(new Date(CONTEXTE_REFERENCE.horodatage).getHours()).toBe(20)
  })

  for (const m of MESSAGES) {
    describe(`${m.id} — ${m.titre}`, () => {
      for (const theme of THEMES) {
        it(`${theme} : rendu conforme (structure et sécurité)`, () => {
          const w = rendre(m.id, theme)
          const racine = w.find('.dc')
          expect(racine.attributes('data-d-theme')).toBe(theme)
          // Autant de cartes que d'embeds, tous affichés (aucun n'est vide dans les références).
          expect(cartes(w)).toHaveLength((m.corps.embeds ?? []).length)
          // Les cartes viennent après le texte, dans l'ordre.
          const mb = w.find('.mb').element
          expect([...mb.children].map((n) => n.className.split(' ')[0])).toEqual([
            'who',
            ...(m.corps.content ? ['tx'] : []),
            ...(m.corps.embeds ?? []).map(() => 'em'),
          ])
          // Aucun HTML injecté : pas d'élément exécutable, pas de gestionnaire d'événement, pas de style en ligne.
          expect(w.element.querySelectorAll('script, iframe, object, embed, style, link, form, input, svg').length).toBe(0)
          for (const el of w.element.querySelectorAll('*')) {
            expect([...el.attributes].filter((a) => /^on/i.test(a.name))).toEqual([])
            expect(el.getAttribute('style') ?? '').not.toMatch(/(?:^|;)\s*(?!--ec)[a-z-]+\s*:/i)
          }
          // Liens : http(s) seulement, nouvel onglet sûr.
          for (const a of w.element.querySelectorAll('a')) {
            expect(a.getAttribute('href')).toMatch(/^https?:\/\//)
            expect(a.getAttribute('target')).toBe('_blank')
            expect(a.getAttribute('rel')).toBe('noopener noreferrer nofollow')
          }
          // Images : https seulement, sans référent, avec un texte alternatif (sauf l'avatar décoratif).
          for (const img of w.element.querySelectorAll('.em img')) {
            expect(img.getAttribute('src')).toMatch(/^https:\/\//)
            expect(img.getAttribute('referrerpolicy')).toBe('no-referrer')
            expect(img.getAttribute('alt')).toMatch(/\S/)
          }
        })

        it(`${theme} : instantané`, () => {
          expect(rendre(m.id, theme).html()).toMatchSnapshot()
        })
      }

      it('le contenu est le même en clair et en sombre : seul le thème change', () => {
        const [c, s] = THEMES.map((t) => rendre(m.id, t).html().replace(/data-d-theme="\w+"/, ''))
        expect(c).toBe(s)
      })
    })
  }
})

describe('aperçu : structure propre à chaque message', () => {
  for (const theme of THEMES) {
    describe(theme, () => {
      it('1 · texte mis en forme : aucune carte, titres et petit texte', () => {
        const w = rendre('texte-mis-en-forme', theme)
        expect(cartes(w)).toHaveLength(0)
        expect(w.findAll('.tx .h1, .tx .h2, .tx .h3').map((n) => n.classes()[0])).toEqual(['h1', 'h2', 'h3'])
        expect(w.find('.tx .sm').exists()).toBe(true)
        expect(w.find('.tx b').exists() && w.find('.tx i').exists() && w.find('.tx u').exists() && w.find('.tx s').exists()).toBe(true)
        expect(w.find('.tx').text()).toContain('*') // l'étoile échappée reste affichée
      })

      it('2 · listes et citation : puces, sous-liste, numérotée, citation en dernier', () => {
        const w = rendre('listes-et-citation', theme)
        expect(w.findAll('.tx ul').length).toBeGreaterThanOrEqual(2) // liste et sous-liste
        expect(w.find('.tx ul ul').exists()).toBe(true)
        expect(w.findAll('.tx ol > li')).toHaveLength(3)
        const enfants = [...w.find('.tx').element.children]
        expect(enfants.at(-1).tagName).toBe('BLOCKQUOTE')
      })

      it('3 · code et spoiler : le contenu des blocs de code n’est pas interprété', () => {
        const w = rendre('code-et-spoiler', theme)
        expect(w.findAll('.tx pre')).toHaveLength(3)
        expect(w.findAll('.tx pre code').map((c) => c.attributes('data-langage'))).toEqual([undefined, 'json', 'js'])
        expect(w.findAll('.tx pre code').some((c) => c.text().includes('**'))).toBe(true)
        expect(w.find('.tx pre b').exists()).toBe(false)
        expect(w.findAll('.tx .spo').length).toBeGreaterThanOrEqual(3)
        expect(w.find('.tx .spo').attributes('aria-pressed')).toBe('false')
      })

      it('4 · mise en forme par zone', () => {
        const w = rendre('lien-mentions-et-zones', theme)
        // Texte du message : complet ; les mentions sont rendues en pastilles .mn (lot 4 : 4 derniers chiffres).
        expect(w.find('.mb > .tx').findAll('a').map((a) => a.attributes('href'))).toEqual([
          'https://example.com/exemple', 'https://example.org/page', 'https://example.org/lire',
        ])
        expect(w.find('.mb > .tx').text()).not.toContain('<@')
        expect(w.find('.mb > .tx').findAll('.mn').map((m) => m.text())).toEqual([
          '@membre …5678', '@rôle …6789', '#salon …7890', '@everyone', '@here',
        ])
        const [carte] = cartes(w)
        expect(blocs(carte)).toEqual(['ea', 'et', 'ed', 'fl', 'ft'])
        expect(barre(carte)).toBe('#7a3fc4')
        // Titre : en ligne (italique, souligné, barré), tout le titre est le lien ; pas de bloc.
        const et = carte.find('.et')
        expect(et.classes()).not.toContain('nl')
        expect(et.findAll('a')).toHaveLength(1)
        expect(et.find('a').attributes('href')).toBe('https://example.com/titre')
        expect(et.find('a i, a u, a s').exists()).toBe(true)
        expect(et.find('a a').exists()).toBe(false)
        expect(et.find('p, ul, blockquote, pre, .h1').exists()).toBe(false)
        // Description : complète.
        const ed = carte.find('.ed')
        expect(ed.find('b').exists() && ed.find('i').exists()).toBe(true)
        expect(ed.find('a').attributes('href')).toBe('https://example.com/description')
        expect(ed.find('code').exists() && ed.find('.h1').exists() && ed.find('ul').exists()).toBe(true)
        expect(ed.find('blockquote').exists() && ed.find('pre').exists() && ed.find('.spo').exists()).toBe(true)
        expect(ed.find('.mn').text()).toBe('@membre …5678')
        // Champs : valeur complète, nom en ligne sans lien masqué (écrit tel quel).
        const champs = carte.findAll('.fl > div')
        expect(champs).toHaveLength(2)
        const v = champs[0].find('.tx:not(b *)')
        expect(champs[0].find('b b').exists()).toBe(true)
        expect(champs[0].findAll('a').map((a) => a.attributes('href'))).toEqual(['https://example.com/valeur'])
        expect(champs[0].find('ul').exists() && champs[0].find('blockquote').exists() && champs[0].find('.spo').exists()).toBe(true)
        expect(v.exists()).toBe(true)
        expect(champs[1].find('b a').exists()).toBe(false)
        expect(champs[1].find('b').text()).toBe('Nom avec [un lien masqué](https://example.com/nom)')
        // Auteur et pied : texte brut (les ** et les liens restent écrits).
        const auteur = carte.find('.ea')
        expect(auteur.text()).toBe('Auteur **sans mise en forme** [ni lien](https://example.com/auteur)')
        expect(auteur.find('a, b, i').exists()).toBe(false)
        const pied = carte.find('.ft')
        expect(pied.text()).toBe('Pied **brut** [sans lien](https://example.com/pied)')
        expect(pied.find('a, b, .sep').exists()).toBe(false)
      })

      it('5 · embed complet : tous les blocs, dans l’ordre', () => {
        const w = rendre('embed-complet', theme)
        expect(w.find('.mb > .tx').text()).toBe('La soirée jeux est confirmée !')
        const [carte] = cartes(w)
        expect(blocs(carte)).toEqual(['th', 'ea', 'et', 'ed', 'fl', 'im', 'ft'])
        expect(barre(carte)).toBe('#c2561a')
        const ea = carte.find('.ea')
        expect(ea.find('img.ic').attributes('src')).toBe('https://placehold.co/64x64.png')
        expect(ea.find('a').attributes('href')).toBe('https://example.com/club')
        expect(ea.text()).toBe('Club Jeux de la Forge')
        expect(carte.find('.et a').attributes('href')).toBe('https://example.com/soiree-jeux')
        expect(carte.find('.ed b').text()).toBe('tournoi de Mario Kart')
        expect(carte.find('.ed ul').exists() && carte.find('.ed blockquote').exists()).toBe(true)
        expect(carte.find('.ed a').attributes('href')).toBe('https://example.com/plan')
        // Miniature : à droite, dans le haut de carte ; image : sous les champs, hors du haut de carte.
        expect(carte.find('.top3 > img.th').attributes('src')).toBe('https://placehold.co/160x160.png')
        expect(carte.find('.em > img.im').attributes('src')).toBe('https://placehold.co/800x300.png')
        // Deux champs en ligne (miniature : 2 par rangée) puis un champ non en ligne.
        expect(classesChamps(carte)).toEqual(['sp6', 'sp6', 'f'])
        expect(carte.find('.ft').text()).toBe('Club Jeux•Aujourd’hui à 20:00')
        expect(carte.find('.ft .sep').text()).toBe('•')
        expect(carte.find('.ft time').attributes('datetime')).toBe('2026-12-18T19:00:00.000Z')
      })

      it('5 · la date du pied : aujourd’hui, hier, un autre jour', () => {
        const dates = { aujourdhui: 'Aujourd’hui à 20:00', hier: 'Hier à 20:00', autreJour: '18/12/2026 20:00' }
        for (const [cle, attendu] of Object.entries(dates)) {
          const w = rendre('embed-complet', theme, CONTEXTE_REFERENCE.maintenant[cle])
          expect(w.find('.ft').text()).toBe(`Club Jeux•${attendu}`)
        }
        const w = rendre('dix-embeds', theme, CONTEXTE_REFERENCE.maintenant.hier)
        expect(cartes(w).at(-1).find('.ft').text()).toBe('Le dernier•Hier à 20:00')
      })

      it('6 · champs en ligne : 3 par rangée, 2 avec miniature, rupture sur un champ non en ligne', () => {
        const w = rendre('champs-en-ligne', theme)
        const [a, b] = cartes(w)
        expect(a.find('.th').exists()).toBe(false)
        expect(classesChamps(a)).toEqual(['sp4', 'sp4', 'sp4', 'f', 'sp6', 'sp6', 'f'])
        expect(b.find('.th').exists()).toBe(true)
        expect(classesChamps(b)).toEqual(['sp6', 'sp6', 'f', 'f', 'sp6', 'sp6'])
        expect(barre(a)).toBe('#2563b8')
        expect(barre(b)).toBe('#1b7f4b')
        expect(a.findAll('.fl b').map((n) => n.text()).slice(0, 4)).toEqual(['Lundi', 'Mardi', 'Mercredi', 'Note au milieu'])
      })

      it('7 · embeds empilés : orange, bleu, puis sans couleur (barre grise par défaut)', () => {
        const w = rendre('embeds-empiles', theme)
        const c = cartes(w)
        expect(c.map(barre)).toEqual(['#c2561a', '#2563b8', ''])
        expect(c[2].find('.et a').exists()).toBe(true)
        // Sans couleur, aucune variable --ec : la barre prend var(--d-fi) dans la feuille de style.
        expect(c[2].element.style.cssText).not.toContain('--ec')
      })

      it('8 · embeds minimaux : rien de vide, aucun texte de message', () => {
        const w = rendre('embeds-minimaux', theme)
        expect(w.find('.mb > .tx').exists()).toBe(false)
        const [desc, auteur, titre] = cartes(w)
        expect(blocs(desc)).toEqual(['ed'])
        expect(barre(desc)).toBe('')
        expect(blocs(auteur)).toEqual(['ea'])
        expect(auteur.find('img.ic').exists() && auteur.find('.ea a').exists()).toBe(true)
        expect(barre(auteur)).toBe('#c0392b')
        expect(blocs(titre)).toEqual(['et'])
        expect(titre.find('.et').classes()).toContain('nl')
        expect(titre.find('.et a').exists()).toBe(false)
        expect(barre(titre)).toBe('#5a6070')
      })

      it('9 · textes longs et émojis : rien n’est tronqué, tout est du texte', () => {
        const w = rendre('textes-longs-et-emojis', theme)
        const mot = 'anticonstitutionnellement'.repeat(4)
        expect(w.text()).toContain(mot)
        expect(w.find('.mb > .tx').text()).toContain('👨‍👩‍👧‍👦')
        expect(w.find('.mb > .tx').text()).toContain('🇫🇷')
        const [carte] = cartes(w)
        expect(carte.find('.et').text()).toContain('🛠️')
        expect(carte.find('.ea').text()).toContain('🧑‍🍳')
        expect(carte.find('.ft').text()).toContain('🌟')
        expect(classesChamps(carte)).toEqual(['sp4', 'sp4', 'sp4'])
        expect(carte.find('.ed a').exists()).toBe(true)
        expect(barre(carte)).toBe('#b7791f')
      })

      it('10 · dix embeds : tous affichés, dans l’ordre', () => {
        const w = rendre('dix-embeds', theme)
        const c = cartes(w)
        expect(c).toHaveLength(10)
        expect(c.map((x) => x.find('.et').text())).toEqual(Array.from({ length: 10 }, (_, i) => `Embed ${i + 1} sur 10`))
        expect(c.map(barre)[7]).toBe('')
        expect(c.map(barre).filter(Boolean)).toHaveLength(9)
        expect(c[0].find('.ea').exists()).toBe(true)
        expect(classesChamps(c[3])).toEqual(['sp6', 'sp6'])
        expect(c[9].find('.ft').text()).toContain('Le dernier')
        expect(c.slice(0, 9).some((x) => x.find('.ft').exists())).toBe(false)
      })
    })
  }
})

describe('aperçu : sécurité du code source', () => {
  it('aucun v-html ni innerHTML dans les composants de l’aperçu', () => {
    for (const f of ['ApercuDiscord.vue', 'ApercuMessage.vue', 'ApercuEmbed.vue', 'ImageApercu.vue', 'TexteDiscord.js']) {
      const src = readFileSync(resolve(import.meta.dirname, '../../src/components', f), 'utf8')
      expect(src, f).not.toMatch(/v-html|innerHTML|outerHTML|insertAdjacentHTML/)
    }
  })
})
