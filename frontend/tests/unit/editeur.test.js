import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import { message, reinitialiser } from '../../src/state/message.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'
import { webhook } from '../../src/state/webhook.js'
import { ajouterFichiers, fichiers } from '../../src/state/fichiers.js'

beforeEach(() => {
  localStorage.clear()
  reinitialiser()
  webhook.statut = 'aucun'
})

describe('Nouveau message', () => {
  it('sans brouillon : pas de confirmation', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    await w.find('button.btn:not(.pri)').trigger('click')
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
    w.unmount()
  })

  it('avec seulement des fichiers joints : demande confirmation et le dit, puis les retire', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    ajouterFichiers([new File(['x'], 'photo.jpg', { type: 'image/jpeg' })])
    expect(fichiers.liste).toHaveLength(1)
    const bouton = w.findAll('button').find((b) => b.text().includes('Nouveau message'))
    await bouton.trigger('click')
    await w.vm.$nextTick()
    expect(w.find('[role=alertdialog]').exists()).toBe(true)
    expect(w.find('[role=alertdialog]').text()).toContain('Le fichier joint sera retiré')
    expect(fichiers.liste).toHaveLength(1)
    await w.find('[role=alertdialog] .btn.dng').trigger('click')
    await w.vm.$nextTick()
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
    expect(fichiers.liste).toHaveLength(0)
    w.unmount()
  })

  it('texte, nom et avatar vides mais lien collé : vide le lien et rend le focus à la zone de texte, sans confirmation', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    message.webhookUrl = 'https://discord.com/api/webhooks/123456789012345678/abcdef'
    await w.find('button.btn:not(.pri)').trigger('click')
    await w.vm.$nextTick()
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
    expect(message.webhookUrl).toBe('')
    expect(document.activeElement).toBe(w.find('textarea').element)
    w.unmount()
  })

  it('avec brouillon : confirmation, Échap annule, confirmer efface tout', async () => {
    localStorage.setItem(CLE_BROUILLON, JSON.stringify({ v: 1, content: 'abc', username: '', avatar_url: '' }))
    const w = mount(EditeurMessage, { attachTo: document.body })
    expect(message.content).toBe('abc')
    const bouton = w.findAll('button').find((b) => b.text().includes('Nouveau message'))
    await bouton.trigger('click')
    expect(w.find('[role=alertdialog]').exists()).toBe(true)
    expect(w.find('#nouveau-texte').text()).toBe('Le texte, les embeds et le brouillon seront effacés de cet appareil, et le lien du webhook devra être recollé.')
    await w.find('.dlg').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
    expect(document.activeElement).toBe(bouton.element)
    expect(message.content).toBe('abc')

    await bouton.trigger('click')
    await w.find('.btn.dng').trigger('click')
    expect(message.content).toBe('')
    expect(localStorage.getItem(CLE_BROUILLON)).toBeNull()
    w.unmount()
  })
})

describe('Aperçu défilant', () => {
  it('la zone qui défile est atteignable au clavier et nommée', () => {
    const w = mount(EditeurMessage)
    const zone = w.find('.pv-body')
    expect(zone.attributes('tabindex')).toBe('0')
    expect(zone.attributes('role')).toBe('region')
    expect(zone.attributes('aria-label')).toBeTruthy()
    w.unmount()
  })
})

describe('raison d’envoi grisé : annonce polie', () => {
  it('role="status" (jamais alert), relié au bouton par aria-describedby', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    message.webhookUrl = 'https://discord.com/api/webhooks/123456789012345678/abcdef'
    webhook.statut = 'ok'
    message.content = 'Bonjour'
    await w.vm.$nextTick()
    const zones = [['.sendbox button.pri', 'why-envoi'], ['.bar button.pri', 'why-envoi-bar']]
    // Zones live présentes en permanence, vides tant qu'il n'y a pas de raison.
    for (const [bouton, id] of zones) {
      const zone = w.find('#' + id)
      expect(zone.exists()).toBe(true)
      expect(zone.find('.why').exists()).toBe(false)
      expect(zone.text()).toBe('')
      expect(w.find(bouton).attributes('aria-describedby')).toBeUndefined()
    }
    const zonesAvant = zones.map(([, id]) => w.find('#' + id).element)
    webhook.statut = 'aucun'
    message.webhookUrl = 'pas un lien'
    await w.vm.$nextTick()
    zones.forEach(([bouton, id], i) => {
      expect(w.find(bouton).attributes('aria-describedby')).toBe(id)
      const zone = w.find('#' + id)
      expect(zone.element).toBe(zonesAvant[i]) // même nœud : jamais recréé
      expect(zone.attributes('role')).toBe('status')
      expect(zone.attributes('aria-live')).toBe('polite')
      expect(zone.attributes('aria-atomic')).toBe('true')
      expect(zone.find('.why').text().length).toBeGreaterThan(0)
    })
    expect(w.find('.why[role=alert]').exists()).toBe(false)
    w.unmount()
  })
})
