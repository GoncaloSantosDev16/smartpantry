import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { useCollectionsStore, MAX_NAME_LENGTH } from './collections'

let store

beforeEach(async () => {
  await db.collections.clear()
  setActivePinia(createPinia())
  store = useCollectionsStore()
})

describe('US-14: criar coleções', () => {
  it('cria uma coleção vazia e guarda-a no IndexedDB', async () => {
    const criada = await store.create('  Jantares rápidos ')

    expect(criada).toMatchObject({ name: 'Jantares rápidos', recipeIds: [] })
    expect(store.collections.map((c) => c.name)).toEqual(['Jantares rápidos'])
    expect((await db.collections.get(criada.id)).name).toBe('Jantares rápidos')
  })

  it('pode criar a coleção já com uma receita', async () => {
    const criada = await store.create('Sobremesas', { recipeIds: [7, 7] })
    expect(criada.recipeIds).toEqual([7])
  })

  it('mantém as coleções por ordem alfabética', async () => {
    await store.create('Vegetariano')
    await store.create('almoços')
    await store.create('Jantares rápidos')
    expect(store.collections.map((c) => c.name)).toEqual(['almoços', 'Jantares rápidos', 'Vegetariano'])
  })

  it('não aceita nomes vazios, demasiado longos ou repetidos (sem ligar a maiúsculas)', async () => {
    await store.create('Jantares rápidos')

    await expect(store.create('   ')).rejects.toThrow('Escreve um nome para a coleção.')
    await expect(store.create('x'.repeat(MAX_NAME_LENGTH + 1))).rejects.toThrow('no máximo')
    await expect(store.create('JANTARES RÁPIDOS')).rejects.toThrow('Já existe uma coleção com esse nome.')
    expect(await db.collections.count()).toBe(1)
  })
})

describe('US-14: ler, mudar o nome e apagar', () => {
  it('lê as coleções que já estavam guardadas', async () => {
    await db.collections.add({ name: 'Vegetariano', recipeIds: [1] })
    await db.collections.add({ name: 'Antiga sem receitas' })

    await store.load()

    expect(store.collections.map((c) => [c.name, c.recipeIds])).toEqual([
      ['Antiga sem receitas', []],
      ['Vegetariano', [1]],
    ])
  })

  it('muda o nome de uma coleção', async () => {
    const { id } = await store.create('Jantares rápidos')
    await store.rename(id, 'Jantares da semana')

    expect(store.collections.map((c) => c.name)).toEqual(['Jantares da semana'])
    expect((await db.collections.get(id)).name).toBe('Jantares da semana')
  })

  it('pode mudar só as maiúsculas do próprio nome, mas não usar o nome de outra', async () => {
    const { id } = await store.create('jantares')
    await store.create('Almoços')

    await store.rename(id, 'Jantares')
    expect(store.collections.find((c) => c.id === id).name).toBe('Jantares')
    await expect(store.rename(id, 'almoços')).rejects.toThrow('Já existe uma coleção com esse nome.')
  })

  it('apaga a coleção (as receitas não são tocadas)', async () => {
    const receita = await db.recipes.add({ title: 'Omelete', ingredients: [] })
    const { id } = await store.create('Jantares', { recipeIds: [receita] })

    await store.remove(id)

    expect(store.collections).toEqual([])
    expect(await db.collections.get(id)).toBeUndefined()
    expect(await db.recipes.get(receita)).toBeDefined()
  })
})

describe('US-14: juntar e tirar receitas', () => {
  it('junta e tira uma receita de uma coleção', async () => {
    const { id } = await store.create('Jantares')

    await store.setRecipe(id, 5, true)
    expect((await db.collections.get(id)).recipeIds).toEqual([5])

    await store.setRecipe(id, 5, false)
    expect((await db.collections.get(id)).recipeIds).toEqual([])
  })

  it('juntar duas vezes não duplica', async () => {
    const { id } = await store.create('Jantares')
    await store.setRecipe(id, 5, true)
    await store.setRecipe(id, 5, true)
    expect(store.collections[0].recipeIds).toEqual([5])
  })

  it('uma receita pode estar em várias coleções', async () => {
    const jantares = await store.create('Jantares')
    const veg = await store.create('Vegetariano')
    await store.create('Sobremesas')

    await store.setRecipe(jantares.id, 5, true)
    await store.setRecipe(veg.id, 5, true)

    expect(store.collectionsOf(5).map((c) => c.name)).toEqual(['Jantares', 'Vegetariano'])
    expect(store.collectionsOf(6)).toEqual([])
  })

  it('dá erro se a coleção já não existir', async () => {
    await expect(store.setRecipe(999, 5, true)).rejects.toThrow('A coleção já não existe.')
  })
})
