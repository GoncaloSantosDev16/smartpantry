import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { useRecipesStore } from '@/stores/recipes'
import { countCooked, saveRecipeOnFinish } from './mealCompletion'

const SAMPLE_RECIPE = {
  source: 'genai',
  title: 'Omelete de queijo e tomate',
  description: 'Rápida e nutritiva.',
  prepTimeMinutes: 5,
  cookTimeMinutes: 10,
  servings: 2,
  ingredients: [
    { name: 'Ovos', quantity: 4, unit: 'un' },
    { name: 'Tomate', quantity: 1, unit: 'un' },
  ],
  steps: [{ text: 'Bater os ovos e cozinhar.', timerSeconds: 300 }],
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  setActivePinia(createPinia())
})

describe('saveRecipeOnFinish (US-23 / SCRUM-164)', () => {
  it('guarda uma receita nova quando save=true, limpa o preview e devolve savedNow=true', async () => {
    const store = useRecipesStore()
    store.openPreview(SAMPLE_RECIPE, { source: 'genai' })

    const result = await saveRecipeOnFinish(store, store.preview, { save: true })

    expect(result.savedNow).toBe(true)
    expect(result.recipe.id).toBeTypeOf('number')
    expect(store.preview).toBeNull()
    expect(await db.recipes.count()).toBe(1)
  })

  it('não guarda a receita quando save=false', async () => {
    const store = useRecipesStore()
    store.openPreview(SAMPLE_RECIPE, { source: 'genai' })

    const result = await saveRecipeOnFinish(store, store.preview, { save: false })

    expect(result.savedNow).toBe(false)
    expect(result.recipe.id).toBeUndefined()
    expect(await db.recipes.count()).toBe(0)
  })

  it('não duplica uma receita que já está guardada (já tem id)', async () => {
    const store = useRecipesStore()
    const saved = await store.saveRecipe(SAMPLE_RECIPE, { source: 'genai' })

    const result = await saveRecipeOnFinish(store, saved, { save: true })

    expect(result.savedNow).toBe(false)
    expect(result.recipe.id).toBe(saved.id)
    expect(await db.recipes.count()).toBe(1)
  })

  it('não duplica uma receita do Spoonacular com o mesmo externalId', async () => {
    const store = useRecipesStore()
    const spoonacular = { ...SAMPLE_RECIPE, source: 'spoonacular', externalId: 98765 }
    await store.saveRecipe(spoonacular, { source: 'spoonacular' })

    const result = await saveRecipeOnFinish(store, spoonacular, { save: true })

    expect(result.recipe.externalId).toBe(98765)
    expect(await db.recipes.count()).toBe(1)
  })
})

describe('countCooked (US-23 / SCRUM-165)', () => {
  it('devolve null quando a receita não tem id (não guardada)', async () => {
    const store = useRecipesStore()
    const count = await countCooked(store, SAMPLE_RECIPE)

    expect(count).toBeNull()
  })

  it('incrementa o contador timesCooked sucessivamente para receitas guardadas', async () => {
    const store = useRecipesStore()
    const saved = await store.saveRecipe(SAMPLE_RECIPE, { source: 'genai' })
    expect(saved.timesCooked).toBe(0)

    const first = await countCooked(store, saved)
    expect(first).toBe(1)

    const second = await countCooked(store, saved)
    expect(second).toBe(2)

    const inDb = await db.recipes.get(saved.id)
    expect(inDb.timesCooked).toBe(2)
  })
})
