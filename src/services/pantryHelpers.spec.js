import { describe, expect, it } from 'vitest'
import { guessCategory, parseQuantity, validateItem } from './pantryHelpers'

// Datas relativas a hoje (AAAA-MM-DD, hora local): os testes não envelhecem com o calendário.
const diasDepois = (n) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

describe('parseQuantity', () => {
  it('lê gramas e litros', () => {
    expect(parseQuantity('400 g')).toEqual({ quantity: 400, unit: 'g' })
    expect(parseQuantity('1 L')).toEqual({ quantity: 1, unit: 'L' })
    expect(parseQuantity('1,5 l')).toEqual({ quantity: 1.5, unit: 'L' })
  })
  it('converte cl para ml', () => {
    expect(parseQuantity('33 cl')).toEqual({ quantity: 330, unit: 'ml' })
  })
  it('texto sem número devolve vazio', () => {
    expect(parseQuantity('grande')).toEqual({})
    expect(parseQuantity(undefined)).toEqual({})
  })
})

describe('guessCategory', () => {
  const cats = ['Dairy', 'Beverages', 'Other']
  it('adivinha pela palavra', () => {
    expect(guessCategory('dairies', cats)).toBe('Dairy')
    expect(guessCategory('plant-based-beverages', cats)).toBe('Beverages')
  })
  it('usa Other quando não conhece', () => {
    expect(guessCategory('xyz', cats)).toBe('Other')
  })
  it('usa as categorias em português da app (US-07)', () => {
    const pt = ['Laticínios', 'Bebidas', 'Cereais', 'Snacks', 'Carne', 'Fruta', 'Vegetais', 'Outro']
    expect(guessCategory('dairies', pt)).toBe('Laticínios')
    expect(guessCategory('plant-based-beverages', pt)).toBe('Bebidas')
    expect(guessCategory('rices', pt)).toBe('Cereais')
    expect(guessCategory('fresh-vegetables', pt)).toBe('Vegetais')
    expect(guessCategory('frozen-foods', pt)).toBe('Outro')
    expect(guessCategory(undefined, pt)).toBe('Outro')
  })
})

describe('validateItem (cenários da US-03)', () => {
  const valid = { name: 'Milk', category: 'Dairy', quantity: 2, unit: 'L', expiresOn: diasDepois(7) }
  it('item completo é válido', () => {
    expect(validateItem(valid)).toEqual({})
  })
  it('nome obrigatório', () => {
    expect(validateItem({ ...valid, name: '  ' }).name).toBeDefined()
  })
  it('em unidades só aceita números inteiros', () => {
    expect(validateItem({ ...valid, unit: 'un', quantity: 1.5 }).quantity).toMatch(/inteiros/)
    expect(validateItem({ ...valid, unit: 'un', quantity: 2 })).toEqual({})
    expect(validateItem({ ...valid, unit: 'kg', quantity: 1.5 })).toEqual({})
  })
  it('quantidade inválida', () => {
    expect(validateItem({ ...valid, quantity: -1 }).quantity).toBeDefined()
    expect(validateItem({ ...valid, quantity: 0 }).quantity).toBeDefined()
  })
  // SCRUM-178: a validade passou a ser obrigatória e não pode ser anterior a hoje
  it('validade é obrigatória', () => {
    expect(validateItem({ ...valid, expiresOn: '' }).expiresOn).toMatch(/obrigatória/)
    expect(validateItem({ ...valid, expiresOn: undefined }).expiresOn).toMatch(/obrigatória/)
  })
  it('validade não pode ser anterior a hoje', () => {
    expect(validateItem({ ...valid, expiresOn: diasDepois(-1) }).expiresOn).toMatch(/anterior a hoje/)
    expect(validateItem({ ...valid, expiresOn: diasDepois(0) })).toEqual({})
  })
  it('validade inválida', () => {
    expect(validateItem({ ...valid, expiresOn: 'amanhã' }).expiresOn).toMatch(/inválida/)
  })
})