import { describe, it, expect, vi } from 'vitest'
import { openPicker } from './openPicker'

describe('openPicker (calendário abre ao carregar em qualquer parte do campo)', () => {
  it('chama showPicker() no campo', () => {
    const campo = { showPicker: vi.fn() }
    expect(openPicker({ currentTarget: campo })).toBe(true)
    expect(campo.showPicker).toHaveBeenCalledTimes(1)
  })

  it('não faz nada em campos desativados ou só de leitura', () => {
    const desativado = { disabled: true, showPicker: vi.fn() }
    const leitura = { readOnly: true, showPicker: vi.fn() }
    expect(openPicker({ currentTarget: desativado })).toBe(false)
    expect(openPicker({ currentTarget: leitura })).toBe(false)
    expect(desativado.showPicker).not.toHaveBeenCalled()
    expect(leitura.showPicker).not.toHaveBeenCalled()
  })

  it('não rebenta em navegadores sem showPicker() ou quando o navegador recusa', () => {
    expect(openPicker({ currentTarget: {} })).toBe(false)
    const recusa = { showPicker: () => { throw new DOMException('NotAllowedError') } }
    expect(openPicker({ currentTarget: recusa })).toBe(false)
    expect(openPicker(undefined)).toBe(false)
  })
})
