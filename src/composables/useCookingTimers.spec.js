import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { useCookingTimers } from './useCookingTimers'

const STEPS = [
  { text: 'Põe a água a ferver.', timerSeconds: null },
  { text: 'Coze o ovo.', timerSeconds: 3 },
  { text: 'Arrefece o ovo.', timerSeconds: 60 },
]

let wrapper
let api
let onFinished

// O composable usa onBeforeUnmount, por isso corre dentro de um componente.
function montar() {
  onFinished = vi.fn()
  wrapper = mount(
    defineComponent({
      setup() {
        api = useCookingTimers(STEPS, { onFinished })
        return () => h('div')
      },
    }),
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-03T12:00:00Z'))
  montar()
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

describe('US-20: useCookingTimers', () => {
  it('só os passos com tempo têm temporizador', () => {
    expect(api.timerFor(0)).toBeNull()
    expect(api.timerFor(1)).toMatchObject({ duration: 3, remaining: 3, status: 'idle' })
  })

  it('iniciar conta para baixo com o passar do tempo', () => {
    api.start(2)
    vi.advanceTimersByTime(10_000)
    expect(api.timerFor(2)).toMatchObject({ status: 'running', remaining: 50 })
  })

  it('pausar para a contagem e toggle alterna entre iniciar e pausar', () => {
    api.toggle(2)
    vi.advanceTimersByTime(5_000)
    api.toggle(2)
    expect(api.timerFor(2)).toMatchObject({ status: 'paused', remaining: 55 })

    vi.advanceTimersByTime(20_000)
    expect(api.timerFor(2).remaining).toBe(55)

    api.toggle(2)
    vi.advanceTimersByTime(5_000)
    expect(api.timerFor(2)).toMatchObject({ status: 'running', remaining: 50 })
  })

  it('repor volta ao tempo total', () => {
    api.start(2)
    vi.advanceTimersByTime(7_000)
    api.reset(2)
    expect(api.timerFor(2)).toMatchObject({ status: 'idle', remaining: 60 })
  })

  it('avisa uma vez quando um temporizador chega a 0', () => {
    api.start(1)
    vi.advanceTimersByTime(3_500)
    expect(api.timerFor(1)).toMatchObject({ status: 'done', remaining: 0 })
    expect(onFinished).toHaveBeenCalledTimes(1)
    expect(onFinished).toHaveBeenCalledWith(1)

    vi.advanceTimersByTime(10_000)
    expect(onFinished).toHaveBeenCalledTimes(1)
  })

  it('vários temporizadores contam ao mesmo tempo', () => {
    api.start(1)
    api.start(2)
    vi.advanceTimersByTime(4_000)

    expect(api.timerFor(1).status).toBe('done')
    expect(api.timerFor(2)).toMatchObject({ status: 'running', remaining: 56 })
    expect(api.active.value.map((a) => a.index)).toEqual([1, 2])
  })

  it('a lista "active" não inclui os que estão parados', () => {
    api.start(2)
    expect(api.active.value.map((a) => a.index)).toEqual([2])
    api.reset(2)
    expect(api.active.value).toEqual([])
  })

  it('para de contar quando o componente desaparece', () => {
    api.start(2)
    wrapper.unmount()
    wrapper = null
    expect(vi.getTimerCount()).toBe(0)
  })
})
