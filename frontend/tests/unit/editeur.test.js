import { beforeEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import EditeurMessage from '../../src/components/EditeurMessage.vue'
import { message, reinitialiser } from '../../src/state/message.js'
import { CLE_BROUILLON } from '../../src/state/brouillon.js'

beforeEach(() => {
  localStorage.clear()
  reinitialiser()
})

describe('Nouveau message', () => {
  it('sans brouillon : pas de confirmation', async () => {
    const w = mount(EditeurMessage, { attachTo: document.body })
    await w.find('button.btn:not(.pri)').trigger('click')
    expect(w.find('[role=alertdialog]').exists()).toBe(false)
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
    message.webhookUrl = 'pas un lien'
    message.content = 'Bonjour'
    await w.vm.$nextTick()
    for (const [bouton, id] of [['.sendbox button.pri', 'why-envoi'], ['.bar button.pri', 'why-envoi-bar']]) {
      const b = w.find(bouton)
      expect(b.attributes('aria-describedby')).toBe(id)
      const why = w.find('#' + id)
      expect(why.attributes('role')).toBe('status')
    }
    expect(w.find('.why[role=alert]').exists()).toBe(false)
    w.unmount()
  })
})
