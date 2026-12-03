// US-25 — Transferir os itens comprados da lista de compras para a despensa, em lote.
// Funções puras: o painel (ShoppingTransferPanel) e o store da lista usam-nas.
import { guessCategory } from './pantryHelpers'
import { normalizeName, toEnglishIngredient } from './ingredientTranslation'

export const DEFAULT_TRANSFER_CATEGORY = 'Outro'

// guessCategory devolve categorias do Open Food Facts (em inglês): mapeia para as da app.
const APP_CATEGORY = {
  Dairy: 'Laticínios',
  Beverages: 'Bebidas',
  'Meat & Fish': 'Carne',
  'Fruits & Vegetables': 'Vegetais',
  'Grains & Pasta': 'Cereais',
}

/** Categoria sugerida para um produto pelo nome ("Leite" -> "Laticínios"). */
export function suggestCategory(name, available = []) {
  const english = toEnglishIngredient(name)
  const guessed = APP_CATEGORY[guessCategory(`${normalizeName(name)} ${english}`)]
  if (guessed && (available.length === 0 || available.includes(guessed))) return guessed
  return DEFAULT_TRANSFER_CATEGORY
}

/** "2" -> 2 ; "1,5" -> 1.5 ; "" -> null */
export function parseTransferQuantity(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const text = String(value ?? '').trim().replace(',', '.')
  if (!text) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/**
 * SCRUM-168 — Linhas do ecrã de transferência, uma por item comprado.
 * Proposta: a quantidade e a unidade da lista, categoria sugerida pelo nome, sem validade.
 */
export function buildTransferLines(shoppingItems = [], { categories = [] } = {}) {
  return shoppingItems
    .filter((item) => item?.checked && String(item.name ?? '').trim())
    .map((item) => ({
      id: item.id,
      name: item.name.trim(),
      quantity: String(item.quantity ?? 1),
      unit: item.unit || 'un',
      category: suggestCategory(item.name, categories),
      expirationDate: '',
      included: true,
    }))
}

/** Erros de uma linha ({ quantity?, category?, expirationDate? }); vazio = válida (ou excluída). */
export function validateTransferLine(line) {
  const errors = {}
  if (!line?.included) return errors
  const q = parseTransferQuantity(line.quantity)
  if (q === null || q <= 0) errors.quantity = 'A quantidade deve ser maior que 0.'
  else if (line.unit === 'un' && !Number.isInteger(q)) errors.quantity = 'Em unidades, usa números inteiros.'
  if (!String(line.category ?? '').trim()) errors.category = 'Escolhe uma categoria.'
  if (line.expirationDate && Number.isNaN(Date.parse(line.expirationDate))) errors.expirationDate = 'Data inválida.'
  return errors
}

export const hasTransferErrors = (lines = []) => lines.some((l) => Object.keys(validateTransferLine(l)).length > 0)

/**
 * SCRUM-169 — O que gravar: itens novos para a despensa e ids a tirar da lista de compras.
 * Só as linhas incluídas. Lança erro se alguma for inválida.
 */
export function planTransfer(lines = []) {
  if (hasTransferErrors(lines)) throw new Error('Há itens com dados inválidos.')
  const included = lines.filter((l) => l.included)
  return {
    pantryItems: included.map((l) => ({
      name: l.name,
      category: String(l.category).trim(),
      quantity: parseTransferQuantity(l.quantity),
      unit: l.unit,
      expirationDate: l.expirationDate || null,
    })),
    shoppingIds: included.map((l) => l.id),
  }
}
