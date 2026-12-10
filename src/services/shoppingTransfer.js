import { guessCategory } from './pantryHelpers'
import { normalizeName, toEnglishIngredient } from './ingredientTranslation'

export const DEFAULT_TRANSFER_CATEGORY = 'Outro'

const APP_CATEGORY = {
  Dairy: 'Laticínios',
  Beverages: 'Bebidas',
  'Meat & Fish': 'Carne',
  'Fruits & Vegetables': 'Vegetais',
  'Grains & Pasta': 'Cereais',
}

export function suggestCategory(name, available = []) {
  const english = toEnglishIngredient(name)
  const guessed = APP_CATEGORY[guessCategory(`${normalizeName(name)} ${english}`)]
  if (guessed && (available.length === 0 || available.includes(guessed))) return guessed
  return DEFAULT_TRANSFER_CATEGORY
}

export function parseTransferQuantity(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const text = String(value ?? '').trim().replace(',', '.')
  if (!text) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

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

export function validateTransferLine(line) {
  const errors = {}
  if (!line?.included) return errors
  const trimmedName = String(line.name ?? '').trim()
  if (!trimmedName) {
    errors.name = 'O nome é obrigatório.'
  } else if (!/^[\p{L}\s]+$/u.test(trimmedName)) {
    errors.name = 'O nome só pode conter letras.'
  }

  const q = parseTransferQuantity(line.quantity)
  if (q === null || q <= 0) errors.quantity = 'A quantidade deve ser maior que 0.'
  else if (line.unit === 'un' && !Number.isInteger(q)) errors.quantity = 'Em unidades, usa números inteiros.'
  if (!String(line.category ?? '').trim()) errors.category = 'Escolhe uma categoria.'

  const rawExpiry = String(line.expirationDate ?? '').trim()
  if (!rawExpiry) {
    errors.expirationDate = 'A data de validade é obrigatória.'
  } else {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry)
      ? new Date(`${rawExpiry}T00:00:00`)
      : new Date(rawExpiry)
    if (Number.isNaN(parsed.getTime())) {
      errors.expirationDate = 'Data inválida.'
    } else {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      parsed.setHours(0, 0, 0, 0)
      if (parsed < today) {
        errors.expirationDate = 'A data de validade não pode ser anterior a hoje.'
      }
    }
  }

  return errors
}

export const hasTransferErrors = (lines = []) => lines.some((l) => Object.keys(validateTransferLine(l)).length > 0)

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