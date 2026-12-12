import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import { message, reinitialiser } from '../../src/state/message.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'
import { raison, webhook } from '../../src/state/webhook.js'

let w
beforeEach(() => {
  localStorage.clear()
  reinitialiser()
  webhook.statut = 'aucun'
})

const monter = () => (w = mount(EditeurMessage, { attachTo: document.body }))
const fin = () => w.unmount()
const flush = async () => {
  await w.vm.$nextTick()
  await w.vm.$nextTick()
}
const bouton = (txt) => w.findAll('button').find((b) => b.text().includes(txt))
const cartes = () => w.findAll('details.card')
const clic = async (el) => {
  await el.trigger('click')
  await flush()
}
const ajouterEmbed = async () => clic(bouton('Ajouter un embed'))
const groupe = (nom) => w.find(`[role=group][aria-label="${nom}"]`)
const norm = (t) => t.replace(/[\u202f\u00a0]/g, ' ')
const lienOk = () => {
  message.webhookUrl = 'https://discord.com/api/webhooks/123456789012345678/abcdef'
  webhook.statut = 'ok'
}
const annonce = () => w.find('#s4 [aria-live=polite]').text()

describe('section Embeds', () => {
  it('affiche le titre, le compteur et l’aide de la maquette', () => {
    monter()
    const h = w.find('#t-s4')
    expect(norm(h.text())).toBe('4. Embeds 0 / 10 · 0 / 6 000')
    expect(w.find('#s4 .hint').text()).toBe('Un embed est une carte colorée sous le texte. Touchez une carte pour l’ouvrir ou la replier.')
    expect(w.find('nav.rail').text()).toContain('4. Embeds')
    fin()
  })

  it('ajoute un embed déplié jusqu’à 10, puis le bouton est indisponible avec une explication', async () => {
    monter()
    await ajouterEmbed()
    expect(message.embeds).toHaveLength(1)
    expect(cartes()[0].attributes('open')).toBeDefined()
    expect(cartes()[0].find('summary').text()).toContain('Embed 1 · sans titre')
    expect(cartes()[0].find('summary .dot').exists()).toBe(true)
    expect(document.activeElement.id).toBe(`emb-${message.embeds[0].id}-titre`)
    expect(annonce()).toBe('Embed 1 ajouté.')
    for (let i = 0; i < 9; i++) await ajouterEmbed()
    expect(message.embeds).toHaveLength(10)
    const ajout = w.find('#emb-ajouter')
    expect(ajout.text()).toBe('＋ Ajouter un embed (10 / 10)')
    expect(ajout.attributes('aria-disabled')).toBe('true')
    expect(w.find('#' + ajout.attributes('aria-describedby')).text()).toContain('10 embeds au plus')
    await clic(ajout)
    expect(message.embeds).toHaveLength(10)
    expect(w.find('#t-s4').text()).toContain('10 / 10')
    fin()
  })

  it('un nouvel embed s’ouvre, les autres restent repliables', async () => {
    monter()
    await ajouterEmbed()
    await ajouterEmbed()
    const [c1, c2] = cartes()
    expect(c2.attributes('open')).toBeDefined()
    await clic(c1.find('summary'))
    expect(cartes()[0].attributes('open')).toBeUndefined()
    await clic(cartes()[0].find('summary'))
    expect(cartes()[0].attributes('open')).toBeDefined()
    fin()
  })
})

describe('actions sur les embeds', () => {
  async function deuxEmbeds() {
    await ajouterEmbed()
    await ajouterEmbed()
    message.embeds[0].title = 'Premier'
    message.embeds[1].title = 'Second'
    await flush()
  }

  it('Monter et Descendre : aria-disabled aux extrémités, déplacement, annonce et focus', async () => {
    monter()
    await deuxEmbeds()
    const [a, b] = message.embeds.map((e) => e.id)
    const g1 = groupe('Actions sur l’embed 1')
    expect(g1.exists()).toBe(true)
    expect(g1.findAll('button').map((x) => x.text())).toEqual(['⧉ Dupliquer', '↑ Monter', '↓ Descendre'])
    expect(g1.findAll('button')[1].attributes('aria-disabled')).toBe('true')
    expect(groupe('Actions sur l’embed 2').findAll('button')[2].attributes('aria-disabled')).toBe('true')
    await clic(g1.findAll('button')[1]) // sans effet
    expect(message.embeds.map((e) => e.id)).toEqual([a, b])
    await clic(g1.findAll('button')[2])
    expect(message.embeds.map((e) => e.id)).toEqual([b, a])
    expect(annonce()).toBe('Embed 2 « Premier » déplacé en position 2 sur 2.')
    expect(document.activeElement.id).toBe(`emb-${a}-descendre`)
    expect(cartes()[0].find('summary').text()).toContain('Embed 1 · Second')
    await clic(w.find(`#emb-${a}-monter`))
    expect(message.embeds.map((e) => e.id)).toEqual([a, b])
    expect(document.activeElement.id).toBe(`emb-${a}-monter`)
    fin()
  })

  it('Monter et Descendre expliquent leur indisponibilité aux bornes par une phrase visible (embed)', async () => {
    monter()
    await deuxEmbeds()
    const [a, b] = message.embeds.map((e) => e.id)
    const bouton = (id) => w.find(`#emb-${id}`)
    const monterA = bouton(`${a}-monter`)
    const infoA = w.find(`#emb-${a}-position`)
    expect(monterA.attributes('aria-describedby')).toBe(`emb-${a}-position`)
    expect(infoA.text()).toBe('Déjà en première position.')
    expect(infoA.classes()).toContain('hint')
    expect(infoA.classes()).not.toContain('vh')
    expect(bouton(`${a}-descendre`).attributes('aria-describedby')).toBeUndefined()
    expect(bouton(`${b}-descendre`).attributes('aria-describedby')).toBe(`emb-${b}-position`)
    expect(w.find(`#emb-${b}-position`).text()).toBe('Déjà en dernière position.')
    expect(w.find(`#emb-${b}-position`).classes()).toContain('hint')
    expect(bouton(`${b}-monter`).attributes('aria-describedby')).toBeUndefined()
    expect(monterA.attributes('disabled')).toBeUndefined()
    fin()
  })

  it('Un embed seul : une seule phrase « Seul élément », reliée aux deux boutons', async () => {
    monter()
    await ajouterEmbed()
    const a = message.embeds[0].id
    const phrases = w.findAll(`#emb-${a}-position`)
    expect(phrases).toHaveLength(1)
    expect(phrases[0].text()).toBe('Seul élément : rien à déplacer.')
    expect(phrases[0].classes()).toContain('hint')
    for (const n of ['monter', 'descendre']) {
      const btn = w.find(`#emb-${a}-${n}`)
      expect(btn.attributes('aria-disabled')).toBe('true')
      expect(btn.attributes('aria-describedby')).toBe(`emb-${a}-position`)
    }
    fin()
  })

  it('Un embed au milieu n’affiche aucune phrase de position', async () => {
    monter()
    await ajouterEmbed()
    await ajouterEmbed()
    await ajouterEmbed()
    const milieu = message.embeds[1].id
    expect(w.find(`#emb-${milieu}-position`).exists()).toBe(false)
    expect(w.find(`#emb-${milieu}-monter`).attributes('aria-describedby')).toBeUndefined()
    expect(w.find(`#emb-${milieu}-descendre`).attributes('aria-describedby')).toBeUndefined()
    fin()
  })

  it('Dupliquer place la copie juste après, avec de nouveaux identifiants, et la met au focus', async () => {
    monter()
    await deuxEmbeds()
    message.embeds[0].fields.push({ id: 'x1', name: 'N', value: 'V', inline: true })
    await clic(groupe('Actions sur l’embed 1').findAll('button')[0])
    expect(message.embeds.map((e) => e.title)).toEqual(['Premier', 'Premier', 'Second'])
    const [o, copie] = message.embeds
    expect(copie.id).not.toBe(o.id)
    expect(copie.fields[0].id).not.toBe('x1')
    expect(copie.fields[0].name).toBe('N')
    expect(document.activeElement.id).toBe(`emb-${copie.id}-resume`)
    expect(annonce()).toContain('Embed 1 « Premier » dupliqué')
    fin()
  })

  it('Dupliquer est indisponible à 10 embeds, avec une explication', async () => {
    monter()
    for (let i = 0; i < 10; i++) await ajouterEmbed()
    const dup = groupe('Actions sur l’embed 1').findAll('button')[0]
    expect(dup.attributes('aria-disabled')).toBe('true')
    expect(w.find('#' + dup.attributes('aria-describedby')).text()).toContain('Limite atteinte')
    await clic(dup)
    expect(message.embeds).toHaveLength(10)
    fin()
  })

  it('Supprimer demande une confirmation nommée ; Annuler garde l’embed, Échap aussi', async () => {
    monter()
    await deuxEmbeds()
    message.embeds[0].fields.push({ id: 'f1', name: 'a', value: 'b', inline: false }, { id: 'f2', name: 'c', value: 'd', inline: false })
    await flush()
    const carte = cartes()[0]
    expect(carte.find('[role=alertdialog]').exists()).toBe(false)
    await clic(carte.find('details.conf > summary'))
    const dlg = cartes()[0].find('[role=alertdialog]')
    expect(dlg.attributes('aria-label')).toBe('Supprimer l’embed 1')
    expect(dlg.text()).toBe('Supprimer l’embed 1 « Premier » ? Ses 2 champs sont supprimés avec lui. Le texte du message n’est pas touché.AnnulerOui, supprimer')
    expect(document.activeElement.textContent).toBe('Annuler')
    await clic(dlg.findAll('button')[0])
    expect(message.embeds).toHaveLength(2)
    expect(document.activeElement.id).toBe(`emb-${message.embeds[0].id}-supprimer`)
    await clic(cartes()[0].find('details.conf > summary'))
    await cartes()[0].find('[role=alertdialog]').trigger('keydown', { key: 'Escape' })
    await flush()
    expect(cartes()[0].find('[role=alertdialog]').exists()).toBe(false)
    expect(message.embeds).toHaveLength(2)
    fin()
  })

  it('confirmer supprime l’embed, annonce et met le focus sur la carte suivante', async () => {
    monter()
    await deuxEmbeds()
    const second = message.embeds[1].id
    await clic(cartes()[0].find('details.conf > summary'))
    await clic(cartes()[0].findAll('[role=alertdialog] button')[1])
    expect(message.embeds.map((e) => e.title)).toEqual(['Second'])
    expect(annonce()).toBe('Embed 1 « Premier » supprimé.')
    expect(document.activeElement.id).toBe(`emb-${second}-resume`)
    // dernier embed supprimé : le focus va au bouton d’ajout
    await clic(cartes()[0].find('details.conf > summary'))
    await clic(cartes()[0].findAll('[role=alertdialog] button')[1])
    expect(message.embeds).toHaveLength(0)
    expect(document.activeElement.id).toBe('emb-ajouter')
    fin()
  })
})

describe('champs de l’embed', () => {
  async function avecEmbed() {
    await ajouterEmbed()
    return message.embeds[0]
  }
  const champs = () => w.findAll('details.fld')

  it('ajoute des champs jusqu’à 25, puis le bouton est indisponible avec une explication', async () => {
    monter()
    const e = await avecEmbed()
    expect(w.find(`#emb-${e.id}-champs-resume`).text()).toBe('Champs (0 / 25)')
    for (let i = 0; i < 25; i++) await clic(w.find(`#emb-${e.id}-ajouter-champ`))
    expect(e.fields).toHaveLength(25)
    expect(w.find(`#emb-${e.id}-champs-resume`).text()).toBe('Champs (25 / 25)')
    const ajout = w.find(`#emb-${e.id}-ajouter-champ`)
    expect(ajout.attributes('aria-disabled')).toBe('true')
    expect(w.find('#' + ajout.attributes('aria-describedby')).text()).toContain('25 champs au plus')
    await clic(ajout)
    expect(e.fields).toHaveLength(25)
    fin()
  })

  it('un champ nouveau est déplié, avec nom, valeur, « en ligne », actions nommées et focus sur son nom', async () => {
    monter()
    const e = await avecEmbed()
    await clic(w.find(`#emb-${e.id}-ajouter-champ`))
    const c = e.fields[0]
    expect(document.activeElement.id).toBe(`emb-${e.id}-c-${c.id}-nom`)
    e.fields[0].name = 'Date'
    e.fields[0].value = 'Vendredi'
    await flush()
    const f = champs()[0]
    expect(f.attributes('open')).toBeDefined()
    expect(f.find('summary').text()).toBe('DateVendredi')
    await f.find('input[type=checkbox]').setValue(true)
    expect(c.inline).toBe(true)
    expect(champs()[0].find('summary .chip').text()).toBe('en ligne')
    expect(groupe('Actions sur le champ « Date »').findAll('button').map((x) => x.text())).toEqual([
      '↑ Monter', '↓ Descendre', '⧉ Dupliquer', '✕ Supprimer le champ',
    ])
    expect(f.find('label[for$="-nom"]').text()).toBe('Nom du champ')
    fin()
  })

  it('Monter et Descendre expliquent leur indisponibilité aux bornes par une phrase visible (champ)', async () => {
    monter()
    const e = await avecEmbed()
    for (const n of ['A', 'B']) {
      await clic(w.find(`#emb-${e.id}-ajouter-champ`))
      e.fields[e.fields.length - 1].name = n
      e.fields[e.fields.length - 1].value = n.toLowerCase()
    }
    await flush()
    const [a, b] = e.fields
    const p = (c) => `#emb-${e.id}-c-${c.id}`
    expect(w.find(`${p(a)}-monter`).attributes('aria-describedby')).toBe(`emb-${e.id}-c-${a.id}-position`)
    expect(w.find(`${p(a)}-position`).text()).toBe('Déjà en première position.')
    expect(w.find(`${p(a)}-position`).classes()).toContain('hint')
    expect(w.find(`${p(a)}-descendre`).attributes('aria-describedby')).toBeUndefined()
    expect(w.find(`${p(b)}-descendre`).attributes('aria-describedby')).toBe(`emb-${e.id}-c-${b.id}-position`)
    expect(w.find(`${p(b)}-position`).text()).toBe('Déjà en dernière position.')
    expect(w.find(`${p(b)}-position`).classes()).toContain('hint')
    expect(w.find(`${p(b)}-monter`).attributes('aria-describedby')).toBeUndefined()
    fin()
  })

  it('Un champ seul : une seule phrase « Seul élément », reliée aux deux boutons', async () => {
    monter()
    const e = await avecEmbed()
    await clic(w.find(`#emb-${e.id}-ajouter-champ`))
    await flush()
    const p = `#emb-${e.id}-c-${e.fields[0].id}`
    expect(w.findAll(`${p}-position`)).toHaveLength(1)
    expect(w.find(`${p}-position`).text()).toBe('Seul élément : rien à déplacer.')
    for (const n of ['monter', 'descendre']) {
      expect(w.find(`${p}-${n}`).attributes('aria-describedby')).toBe(`emb-${e.id}-c-${e.fields[0].id}-position`)
    }
    fin()
  })

  it('Monter, Descendre et Dupliquer un champ', async () => {
    monter()
    const e = await avecEmbed()
    for (const n of ['A', 'B', 'C']) {
      await clic(w.find(`#emb-${e.id}-ajouter-champ`))
      e.fields[e.fields.length - 1].name = n
      e.fields[e.fields.length - 1].value = n.toLowerCase()
    }
    await flush()
    const [a, b] = e.fields
    expect(groupe('Actions sur le champ « A »').findAll('button')[0].attributes('aria-disabled')).toBe('true')
    expect(groupe('Actions sur le champ « C »').findAll('button')[1].attributes('aria-disabled')).toBe('true')
    await clic(groupe('Actions sur le champ « A »').findAll('button')[1])
    expect(e.fields.map((c) => c.name)).toEqual(['B', 'A', 'C'])
    expect(annonce()).toBe('Champ « A » déplacé en position 2 sur 3.')
    expect(document.activeElement.id).toBe(`emb-${e.id}-c-${a.id}-descendre`)
    await clic(groupe('Actions sur le champ « A »').findAll('button')[0])
    expect(e.fields.map((c) => c.name)).toEqual(['A', 'B', 'C'])
    await clic(groupe('Actions sur le champ « B »').findAll('button')[2])
    expect(e.fields.map((c) => c.name)).toEqual(['A', 'B', 'B', 'C'])
    expect(e.fields[2].id).not.toBe(b.id)
    expect(document.activeElement.id).toBe(`emb-${e.id}-c-${e.fields[2].id}-resume`)
    fin()
  })

  it('supprime un champ, affiche la note avec Annuler, puis le rétablit à sa place', async () => {
    monter()
    const e = await avecEmbed()
    for (const n of ['A', 'B', 'C']) {
      await clic(w.find(`#emb-${e.id}-ajouter-champ`))
      e.fields[e.fields.length - 1].name = n
      e.fields[e.fields.length - 1].value = 'v'
    }
    await flush()
    expect(w.find('.note.undo').exists()).toBe(false)
    await clic(groupe('Actions sur le champ « B »').findAll('button')[3])
    expect(e.fields.map((c) => c.name)).toEqual(['A', 'C'])
    expect(w.find('.note.undo').text()).toContain('champ « B » supprimé.')
    expect(annonce()).toContain('Champ « B » supprimé')
    expect(document.activeElement.id).toContain('-resume') // champ voisin
    await clic(w.find('.note.undo button'))
    expect(e.fields.map((c) => c.name)).toEqual(['A', 'B', 'C'])
    expect(w.find('.note.undo').exists()).toBe(false)
    expect(annonce()).toBe('Champ « B » rétabli.')
    fin()
  })
})

describe('couleur, date et autres réglages', () => {
  async function avecEmbed() {
    monter()
    await ajouterEmbed()
    return message.embeds[0]
  }

  it('7 pastilles en vrais boutons radio dans un radiogroup nommé, la phrase de couleur suit', async () => {
    const e = await avecEmbed()
    const rg = w.find('[role=radiogroup]')
    expect(w.find('#' + rg.attributes('aria-labelledby')).text()).toBe('Couleur')
    const radios = rg.findAll('input[type=radio]')
    expect(radios).toHaveLength(7)
    expect(rg.findAll('b.vh').map((b) => b.text())).toEqual(['Orange', 'Rouge', 'Jaune', 'Vert', 'Bleu', 'Violet', 'Gris'])
    expect(radios[0].element.checked).toBe(true)
    expect(w.text()).toContain('Couleur choisie : Orange (#C2561A). La même barre apparaît dans l’aperçu.')
    await radios[1].setValue(true)
    expect(e.color).toBe('#c0392b')
    expect(w.text()).toContain('Couleur choisie : Rouge (#C0392B)')
    expect(w.find('summary .dot').attributes('data-couleur')).toBe('rouge')
    expect(new Set(radios.map((r) => r.attributes('name'))).size).toBe(1)
    fin()
  })

  it('« Autre couleur » : sélecteur natif, couleur libre prise en compte', async () => {
    const e = await avecEmbed()
    const sel = w.find('label.oth input[type=color]')
    expect(w.find('label.oth').text()).toContain('Autre couleur')
    await sel.setValue('#123abc')
    expect(e.color).toBe('#123abc')
    expect(w.text()).toContain('Couleur choisie : personnalisée (#123ABC)')
    expect(w.findAll('[role=radiogroup] input:checked')).toHaveLength(0)
    fin()
  })

  it('date en datetime-local, effaçable', async () => {
    const e = await avecEmbed()
    await clic(w.findAll('details.sub > summary').find((s) => s.text() === 'Pied de page et date'))
    const date = w.find(`#emb-${e.id}-date`)
    expect(date.attributes('type')).toBe('datetime-local')
    expect(w.find(`label[for="emb-${e.id}-date"]`).text()).toBe('Date du pied de page')
    expect(w.text()).not.toContain('Effacer la date')
    await date.setValue('2026-12-18T20:00')
    expect(e.timestamp).toBe('2026-12-18T20:00')
    await w.find(`#emb-${e.id}-pied`).setValue('Club')
    expect(e.footer_text).toBe('Club')
    await clic(bouton('Effacer la date'))
    expect(e.timestamp).toBe('')
    expect(document.activeElement.id).toBe(`emb-${e.id}-date`)
    fin()
  })

  it('titre, lien, description (avec barre d’outils et compteur), auteur, miniature et image sont éditables', async () => {
    const e = await avecEmbed()
    await w.find(`#emb-${e.id}-titre`).setValue('Titre')
    await w.find(`#emb-${e.id}-lien`).setValue('https://exemple.fr')
    await w.find(`#emb-${e.id}-description`).setValue('Bonjour')
    expect(e.title).toBe('Titre')
    expect(e.url).toBe('https://exemple.fr')
    expect(e.description).toBe('Bonjour')
    expect(norm(w.find(`#emb-${e.id}-cnt-description`).text())).toBe('7 / 4 096')
    expect(w.find(`#emb-${e.id}-description`).attributes('aria-describedby')).toContain(`emb-${e.id}-cnt-description`)
    expect(w.find(`#tb-emb-${e.id}-description-langage`).exists()).toBe(true)
    expect(w.findAll('#s4 [role=toolbar]')).toHaveLength(1)
    // la barre agit sur la description de l’embed
    await w.find('#s4 [role=toolbar] [data-action=gras]').trigger('click')
    expect(e.description).toContain('****')
    for (const [sous, champs] of [
      ['Auteur', ['auteur-nom', 'auteur-lien', 'auteur-icone']],
      ['Miniature et image', ['miniature', 'image']],
    ]) {
      await clic(w.findAll('details.sub > summary').find((s) => s.text() === sous))
      for (const c of champs) expect(w.find(`#emb-${e.id}-${c}`).exists()).toBe(true)
    }
    await w.find(`#emb-${e.id}-auteur-nom`).setValue('Moi')
    await w.find(`#emb-${e.id}-miniature`).setValue('https://exemple.fr/m.png')
    expect(e.author.name).toBe('Moi')
    expect(e.thumbnail_url).toBe('https://exemple.fr/m.png')
    expect(w.find('summary').text()).toContain('Embed 1 · Titre')
    fin()
  })
})

describe('validation visible', () => {
  it('embed vide : explication dans la carte et raison sur le bouton Envoyer', async () => {
    monter()
    lienOk()
    message.content = 'Bonjour'
    await ajouterEmbed()
    expect(w.find('.body > .note.er').text()).toContain('Cet embed est vide')
    expect(w.find('summary .chip.er').text()).toBe('à corriger')
    expect(raison.value).toContain('Embed 1 : Cet embed est vide')
    expect(w.find('#why-envoi .why').text()).toContain('Embed 1 : Cet embed est vide')
    expect(w.find('.sendbox button').attributes('aria-disabled')).toBe('true')
    fin()
  })

  it('adresse invalide : aria-invalid et aria-describedby sur le champ', async () => {
    monter()
    await ajouterEmbed()
    const e = message.embeds[0]
    const lien = w.find(`#emb-${e.id}-lien`)
    expect(lien.attributes('aria-invalid')).toBe('false')
    await lien.setValue('pas une adresse')
    expect(lien.attributes('aria-invalid')).toBe('true')
    const err = w.find('#' + lien.attributes('aria-describedby'))
    expect(err.text()).toContain('doit commencer par http:// ou https://')
    await lien.setValue('https://exemple.fr')
    expect(lien.attributes('aria-invalid')).toBe('false')
    expect(lien.attributes('aria-describedby')).toBeUndefined()
    fin()
  })

  it('champ incomplet : l’erreur est près du champ concerné', async () => {
    monter()
    lienOk()
    await ajouterEmbed()
    const e = message.embeds[0]
    e.title = 'T'
    await clic(w.find(`#emb-${e.id}-ajouter-champ`))
    const c = e.fields[0]
    await w.find(`#emb-${e.id}-c-${c.id}-valeur`).setValue('v')
    const nom = w.find(`#emb-${e.id}-c-${c.id}-nom`)
    expect(nom.attributes('aria-invalid')).toBe('true')
    expect(w.find('#' + nom.attributes('aria-describedby')).text()).toContain('Le champ 1 n’a pas de nom')
    expect(raison.value).toContain('Embed 1 : Le champ 1 n’a pas de nom')
    fin()
  })

  it('limite dépassée : compteur en erreur, message près de la description', async () => {
    monter()
    await ajouterEmbed()
    const e = message.embeds[0]
    e.description = 'a'.repeat(4097)
    await flush()
    expect(w.find(`#emb-${e.id}-cnt-description`).classes()).toContain('over')
    expect(norm(w.find(`#emb-${e.id}-cnt-description`).text())).toBe('✖ 4 097 / 4 096')
    const d = w.find(`#emb-${e.id}-description`)
    expect(d.attributes('aria-invalid')).toBe('true')
    expect(w.find(`#emb-${e.id}-err-description`).text()).toContain('dépasse de 1 caractère')
    fin()
  })
})

describe('accessibilité', () => {
  it('étiquettes reliées, identifiants uniques, groupes nommés', async () => {
    monter()
    await ajouterEmbed()
    await ajouterEmbed()
    for (const e of message.embeds) await clic(w.find(`#emb-${e.id}-ajouter-champ`))
    const ids = w.findAll('[id]').map((n) => n.attributes('id'))
    expect(new Set(ids).size).toBe(ids.length)
    for (const l of w.findAll('#s4 label[for]')) expect(w.find('#' + l.attributes('for')).exists(), l.attributes('for')).toBe(true)
    // chaque champ de saisie visible a une étiquette ou un nom
    for (const ch of w.findAll('#s4 input:not([type=radio]):not([type=color]):not([type=checkbox]), #s4 textarea')) {
      expect(w.find(`label[for="${ch.attributes('id')}"]`).exists(), ch.attributes('id')).toBe(true)
    }
    expect(groupe('Actions sur l’embed 2').exists()).toBe(true)
    expect(w.findAll('#s4 [role=group]').every((g) => g.attributes('aria-label'))).toBe(true)
    expect(w.findAll('#s4 [draggable=true]')).toHaveLength(0)
    fin()
  })

  it('les cartes reprennent les classes de la maquette', async () => {
    monter()
    await ajouterEmbed()
    const c = cartes()[0]
    expect(c.find('summary > .dot').exists()).toBe(true)
    expect(c.find('.body > .acts').exists()).toBe(true)
    expect(c.findAll('details.sub > summary').map((s) => s.text().replace(/\s+/g, ' '))).toEqual([
      'Auteur', 'Champs (0 / 25)', 'Miniature et image', 'Pied de page et date',
    ])
    expect(c.find('details.conf > summary.btn.dng').text()).toBe('🗑 Supprimer l’embed 1')
    fin()
  })
})

describe('brouillon', () => {
  it('une modification d’embed met à jour le brouillon sur l’appareil, sans identifiants locaux', async () => {
    vi.useFakeTimers()
    monter()
    await w.vm.$nextTick()
    await ajouterEmbed()
    await w.find(`#emb-${message.embeds[0].id}-titre`).setValue('Mon titre')
    vi.advanceTimersByTime(500)
    let d = JSON.parse(localStorage.getItem(CLE_BROUILLON))
    expect(d.v).toBe(2)
    expect(d.embeds[0].title).toBe('Mon titre')
    expect(d.embeds[0].id).toBeUndefined()
    await w.find(`#emb-${message.embeds[0].id}-ajouter-champ`).trigger('click')
    message.embeds[0].fields[0].name = 'N'
    await flush()
    vi.advanceTimersByTime(500)
    d = JSON.parse(localStorage.getItem(CLE_BROUILLON))
    expect(d.embeds[0].fields[0].name).toBe('N')
    fin()
    vi.useRealTimers()
  })
})
