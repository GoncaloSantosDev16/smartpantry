import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { useShoppingListStore } from '@/stores/shoppingList'
import ShoppingListDrawer from './ShoppingListDrawer.vue'

// O IndexedDB (fake-indexeddb) responde em macrotarefas: flushPromises não chega.
const settle = async () => {
  for (let i = 0; i < 5; i++) {
    await new Promise((r) => setTimeout(r, 10))
    await flushPromises()
  }
}
// Datas relativas a hoje (AAAA-MM-DD, hora local): os testes não envelhecem com o calendário.
const diasDepois = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const q = (sel) => document.body.querySelector(sel)
const qa = (sel) => [...document.body.querySelectorAll(sel)]
const row = (name) => q(`[data-testid="transfer-item"][data-name="${name}"]`)
const click = async (el) => { el.click(); await settle() }
const type = async (el, value) => { el.value = value; el.dispatchEvent(new Event('input')); el.dispatchEvent(new Event('change')); await settle() }

let wrapper
async function openDrawer() {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useShoppingListStore()
  const leite = await store.addItem({ name: 'Leite', quantity: 2, unit: 'L' })
  const ovos = await store.addItem({ name: 'Ovos', quantity: 12, unit: 'un' })
  await store.addItem({ name: 'Pão', quantity: 1, unit: 'un' })
  await store.toggleChecked(leite.id)
  await store.toggleChecked(ovos.id)
  wrapper = mount(ShoppingListDrawer, { props: { open: false }, global: { plugins: [pinia] }, attachTo: document.body })
  await wrapper.setProps({ open: true })
  await settle()
  return store
}

beforeEach(async () => {
  wrapper?.unmount()
  document.body.innerHTML = ''
  await Promise.all(db.tables.map((t) => t.clear()))
})

describe('ShoppingTransferPanel (US-25 / SCRUM-168)', () => {
  it('só mostra o botão com itens comprados e lista apenas esses', async () => {
    await openDrawer()
    expect(q('[data-testid="shopping-transfer-start"]').textContent).toContain('(2)')
    await click(q('[data-testid="shopping-transfer-start"]'))
    expect(qa('[data-testid="transfer-item"]').map((e) => e.dataset.name)).toEqual(['Leite', 'Ovos'])
    expect(row('Leite').querySelector('[data-testid="transfer-item-qty"]').value).toBe('2')
    expect(row('Leite').querySelector('[data-testid="transfer-item-unit"]').value).toBe('L')
    expect(row('Leite').querySelector('[data-testid="transfer-item-category"]').value).toBe('Laticínios')
  })

  it('confirmar passa os itens para a despensa e tira-os da lista', async () => {
    await openDrawer()
    await click(q('[data-testid="shopping-transfer-start"]'))
    await type(row('Leite').querySelector('[data-testid="transfer-item-qty"]'), '1')
    await type(row('Leite').querySelector('[data-testid="transfer-item-expiration"]'), diasDepois(7))
    await type(row('Ovos').querySelector('[data-testid="transfer-item-expiration"]'), diasDepois(14))
    await click(q('[data-testid="shopping-transfer-confirm"]'))

    const pantry = await db.pantryItems.toArray()
    expect(pantry.map((i) => [i.name, i.quantity, i.unit, i.category, i.expirationDate])).toEqual([
      ['Leite', 1, 'L', 'Laticínios', diasDepois(7)],
      ['Ovos', 12, 'un', 'Outro', diasDepois(14)],
    ])
    expect(q('[data-testid="shopping-transfer-done"]').textContent).toContain('2 itens')
    expect(qa('[data-testid="shopping-item"]').map((e) => e.dataset.name)).toEqual(['Pão'])
  })

  it('um item deixado de fora fica na lista, comprado', async () => {
    await openDrawer()
    await click(q('[data-testid="shopping-transfer-start"]'))
    await click(row('Ovos').querySelector('[data-testid="transfer-item-toggle"]'))
    expect(row('Ovos').dataset.included).toBe('false')
    await type(row('Leite').querySelector('[data-testid="transfer-item-expiration"]'), diasDepois(7))
    await click(q('[data-testid="shopping-transfer-confirm"]'))
    expect((await db.pantryItems.toArray()).map((i) => i.name)).toEqual(['Leite'])
    expect(q('[data-testid="shopping-item"][data-name="Ovos"]').dataset.checked).toBe('true')
  })

  it('quantidade inválida mostra erro e bloqueia a confirmação', async () => {
    await openDrawer()
    await click(q('[data-testid="shopping-transfer-start"]'))
    await type(row('Ovos').querySelector('[data-testid="transfer-item-qty"]'), '1.5')
    expect(row('Ovos').querySelector('[data-testid="transfer-item-error"]').textContent).toMatch(/inteiros/)
    expect(q('[data-testid="shopping-transfer-confirm"]').disabled).toBe(true)
    await type(row('Ovos').querySelector('[data-testid="transfer-item-qty"]'), '0')
    expect(row('Ovos').querySelector('[data-testid="transfer-item-error"]').textContent).toMatch(/maior que 0/)
  })

  it('SCRUM-178: sem validade não deixa confirmar', async () => {
    await openDrawer()
    await click(q('[data-testid="shopping-transfer-start"]'))
    expect(row('Leite').querySelector('[data-testid="transfer-item-error"]').textContent).toMatch(/obrigatória/)
    expect(q('[data-testid="shopping-transfer-confirm"]').disabled).toBe(true)
  })

  it('cancelar volta à lista sem mexer em nada', async () => {
    await openDrawer()
    await click(q('[data-testid="shopping-transfer-start"]'))
    await click(q('[data-testid="shopping-transfer-cancel"]'))
    expect(q('[data-testid="shopping-transfer"]')).toBeNull()
    expect(await db.pantryItems.count()).toBe(0)
    expect(qa('[data-testid="shopping-item"]')).toHaveLength(3)
  })

  it('sem itens comprados não há botão de transferir', async () => {
    const store = await openDrawer()
    for (const i of [...store.checkedItems]) await store.toggleChecked(i.id)
    await settle()
    expect(q('[data-testid="shopping-transfer-start"]')).toBeNull()
  })
})
