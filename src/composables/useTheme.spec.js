import { describe, it, expect, beforeEach } from 'vitest'
import { resolveTheme, useTheme, THEME_STORAGE_KEY } from './useTheme'

describe('useTheme (tema claro / escuro)', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })

  it('resolve o tema efetivo a partir da escolha e do sistema', () => {
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('aplica o tema escolhido ao <html> e guarda-o', () => {
    const { setTheme, isDark } = useTheme()
    setTheme('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(isDark.value).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('alterna entre claro e escuro', () => {
    const { setTheme, toggleTheme, theme } = useTheme()
    setTheme('light')
    toggleTheme()
    expect(theme.value).toBe('dark')
    toggleTheme()
    expect(theme.value).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('ignora valores desconhecidos', () => {
    const { setTheme, preference } = useTheme()
    setTheme('light')
    setTheme('roxo')
    expect(preference.value).toBe('light')
  })
})
