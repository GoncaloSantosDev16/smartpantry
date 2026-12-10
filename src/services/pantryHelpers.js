export const UNITS = ['g', 'kg', 'ml', 'L', 'un']

export function parseQuantity(text) {
  const m = String(text ?? '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(kg|g|ml|cl|l|un)?\b/i)
  if (!m) return {}
  let quantity = Number(m[1].replace(',', '.'))
  let unit = (m[2] ?? 'un').toLowerCase()
  if (unit === 'cl') {
    quantity *= 10
    unit = 'ml'
  }
  if (unit === 'l') unit = 'L'
  return { quantity, unit }
}

const CATEGORY_KEYWORDS = [
  ['Dairy', ['dairies', 'milk', 'cheese', 'yogurt', 'yoghurt', 'butter', 'cream']],
  ['Beverages', ['beverages', 'drinks', 'water', 'juice', 'soda']],
  ['Meat & Fish', ['meat', 'fish', 'seafood', 'sausage', 'ham', 'poultry']],
  ['Fruits & Vegetables', ['fruit', 'vegetable', 'salad']],
  ['Grains & Pasta', ['cereal', 'pasta', 'rice', 'bread', 'flour', 'biscuit']],
  ['Frozen', ['frozen']],
  ['Canned & Jarred', ['canned', 'preserved', 'jar']],
  ['Spices & Condiments', ['spice', 'sauce', 'condiment', 'oil', 'vinegar', 'salt']],
]

export function guessCategory(productCategory, available = []) {
  const text = String(productCategory ?? '').toLowerCase()
  for (const [category, words] of CATEGORY_KEYWORDS) {
    if (words.some((w) => text.includes(w)) && (available.length === 0 || available.includes(category))) {
      return category
    }
  }
  return available.includes('Other') || available.length === 0 ? 'Other' : available[0]
}

export function validateItem(item) {
  const errors = {}
  const trimmedName = String(item.name ?? '').trim()
  if (!trimmedName) {
    errors.name = 'O nome é obrigatório.'
  } else if (!/^[\p{L}\s]+$/u.test(trimmedName)) {
    errors.name = 'O nome só pode conter letras.'
  }

  const trimmedCategory = String(item.category ?? '').trim()
  if (!trimmedCategory) {
    errors.category = 'Escolhe uma categoria.'
  } else if (!/^[\p{L}\s]+$/u.test(trimmedCategory)) {
    errors.category = 'A categoria só pode conter letras.'
  }

  const q = Number(item.quantity)
  if (!Number.isFinite(q) || q <= 0) errors.quantity = 'A quantidade deve ser maior que 0.'
  else if (item.unit === 'un' && !Number.isInteger(q)) errors.quantity = 'Em unidades, usa números inteiros.'
  if (!item.unit) errors.unit = 'Escolhe uma unidade.'

  const rawExpiry = String(item.expiresOn ?? '').trim()
  if (!rawExpiry) {
    errors.expiresOn = 'A data de validade é obrigatória.'
  } else {
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(rawExpiry)
      ? new Date(`${rawExpiry}T00:00:00`)
      : new Date(rawExpiry)
    if (Number.isNaN(parsed.getTime())) {
      errors.expiresOn = 'Data inválida.'
    } else {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      parsed.setHours(0, 0, 0, 0)
      if (parsed < today) {
        errors.expiresOn = 'A data de validade não pode ser anterior a hoje.'
      }
    }
  }

  return errors
}