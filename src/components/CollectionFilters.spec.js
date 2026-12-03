import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { useCollectionsStore } from '@/stores/collections'
import CollectionFilters from './CollectionFilters.vue'

let wrapper
let store

async function montar(modelValue = null) {
  const pinia = createPinia()
  setActivePinia(pinia)
  store = useCollectionsStore()
  wrapper = mount(CollectionFilters, {
    props: {
      modelValue,
      'onUpdate:modelValue': (valor) => wrapper.setProps({ modelValue: valor }),
    },
    global: { plugins: [pinia] },
  })
  await vi.waitFor(() => expect(store.loaded).toBe(true))
  await flushPromises()
}

const byId = (id) => wrapper.find(`[data-testid="${id}"]`)
const filtros = () => wrapper.findAll('[data-testid="collection-filter"]').map((c) => c.attributes('data-name'))
const filtro = (nome) => wrapper.find(`[data-testid="collection-filter"][data-name="${nome}"]`)
const selecionado = () => wrapper.props('modelValue')

beforeEach(async () => {
  await db.collections.clear()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

describe('US-14: barra de coleções', () => {
  it('mostra "Todas" e as coleções guardadas com o número de receitas', async () => {
    await db.collections.add({ name: 'Vegetariano', recipeIds: [1, 2] })
    await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar()

    expect(filtros()).toEqual(['Jantares', 'Vegetariano'])
    expect(filtro('Vegetariano').text()).toContain('2')
    expect(byId('collection-filter-all').attributes('aria-pressed')).toBe('true')
  })

  it('escolher uma coleção atualiza o v-model e "Todas" volta a null', async () => {
    const id = await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar()

    await filtro('Jantares').trigger('click')
    expect(selecionado()).toBe(id)
    expect(filtro('Jantares').attributes('aria-pressed')).toBe('true')

    await byId('collection-filter-all').trigger('click')
    expect(selecionado()).toBe(null)
  })

  it('cria uma coleção nova e seleciona-a', async () => {
    await montar()
    await byId('collection-new').trigger('click')
    await byId('collection-name-input').setValue('Jantares rápidos')
    await byId('collection-form').trigger('submit')
    await vi.waitFor(() => expect(filtros()).toEqual(['Jantares rápidos']))

    expect(selecionado()).toBe(store.collections[0].id)
    expect(byId('collection-form').exists()).toBe(false)
  })

  it('mostra o erro de um nome repetido ou vazio', async () => {
    await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar()
    await byId('collection-new').trigger('click')

    await byId('collection-name-input').setValue('JANTARES')
    await byId('collection-form').trigger('submit')
    await flushPromises()
    expect(byId('collection-error').text()).toBe('Já existe uma coleção com esse nome.')

    await byId('collection-name-input').setValue('  ')
    await byId('collection-form').trigger('submit')
    await flushPromises()
    expect(byId('collection-error').text()).toBe('Escreve um nome para a coleção.')
  })

  it('só mostra "Mudar nome" e "Apagar" com uma coleção selecionada', async () => {
    const id = await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar()
    expect(byId('collection-rename').exists()).toBe(false)

    await wrapper.setProps({ modelValue: id })
    expect(byId('collection-rename').exists()).toBe(true)
    expect(byId('collection-delete').exists()).toBe(true)
  })

  it('muda o nome da coleção selecionada', async () => {
    const id = await db.collections.add({ name: 'Jantares', recipeIds: [] })
    await montar(id)

    await byId('collection-rename').trigger('click')
    expect(byId('collection-name-input').element.value).toBe('Jantares')
    await byId('collection-name-input').setValue('Jantares da semana')
    await byId('collection-form').trigger('submit')
    await vi.waitFor(() => expect(filtros()).toEqual(['Jantares da semana']))

    expect(selecionado()).toBe(id)
    expect((await db.collections.get(id)).name).toBe('Jantares da semana')
  })

  it('apagar pede confirmação, apaga a coleção e volta a "Todas"', async () => {
    const id = await db.collections.add({ name: 'Jantares', recipeIds: [4] })
    await montar(id)

    await byId('collection-delete').trigger('click')
    expect(byId('collection-delete-box').text()).toContain('As receitas continuam guardadas')

    await byId('collection-delete-cancel').trigger('click')
    expect(byId('collection-delete-box').exists()).toBe(false)
    expect(await db.collections.get(id)).toBeDefined()

    await byId('collection-delete').trigger('click')
    await byId('collection-delete-confirm').trigger('click')
    await vi.waitFor(() => expect(filtros()).toEqual([]))

    expect(selecionado()).toBe(null)
    expect(await db.collections.get(id)).toBeUndefined()
  })
})
