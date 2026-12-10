import { describe, it, expect, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ThemeToggle from './ThemeToggle.vue'
import { useTheme } from '@/composables/useTheme'

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorage.clear()
    useTheme().setTheme('light')
  })

  it('alterna o tema da página e atualiza o rótulo do botão', async () => {
    const wrapper = mount(ThemeToggle)
    const botao = wrapper.find('[data-testid="theme-toggle"]')
    expect(botao.attributes('aria-label')).toBe('Mudar para o tema escuro')
    expect(botao.attributes('aria-pressed')).toBe('false')

    await botao.trigger('click')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(botao.attributes('aria-label')).toBe('Mudar para o tema claro')
    expect(botao.attributes('aria-pressed')).toBe('true')

    await botao.trigger('click')
    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
