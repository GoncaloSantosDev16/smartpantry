import { describe, it, expect, afterEach } from 'vitest'
import { mount, DOMWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import NewCategoryModal from './NewCategoryModal.vue'

// O modal é desenhado no <body> (Teleport), por isso procura-se no document.
const modal = () => document.querySelector('[data-testid="modal-new-category"]')
const q = (id) => document.querySelector(`[data-testid="${id}"]`)

describe('NewCategoryModal (sobreposição e fecho)', () => {
  let wrapper

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  async function abrir(props = {}) {
    // Simula o caso real: o formulário que abre o modal está dentro de um cartão "sticky"
    const host = document.createElement('section')
    host.style.position = 'sticky'
    document.body.appendChild(host)
    wrapper = mount(NewCategoryModal, { props: { open: true, existing: ['Laticínios'], ...props }, attachTo: host })
    await nextTick()
    await nextTick()
    return host
  }

  it('é desenhado diretamente no <body>, fora do cartão que o abre', async () => {
    const host = await abrir()
    expect(modal()).not.toBeNull()
    expect(modal().parentElement).toBe(document.body)
    expect(host.contains(modal())).toBe(false)
  })

  it('fica por cima de tudo (fixed + z-50) e é um diálogo acessível', async () => {
    await abrir()
    expect(modal().className).toContain('fixed')
    expect(modal().className).toContain('z-50')
    const dialogo = modal().querySelector('[role="dialog"]')
    expect(dialogo.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(dialogo.getAttribute('aria-labelledby')).textContent).toContain('Nova categoria')
  })

  it('põe o cursor no campo do nome ao abrir', async () => {
    await abrir()
    expect(document.activeElement).toBe(q('input-new-category'))
  })

  it('fecha com a tecla Escape', async () => {
    await abrir()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('fecha ao clicar fora do formulário, mas não ao clicar dentro', async () => {
    await abrir()
    q('input-new-category').click()
    expect(wrapper.emitted('update:open')).toBeUndefined()
    modal().click()
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('bloqueia o scroll da página enquanto está aberto e liberta-o ao fechar', async () => {
    wrapper = mount(NewCategoryModal, { props: { open: false }, attachTo: document.body })
    await wrapper.setProps({ open: true })
    await nextTick()
    expect(document.body.style.overflow).toBe('hidden')
    await wrapper.setProps({ open: false })
    expect(document.body.style.overflow).toBe('')
  })

  it('valida o nome: vazio e repetido (sem diferença de maiúsculas)', async () => {
    await abrir()
    q('btn-save-category').click()
    await nextTick()
    expect(q('error-new-category').textContent).toContain('Escreve o nome da categoria')

    const campo = q('input-new-category')
    campo.value = 'laticínios'
    campo.dispatchEvent(new Event('input'))
    q('btn-save-category').click()
    await nextTick()
    expect(q('error-new-category').textContent).toContain('Essa categoria já existe')
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('cria a categoria com o nome limpo e fecha', async () => {
    await abrir()
    const campo = q('input-new-category')
    campo.value = '  Temperos  '
    campo.dispatchEvent(new Event('input'))
    q('btn-save-category').click()
    await nextTick()
    expect(wrapper.emitted('created')).toEqual([['Temperos']])
    expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false])
  })
})

// Testes do Bruno (SCRUM-180), adaptados: o modal está no <body> (Teleport), por isso
// procura-se no document em vez de dentro do wrapper.
describe('NewCategoryModal', () => {
  let wrapper
  const find = (sel) => new DOMWrapper(document.querySelector(sel))

  function montar(props = {}) {
    wrapper = mount(NewCategoryModal, {
      props: { open: true, existing: ['Laticínios', 'Frutas'], ...props },
      attachTo: document.body,
    })
    return wrapper
  }

  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    document.body.style.overflow = ''
  })

  it('não renderiza o modal quando open é false', () => {
    montar({ open: false })
    expect(document.querySelector('[data-testid="modal-new-category"]')).toBeNull()
  })

  it('limpa o campo e foca o input ao abrir o modal', async () => {
    montar({ open: false })
    await wrapper.setProps({ open: true })
    await nextTick()

    const input = find('[data-testid="input-new-category"]')
    expect(input.exists()).toBe(true)
    expect(input.element.value).toBe('')
    expect(document.activeElement).toBe(input.element)
  })

  it('mostra erro e não emite created quando o nome está vazio ou só com espaços', async () => {
    montar()
    await find('[data-testid="input-new-category"]').setValue('   ')
    await find('[data-testid="modal-new-category"] form').trigger('submit')

    const erro = find('[data-testid="error-new-category"]')
    expect(erro.exists()).toBe(true)
    expect(erro.text()).toBe('Escreve o nome da categoria.')
    expect(wrapper.emitted('created')).toBeUndefined()
    expect(wrapper.emitted('update:open')).toBeUndefined()
  })

  it('mostra erro quando a categoria já existe (ignorando maiúsculas/minúsculas)', async () => {
    montar({ existing: ['Laticínios', 'Frutas'] })
    await find('[data-testid="input-new-category"]').setValue('  LATICÍNIOS  ')
    await find('[data-testid="modal-new-category"] form').trigger('submit')

    const erro = find('[data-testid="error-new-category"]')
    expect(erro.exists()).toBe(true)
    expect(erro.text()).toBe('Essa categoria já existe.')
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('emite created com o nome limpo e fecha o modal quando é válido', async () => {
    montar()
    await find('[data-testid="input-new-category"]').setValue('  Temperos  ')
    await find('[data-testid="modal-new-category"] form').trigger('submit')

    expect(wrapper.emitted('created')).toEqual([['Temperos']])
    expect(wrapper.emitted('update:open')).toEqual([[false]])
  })

  it('fecha ao clicar em Cancelar, no fundo ou ao carregar em Escape', async () => {
    montar()

    await find('[data-testid="btn-cancel-category"]').trigger('click')
    await find('[data-testid="modal-new-category"]').trigger('click')
    await find('[data-testid="modal-new-category"]').trigger('keydown', { key: 'Escape' })

    expect(wrapper.emitted('update:open')).toEqual([[false], [false], [false]])
  })
})