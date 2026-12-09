import { describe, it, expect, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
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
