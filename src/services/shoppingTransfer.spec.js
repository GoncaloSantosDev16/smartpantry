import { describe, expect, it } from 'vitest'
import {
  buildTransferLines,
  hasTransferErrors,
  parseTransferQuantity,
  planTransfer,
  suggestCategory,
  validateTransferLine,
} from './shoppingTransfer'

const CATEGORIES = ['Laticínios', 'Bebidas', 'Cereais', 'Snacks', 'Carne', 'Fruta', 'Vegetais', 'Outro']

const items = [
  { id: 1, name: 'Leite', quantity: 2, unit: 'L', checked: true },
  { id: 2, name: 'Ovos', quantity: 12, unit: 'un', checked: true },
  { id: 3, name: 'Pão', quantity: 1, unit: 'un', checked: false },
]

describe('suggestCategory', () => {
  it('sugere a categoria pelo nome, em português ou inglês', () => {
    expect(suggestCategory('Leite', CATEGORIES)).toBe('Laticínios')
    expect(suggestCategory('Queijo', CATEGORIES)).toBe('Laticínios')
    expect(suggestCategory('Arroz', CATEGORIES)).toBe('Cereais')
    expect(suggestCategory('Rice', CATEGORIES)).toBe('Cereais')
  })

  it('usa "Outro" quando não sabe', () => {
    expect(suggestCategory('Detergente', CATEGORIES)).toBe('Outro')
    expect(suggestCategory('Leite', ['Outro'])).toBe('Outro')
  })
})

describe('parseTransferQuantity', () => {
  it('aceita vírgula; vazio e texto são null', () => {
    expect(parseTransferQuantity('1,5')).toBe(1.5)
    expect(parseTransferQuantity(2)).toBe(2)
    expect(parseTransferQuantity('')).toBeNull()
    expect(parseTransferQuantity('abc')).toBeNull()
  })
})

describe('buildTransferLines (SCRUM-168)', () => {
  it('só os comprados, com quantidade e unidade da lista e categoria sugerida', () => {
    const lines = buildTransferLines(items, { categories: CATEGORIES })
    expect(lines).toEqual([
      { id: 1, name: 'Leite', quantity: '2', unit: 'L', category: 'Laticínios', expirationDate: '', included: true },
      { id: 2, name: 'Ovos', quantity: '12', unit: 'un', category: 'Outro', expirationDate: '', included: true },
    ])
  })

  it('sem comprados não há linhas', () => {
    expect(buildTransferLines([{ id: 3, name: 'Pão', checked: false }])).toEqual([])
  })
})

describe('validateTransferLine', () => {
  const ok = { id: 1, name: 'Leite', quantity: '2', unit: 'L', category: 'Laticínios', expirationDate: '', included: true }

  it('linha válida não tem erros', () => {
    expect(validateTransferLine(ok)).toEqual({})
    expect(validateTransferLine({ ...ok, expirationDate: '2026-12-10' })).toEqual({})
  })

  it('quantidade tem de ser > 0 e inteira em unidades', () => {
    expect(validateTransferLine({ ...ok, quantity: '0' }).quantity).toMatch(/maior que 0/)
    expect(validateTransferLine({ ...ok, quantity: '' }).quantity).toMatch(/maior que 0/)
    expect(validateTransferLine({ ...ok, unit: 'un', quantity: '1.5' }).quantity).toMatch(/inteiros/)
  })

  it('categoria obrigatória e data válida', () => {
    expect(validateTransferLine({ ...ok, category: ' ' }).category).toBeDefined()
    expect(validateTransferLine({ ...ok, expirationDate: 'amanhã' }).expirationDate).toBeDefined()
  })

  it('linhas excluídas não são validadas', () => {
    expect(validateTransferLine({ ...ok, quantity: '0', included: false })).toEqual({})
    expect(hasTransferErrors([{ ...ok, quantity: '0', included: false }])).toBe(false)
  })
})

describe('planTransfer (SCRUM-169)', () => {
  it('cria os itens da despensa e indica os ids a tirar da lista', () => {
    const lines = buildTransferLines(items, { categories: CATEGORIES })
    lines[0].expirationDate = '2026-12-10'
    lines[1].included = false
    expect(planTransfer(lines)).toEqual({
      pantryItems: [{ name: 'Leite', category: 'Laticínios', quantity: 2, unit: 'L', expirationDate: '2026-12-10' }],
      shoppingIds: [1],
    })
  })

  it('lança erro se houver linhas inválidas', () => {
    const lines = buildTransferLines(items, { categories: CATEGORIES })
    lines[1].quantity = '1.5'
    expect(() => planTransfer(lines)).toThrow()
  })
})
