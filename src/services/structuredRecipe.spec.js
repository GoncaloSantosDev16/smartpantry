import { describe, expect, it } from 'vitest'
import { DEMO_RECIPE, validateStructuredRecipe } from './recipeModel'
import { buildRecipePrompt, parseRecipeResponse, RECIPE_RESPONSE_SCHEMA } from './genaiPrompts'

describe('validateStructuredRecipe (US-18 / SCRUM-151)', () => {
  it('valida uma receita estruturada completa', () => {
    expect(validateStructuredRecipe(DEMO_RECIPE)).toEqual({ valid: true, errors: [] })
  })

  it('rejeita título ausente ou curto demais', () => {
    const res = validateStructuredRecipe({ ...DEMO_RECIPE, title: ' ' })
    expect(res.valid).toBe(false)
    expect(res.errors.join(' ')).toContain('título')
  })

  it('rejeita tempos negativos ou tempo total igual a zero', () => {
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, prepTimeMinutes: -1 }).valid).toBe(false)
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, prepTimeMinutes: 0, cookTimeMinutes: 0 }).valid).toBe(false)
  })

  it('rejeita doses inválidas (< 1 ou não inteiras)', () => {
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, servings: 0 }).valid).toBe(false)
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, servings: 1.5 }).valid).toBe(false)
  })

  it('rejeita ingredientes vazios ou com quantidade <= 0', () => {
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, ingredients: [] }).valid).toBe(false)
    expect(
      validateStructuredRecipe({
        ...DEMO_RECIPE,
        ingredients: [{ name: 'Arroz', quantity: 0, unit: 'g' }],
      }).valid,
    ).toBe(false)
  })

  it('rejeita passos vazios ou sem texto', () => {
    expect(validateStructuredRecipe({ ...DEMO_RECIPE, steps: [] }).valid).toBe(false)
    expect(
      validateStructuredRecipe({
        ...DEMO_RECIPE,
        steps: [{ text: '   ', timerSeconds: 60 }],
      }).valid,
    ).toBe(false)
  })
})

describe('parseRecipeResponse e RECIPE_RESPONSE_SCHEMA (US-18 / SCRUM-151)', () => {
  it('aceita JSON válido com tempos, doses e temporizadores', () => {
    const result = parseRecipeResponse(JSON.stringify(DEMO_RECIPE))
    expect(result.ok).toBe(true)
    expect(result.recipe.prepTimeMinutes).toBe(10)
    expect(result.recipe.cookTimeMinutes).toBe(25)
    expect(result.recipe.steps[1].timerSeconds).toBe(300)
  })

  it('normaliza temporizadores não positivos para null sem falhar a validação', () => {
    const result = parseRecipeResponse(
      JSON.stringify({
        ...DEMO_RECIPE,
        steps: [
          { text: 'Mexe.', timerSeconds: -5 },
          { text: 'Espera.', timerSeconds: 120 },
        ],
      }),
    )
    expect(result.ok).toBe(true)
    expect(result.recipe.steps.map((s) => s.timerSeconds)).toEqual([null, 120])
  })

  it('rejeita JSON com esquema incompleto (sem tempos ou passos)', () => {
    const result = parseRecipeResponse(JSON.stringify({ title: 'Incompleta', servings: 2 }))
    expect(result.ok).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('expõe o RECIPE_RESPONSE_SCHEMA com os campos obrigatórios', () => {
    expect(RECIPE_RESPONSE_SCHEMA.required).toEqual(
      expect.arrayContaining(['title', 'prepTimeMinutes', 'cookTimeMinutes', 'servings', 'ingredients', 'steps']),
    )
    const prompt = buildRecipePrompt({ ingredients: [{ name: 'Ovos', quantity: 4, unit: 'un' }], profile: { servings: 2 } })
    expect(prompt).toContain('Ovos: 4 un')
  })
})
