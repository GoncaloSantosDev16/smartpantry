// Fluxo US-18 (SCRUM-151, SCRUM-152, SCRUM-153) com router real:
// Sous-Chef -> validação estruturada -> ecrã de receita -> Guardar / Cozinhar.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { db } from '@/db'
import App from '@/App.vue'
import router from './index'

const byId = (wrapper, id) => wrapper.find(`[data-testid="${id}"]`)
const allById = (wrapper, id) => wrapper.findAll(`[data-testid="${id}"]`)
const until = (assertion) => vi.waitFor(assertion, { timeout: 3000, interval: 20 })

const STRUCTURED_RECIPE = {
  title: 'Arroz cremoso com ovos',
  description: 'Simples e rápido.',
  prepTimeMinutes: 10,
  cookTimeMinutes: 15,
  servings: 2,
  ingredients: [
    { name: 'Arroz', quantity: 200, unit: 'g' },
    { name: 'Ovos', quantity: 2, unit: 'un' },
  ],
  steps: [
    { text: 'Coze o arroz.', timerSeconds: 900 },
    { text: 'Envolve os ovos.', timerSeconds: null },
  ],
}

async function openApp(path) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const wrapper = mount(App, { global: { plugins: [pinia, router] } })
  await router.push('/').catch(() => {})
  await router.push(path).catch(() => {})
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()))
  await db.profiles.add({ name: 'Gonçalo', servings: 2, diets: [], allergies: [], excludedIngredients: [], isDefault: true })
  await db.pantryItems.add({ name: 'Arroz', category: 'Outro', quantity: 1, unit: 'kg' })
  await db.pantryItems.add({ name: 'Ovos', category: 'Outro', quantity: 6, unit: 'un' })
})

afterEach(() => {
  delete globalThis.__SMARTPANTRY_GENAI_MOCK__
})

describe('fluxo US-18: receita estruturada e validada', () => {
  it('rejeita resposta da IA com tempos/passos inválidos antes de abrir a receita', async () => {
    globalThis.__SMARTPANTRY_GENAI_MOCK__ = {
      data: { title: 'Inválida', prepTimeMinutes: -1, cookTimeMinutes: 0, servings: 0, ingredients: [], steps: [] },
    }
    const wrapper = await openApp('/sous-chef')
    await until(() => expect(wrapper.findAll('[data-testid="leftover-item"]')).toHaveLength(2))

    await wrapper.findAll('[data-testid="leftover-checkbox"]')[0].setValue(true)
    await byId(wrapper, 'sous-chef-generate').trigger('click')

    await until(() => expect(byId(wrapper, 'genai-error').exists()).toBe(true))
    expect(router.currentRoute.value.name).toBe('sous-chef')
    wrapper.unmount()
  })

  it('apresenta tempos, doses, passos numerados e permite guardar ou concluir a receita gerada', async () => {
    globalThis.__SMARTPANTRY_GENAI_MOCK__ = { data: STRUCTURED_RECIPE }
    const wrapper = await openApp('/sous-chef')
    await until(() => expect(wrapper.findAll('[data-testid="leftover-item"]')).toHaveLength(2))

    await wrapper.findAll('[data-testid="leftover-checkbox"]')[0].setValue(true)
    await byId(wrapper, 'sous-chef-generate').trigger('click')

    await until(() => expect(router.currentRoute.value.name).toBe('recipe-preview'))
    expect(byId(wrapper, 'recipe-source-genai').exists()).toBe(true)
    expect(byId(wrapper, 'recipe-prep-time').text()).toContain('10 min')
    expect(byId(wrapper, 'recipe-cook-time').text()).toContain('15 min')
    expect(byId(wrapper, 'recipe-total-time').text()).toContain('25 min')
    expect(byId(wrapper, 'recipe-servings').text()).toContain('2 doses')
    expect(allById(wrapper, 'recipe-step-number')[0].text()).toBe('Passo 1')
    expect(allById(wrapper, 'recipe-step-timer')[0].text()).toContain('15 min')

    await byId(wrapper, 'save-recipe').trigger('click')
    await until(() => expect(byId(wrapper, 'saved-badge').exists()).toBe(true))
    expect(await db.recipes.count()).toBe(1)

    await byId(wrapper, 'finish-recipe').trigger('click')
    await until(() => expect(router.currentRoute.value.name).toBe('meal-summary'))
    wrapper.unmount()
  })
})
