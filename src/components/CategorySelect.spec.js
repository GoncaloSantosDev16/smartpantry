import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import CategorySelect from './CategorySelect.vue'

const OPCOES = ['Other', 'Laticínios', 'Frutas e Legumes', 'Mercearia']

let wrapper
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

function montar(valor = 'Other') {
  const modelo = ref(valor)
  wrapper = mount(
    {
      components: { CategorySelect },
      setup: () => ({ modelo, OPCOES }),
      template: `<div><CategorySelect v-model="modelo" data-testid="input-category" :options="OPCOES" /><button data-testid="fora">fora</button></div>`,
    },
    { attachTo: document.body },
  )
  return modelo
}

const campo = () => wrapper.find('[data-testid="input-category"]')
const lista = () => wrapper.find('[data-testid="category-listbox"]')
const opcoes = () => wrapper.findAll('[data-testid="category-option"]').map((o) => o.attributes('data-name'))

describe('CategorySelect (escolher a categoria)', () => {
  it('o data-testid fica no próprio campo de texto (para os testes Katalon)', () => {
    montar()
    expect(campo().element.tagName).toBe('INPUT')
    expect(campo().attributes('role')).toBe('combobox')
  })

  it('carregar em qualquer parte do campo abre a lista com todas as categorias', async () => {
    montar()
    expect(lista().exists()).toBe(false)
    await campo().trigger('click')
    expect(lista().exists()).toBe(true)
    expect(opcoes()).toEqual(OPCOES)
    expect(campo().attributes('aria-expanded')).toBe('true')
  })

  it('a seta também abre e fecha a lista', async () => {
    montar()
    await wrapper.find('[data-testid="category-toggle"]').trigger('click')
    expect(lista().exists()).toBe(true)
    await wrapper.find('[data-testid="category-toggle"]').trigger('click')
    expect(lista().exists()).toBe(false)
  })

  it('marca a categoria atual', async () => {
    montar('Laticínios')
    await campo().trigger('click')
    const atual = wrapper.find('[data-testid="category-option"][aria-selected="true"]')
    expect(atual.attributes('data-name')).toBe('Laticínios')
  })

  it('carregar numa categoria escolhe-a e fecha a lista', async () => {
    const modelo = montar()
    await campo().trigger('click')
    await wrapper.find('[data-testid="category-option"][data-name="Mercearia"]').trigger('click')
    expect(modelo.value).toBe('Mercearia')
    expect(lista().exists()).toBe(false)
  })

  it('escrever filtra as categorias (sem distinguir maiúsculas)', async () => {
    montar('')
    campo().element.focus()
    await campo().setValue('leg')
    expect(opcoes()).toEqual(['Frutas e Legumes'])
  })

  it('aceita uma categoria escrita à mão e avisa quando não existe', async () => {
    const modelo = montar('')
    campo().element.focus()
    await campo().setValue('Temperos')
    expect(modelo.value).toBe('Temperos')
    expect(wrapper.find('[data-testid="category-no-match"]').text()).toContain('Temperos')
  })

  it('setas e Enter escolhem sem submeter o formulário', async () => {
    const modelo = montar('Other')
    await campo().trigger('click')
    await campo().trigger('keydown', { key: 'ArrowDown' })
    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true })
    campo().element.dispatchEvent(enter)
    await nextTick()
    expect(enter.defaultPrevented).toBe(true)
    expect(modelo.value).toBe('Laticínios')
    expect(lista().exists()).toBe(false)
  })

  it('Escape fecha a lista', async () => {
    montar()
    await campo().trigger('click')
    await campo().trigger('keydown', { key: 'Escape' })
    expect(lista().exists()).toBe(false)
  })

  it('clicar fora fecha a lista', async () => {
    montar()
    await campo().trigger('click')
    document.querySelector('[data-testid="fora"]').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(lista().exists()).toBe(false)
  })

  it('mudar o valor por código (sem foco) não abre a lista', async () => {
    montar()
    await campo().setValue('Laticínios')
    expect(lista().exists()).toBe(false)
  })
})
