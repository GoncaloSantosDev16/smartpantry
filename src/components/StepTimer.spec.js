import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import StepTimer from './StepTimer.vue'

let wrapper
const montar = (timer) => (wrapper = mount(StepTimer, { props: { timer } }))
const byId = (id) => wrapper.find(`[data-testid="${id}"]`)
const timer = (status, remaining = 60) => ({ duration: 60, remaining, status, endsAt: null })

afterEach(() => wrapper?.unmount())

describe('US-20: StepTimer', () => {
  it('parado: mostra o tempo total e só o botão Iniciar', () => {
    montar(timer('idle'))
    expect(byId('step-timer-clock').text()).toBe('01:00')
    expect(byId('step-timer').attributes('data-status')).toBe('idle')
    expect(byId('step-timer-start').text()).toContain('Iniciar')
    expect(byId('step-timer-pause').exists()).toBe(false)
    expect(byId('step-timer-reset').exists()).toBe(false)
  })

  it('a contar: mostra Pausar e Repor', () => {
    montar(timer('running', 42))
    expect(byId('step-timer-clock').text()).toBe('00:42')
    expect(byId('step-timer').attributes('data-remaining')).toBe('42')
    expect(byId('step-timer-start').exists()).toBe(false)
    expect(byId('step-timer-pause').exists()).toBe(true)
    expect(byId('step-timer-reset').exists()).toBe(true)
  })

  it('em pausa: o botão passa a Continuar', () => {
    montar(timer('paused', 30))
    expect(byId('step-timer-start').text()).toContain('Continuar')
    expect(byId('step-timer-state').text()).toBe('Em pausa')
  })

  it('terminado: mostra 00:00 e só Repor', () => {
    montar(timer('done', 0))
    expect(byId('step-timer-clock').text()).toBe('00:00')
    expect(byId('step-timer-state').text()).toBe('Terminado!')
    expect(byId('step-timer-start').exists()).toBe(false)
    expect(byId('step-timer-reset').exists()).toBe(true)
  })

  it('os botões emitem start, pause e reset', async () => {
    montar(timer('idle'))
    await byId('step-timer-start').trigger('click')
    await wrapper.setProps({ timer: timer('running', 50) })
    await byId('step-timer-pause').trigger('click')
    await byId('step-timer-reset').trigger('click')

    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(['start', 'pause', 'reset']))
  })
})
