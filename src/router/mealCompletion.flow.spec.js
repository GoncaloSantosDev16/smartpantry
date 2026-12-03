// Fluxo US-23 (SCRUM-164 e SCRUM-165) com router real:
// Conclusão da refeição -> guardar receita opcionalmente -> descontar despensa -> incrementar contador.
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import { usePantryStore } from '@/stores/pantry'
import { useRecipesStore } from '@/stores/recipes'
import App from '@/App.vue'
import router from './index'

const byId = (wrapper, id) => wrapper.find(`[data-testid="${id}"]`)
const until = (assertion) => vi.waitFor(assertion, { timeout: 3000, interval: 20 })

const GENERATED_RECIPE = {
  source: 'genai',
  title: 'Arroz salteado com ovos',
  description: 'Aproveitamento rápido.',
  prepTimeMinutes: 5,
  cookTimeMinutes: 10,
  servings: 2,
  ingredients: [
    { name: 'Arroz', quantity: 200, unit: 'g' },
    { name: 'Ovos', quantity: 2, unit: 'un' },
  ],
  steps: [{ text: 'Saltear tudo na frigideira.', timerSeconds: 300 }],
}

async function openApp(path, setupFn) {
  const pinia = createPinia()
  setActivePinia(pinia)
  if (setupFn) await setupFn(pinia)

  const wrapper = mount(App, { global: { plugins: [pinia, router] } })
  await router.push('/').catch(() => {})
  await router.push(path).catch(() => {})
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await db.profiles.add({ name: 'Gonçalo', servings: 2, diets: [], allergies: [], excludedIngredients: [], isDefault: true })
  await db.pantryItems.add({ name: 'Arroz', category: 'Outro', quantity: 1000, unit: 'g' })
  await db.pantryItems.add({ name: 'Ovos', category: 'Outro', quantity: 6, unit: 'un' })
})

describe('fluxo US-23: guardar receita e incrementar contador ao concluir', () => {
  it('guarda receita não guardada por omissão, incrementa contador para 1 e permite abrir o detalhe', async () => {
    const wrapper = await openApp('/receitas/preview/resumo', () => {
      const recipes = useRecipesStore()
      recipes.openPreview(GENERATED_RECIPE, { source: 'genai' })
    })

    await until(() => expect(byId(wrapper, 'save-on-finish').exists()).toBe(true))
    expect(byId(wrapper, 'save-on-finish').element.checked).toBe(true)

    await byId(wrapper, 'meal-summary-confirm').trigger('click')
    await until(() => expect(byId(wrapper, 'meal-summary-done').exists()).toBe(true))

    expect(byId(wrapper, 'meal-summary-saved').exists()).toBe(true)
    expect(byId(wrapper, 'meal-summary-times').text()).toContain('Cozinhaste esta receita 1 vez.')
    expect(await db.recipes.count()).toBe(1)

    const [saved] = await db.recipes.toArray()
    expect(saved.timesCooked).toBe(1)

    await byId(wrapper, 'meal-summary-open-recipe').trigger('click')
    await until(() => expect(router.currentRoute.value.name).toBe('recipe-detail'))
    expect(byId(wrapper, 'recipe-times-cooked').attributes('data-count')).toBe('1')
    wrapper.unmount()
  })

  it('não guarda nem incrementa contador quando o utilizador desmarca a opção de guardar', async () => {
    const wrapper = await openApp('/receitas/preview/resumo', () => {
      const recipes = useRecipesStore()
      recipes.openPreview(GENERATED_RECIPE, { source: 'genai' })
    })

    await until(() => expect(byId(wrapper, 'save-on-finish').exists()).toBe(true))
    await byId(wrapper, 'save-on-finish').setValue(false)
    await byId(wrapper, 'meal-summary-confirm').trigger('click')

    await until(() => expect(byId(wrapper, 'meal-summary-done').exists()).toBe(true))
    expect(byId(wrapper, 'meal-summary-saved').exists()).toBe(false)
    expect(byId(wrapper, 'meal-summary-times').exists()).toBe(false)
    expect(byId(wrapper, 'meal-summary-open-recipe').exists()).toBe(false)
    expect(await db.recipes.count()).toBe(0)

    const arroz = await db.pantryItems.where('name').equals('Arroz').first()
    expect(arroz.quantity).toBe(800)
    wrapper.unmount()
  })

  it('incrementa o contador de uma receita já guardada sem mostrar a checkbox de guardar', async () => {
    const id = await db.recipes.add({
      ...GENERATED_RECIPE,
      savedAt: new Date().toISOString(),
      timesCooked: 1,
    })

    const wrapper = await openApp(`/receitas/${id}/resumo`)
    await until(() => expect(byId(wrapper, 'meal-summary-confirm').exists()).toBe(true))
    expect(byId(wrapper, 'save-on-finish-option').exists()).toBe(false)

    await byId(wrapper, 'meal-summary-confirm').trigger('click')
    await until(() => expect(byId(wrapper, 'meal-summary-done').exists()).toBe(true))

    expect(byId(wrapper, 'meal-summary-saved').exists()).toBe(false)
    expect(byId(wrapper, 'meal-summary-times').text()).toContain('Cozinhaste esta receita 2 vezes.')

    const updated = await db.recipes.get(id)
    expect(updated.timesCooked).toBe(2)
    wrapper.unmount()
  })

  it('não duplica a receita se o desconto da despensa falhar na primeira tentativa e o utilizador tentar novamente', async () => {
    let consumeSpy
    const wrapper = await openApp('/receitas/preview/resumo', () => {
      const recipes = useRecipesStore()
      const pantry = usePantryStore()
      recipes.openPreview(GENERATED_RECIPE, { source: 'genai' })
      consumeSpy = vi.spyOn(pantry, 'consumeItems').mockRejectedValueOnce(new Error('Falha temporária'))
    })

    await until(() => expect(byId(wrapper, 'meal-summary-confirm').exists()).toBe(true))

    // 1.ª tentativa: guarda a receita, mas falha ao descontar a despensa
    await byId(wrapper, 'meal-summary-confirm').trigger('click')
    await until(() => expect(byId(wrapper, 'meal-summary-error').exists()).toBe(true))
    expect(await db.recipes.count()).toBe(1)

    // 2.ª tentativa: conclui sem duplicar a receita nem incrementar duas vezes
    consumeSpy.mockRestore()
    await byId(wrapper, 'meal-summary-confirm').trigger('click')
    await until(() => expect(byId(wrapper, 'meal-summary-done').exists()).toBe(true))

    expect(await db.recipes.count()).toBe(1)
    const [saved] = await db.recipes.toArray()
    expect(saved.timesCooked).toBe(1)
    wrapper.unmount()
  })
})
