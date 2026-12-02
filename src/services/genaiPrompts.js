// TS-04 / SCRUM-93 / US-18 (SCRUM-151): funções base para construir prompts formatados,
// esquema estruturado (`responseSchema`) e validar a resposta da IA.
// São funções puras (sem rede), por isso são fáceis de testar.
import { normalizeRecipe, validateStructuredRecipe } from './recipeModel'

// Formato de receita que pedimos à IA. O Modo Cozinha usa `steps[].timerSeconds`
// para disparar os temporizadores e a Conclusão da refeição usa `ingredients`
// para descontar o stock da despensa.
export const RECIPE_JSON_SHAPE = `{
  "title": "string",
  "description": "string (uma frase)",
  "prepTimeMinutes": number,
  "cookTimeMinutes": number,
  "servings": number,
  "ingredients": [
    { "name": "string", "quantity": number, "unit": "g | kg | ml | L | un" }
  ],
  "steps": [
    { "text": "string", "timerSeconds": number ou null }
  ]
}`

// US-18 (SCRUM-151): esquema enviado ao Gemini (`generationConfig.responseSchema`)
// para impor a estrutura com tempos, doses, ingredientes quantificados e passos.
export const RECIPE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  required: ['title', 'description', 'prepTimeMinutes', 'cookTimeMinutes', 'servings', 'ingredients', 'steps'],
  properties: {
    title: { type: 'STRING' },
    description: { type: 'STRING' },
    prepTimeMinutes: { type: 'INTEGER' },
    cookTimeMinutes: { type: 'INTEGER' },
    servings: { type: 'INTEGER' },
    ingredients: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['name', 'quantity', 'unit'],
        properties: {
          name: { type: 'STRING' },
          quantity: { type: 'NUMBER' },
          unit: { type: 'STRING' },
        },
      },
    },
    steps: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        required: ['text', 'timerSeconds'],
        properties: {
          text: { type: 'STRING' },
          timerSeconds: { type: 'INTEGER', nullable: true },
        },
      },
    },
  },
}

// Texto vindo do utilizador vai para dentro do prompt: tiramos quebras de linha
// e limitamos o tamanho para um nome de ingrediente não conseguir "dar ordens" à IA.
const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, 80)
const cleanList = (values) => (Array.isArray(values) ? values.map(clean).filter(Boolean) : [])
const listOrNone = (values) => (values.length > 0 ? values.join(', ') : 'nenhum')

/** Instruções fixas: papel da IA, idioma e formato da resposta. */
export function buildSystemPrompt() {
  return [
    'És o Sous-Chef do SmartPantry, um assistente de cozinha que aproveita sobras.',
    'Respondes sempre em português de Portugal.',
    'Respondes APENAS com um objeto JSON válido, sem texto antes ou depois e sem blocos de código markdown.',
    'Cumpres sempre, sem exceções, as restrições alimentares, as alergias e os ingredientes excluídos que te forem indicados.',
  ].join('\n')
}

/**
 * Prompt para gerar uma receita original com as sobras escolhidas.
 * ingredients = [{ name, quantity, unit }]
 * profile     = { servings, diets, allergies, excludedIngredients }  (perfil ativo)
 */
export function buildRecipePrompt({ ingredients = [], profile = {} } = {}) {
  const lines = ingredients
    .map((i) => {
      const name = clean(i?.name)
      if (!name) return null
      const amount = [i?.quantity, clean(i?.unit)].filter((v) => v !== undefined && v !== null && v !== '')
      return amount.length > 0 ? `- ${name}: ${amount.join(' ')}` : `- ${name}`
    })
    .filter(Boolean)

  const servings = Number(profile.servings) >= 1 ? Math.floor(Number(profile.servings)) : 2

  return [
    'Cria uma receita original que use principalmente estes ingredientes disponíveis:',
    ...lines,
    '',
    `Número de doses: ${servings}`,
    `Estilos alimentares: ${listOrNone(cleanList(profile.diets))}`,
    `Alergias (NUNCA usar): ${listOrNone(cleanList(profile.allergies))}`,
    `Ingredientes excluídos (NUNCA usar): ${listOrNone(cleanList(profile.excludedIngredients))}`,
    '',
    'Regras:',
    '- Podes assumir básicos de cozinha (água, sal, pimenta, azeite) sem os listar.',
    '- Evita ingredientes que não estejam na lista, exceto se forem essenciais.',
    '- Usa apenas as unidades g, kg, ml, L ou un.',
    '- Escreve os passos por ordem, curtos e claros.',
    '- Em passos com tempo de espera ou cozedura, indica "timerSeconds" em segundos; nos outros usa null.',
    '',
    'Responde com JSON neste formato exato:',
    RECIPE_JSON_SHAPE,
  ].join('\n')
}

// Alguns modelos devolvem o JSON dentro de ```json ... ``` mesmo quando lhes pedimos que não.
function stripCodeFences(text) {
  const trimmed = String(text ?? '').trim()
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed)
  return match ? match[1] : trimmed
}

/**
 * Converte e valida estruturalmente a resposta da IA (tempos, doses, ingredientes e passos).
 * Devolve { ok: true, recipe } ou { ok: false, reason, errors }.
 */
export function parseRecipeResponse(text) {
  let data
  try {
    data = JSON.parse(stripCodeFences(text))
  } catch {
    return { ok: false, reason: 'A resposta não é JSON válido.', errors: ['A resposta não é JSON válido.'] }
  }

  const validation = validateStructuredRecipe(data)
  if (!validation.valid) {
    return {
      ok: false,
      reason: validation.errors[0] ?? 'A receita não cumpre o esquema estruturado.',
      errors: validation.errors,
    }
  }

  const normalized = normalizeRecipe(data, { source: 'genai' })
  if (!normalized) {
    return { ok: false, reason: 'Não foi possível normalizar a receita.', errors: ['Não foi possível normalizar a receita.'] }
  }

  // Mantém a estrutura canónica sem alterar os campos esperados pelos consumidores
  const { source: _source, ...recipe } = normalized
  return { ok: true, recipe }
}
