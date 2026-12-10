import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { useCollectionsStore } from '@/stores/collections'
import RecipeCollectionsButton from './RecipeCollectionsButton.vue'

let wrapper
let store

async function montar(recipeId = 1) {
  const pinia = createPinia()
  setActivePinia(pinia)
  store = useCollectionsStore()
  wrapper = mount(RecipeCollectionsButton, { props: { recipeId }, global: { plugins: [pinia] } })
  await vi.waitFor(() => expect(store.loaded).toBe(true))
  await flushPromises()
}

const byId = (id) => wrapper.find(`[data-testid="${id}"]`)
const chips = () => wrapper.findAll('[data-testid="recipe-collection-chip"]').map((c) => c.attributes('data-name'))
const opcao = (nome) =>
  wrapper.find(`[data-testid="recipe-collection-option"][data-name="${nome}"] [data-testid="recipe-collection-checkbox"]`)

beforeEach(async () => {
  await db.collections.clear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('US-14: botão "Coleções" no detalhe da receita', () => {
  it('mostra as coleções em que a receita já está', async () => {
    await db.collections.add({ name: 'Vegetariano', recipeIds: [1] })
    await db.collections.add({ name: 'Jantares', recipeIds: [2] })
    await montar(1)

    expect(chips()).toEqual(['Vegetariano'])
    expect(byId('recipe-collections-panel').exists()).toBe(false)
  })

  it('abre a lista de coleções com a receita marcada nas suas', async () => {
    await db.collections.add({ name: 'Vegetariano', recipeIds: [1] })
    await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar(1)
    await byId('recipe-collections-button').trigger('click')

    expect(opcao('Vegetariano').element.checked).toBe(true)
    expect(opcao('Jantares').element.checked).toBe(false)
  })

  it('marcar e desmarcar junta e tira a receita da coleção', async () => {
    const id = await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar(1)
    await byId('recipe-collections-button').trigger('click')

    await opcao('Jantares').setValue(true)
    await vi.waitFor(async () => expect((await db.collections.get(id)).recipeIds).toEqual([1]))
    expect(chips()).toEqual(['Jantares'])

    await opcao('Jantares').setValue(false)
    await vi.waitFor(async () => expect((await db.collections.get(id)).recipeIds).toEqual([]))
    expect(chips()).toEqual([])
  })

  it('criar uma coleção aqui já a deixa com esta receita', async () => {
    await montar(3)
    await byId('recipe-collections-button').trigger('click')
    expect(byId('recipe-collections-none').exists()).toBe(true)

    await byId('recipe-collection-new-input').setValue('Sobremesas')
    await byId('recipe-collection-create').trigger('submit')
    await vi.waitFor(() => expect(chips()).toEqual(['Sobremesas']))

    expect((await db.collections.toArray()).map((c) => [c.name, c.recipeIds])).toEqual([['Sobremesas', [3]]])
    expect(byId('recipe-collection-new-input').element.value).toBe('')
  })

  it('mostra o erro se o nome já existir', async () => {
    await db.collections.add({ name: 'Sobremesas', recipeIds: [] })
    await montar(3)
    await byId('recipe-collections-button').trigger('click')

    await byId('recipe-collection-new-input').setValue('sobremesas')
    await byId('recipe-collection-create').trigger('submit')
    await flushPromises()

    expect(byId('recipe-collection-error').text()).toBe('Já existe uma coleção com esse nome.')
  })
})

describe('painel de coleções fica visível ao abrir', () => {
  it('traz o painel para o ecrã (no telemóvel podia ficar tapado pela barra de baixo)', async () => {
    await db.collections.add({ name: 'Jantares', recipeIds: [] })
    const scroll = vi.fn()
    const original = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = scroll
    try {
      await montar(1)
      await byId('recipe-collections-button').trigger('click')
      await flushPromises()
      expect(byId('recipe-collections-panel').exists()).toBe(true)
      expect(scroll).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' })
      expect(scroll.mock.contexts[0]).toBe(byId('recipe-collections-panel').element)

      await byId('recipe-collections-button').trigger('click')
      expect(byId('recipe-collections-panel').exists()).toBe(false)
      expect(scroll).toHaveBeenCalledTimes(1)
    } finally {
      Element.prototype.scrollIntoView = original
    }
  })
})
