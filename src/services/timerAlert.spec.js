import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

describe('US-20: timerAlert', () => {
  it('sem Web Audio não rebenta e devolve false', async () => {
    vi.stubGlobal('AudioContext', undefined)
    vi.stubGlobal('webkitAudioContext', undefined)
    const { playBeep } = await import('./timerAlert')
    expect(playBeep()).toBe(false)
  })

  it('toca três bips com a Web Audio API', async () => {
    const starts = []
    class FakeAudioContext {
      currentTime = 0
      state = 'running'
      destination = {}
      createOscillator() {
        return { frequency: {}, connect: () => {}, start: (t) => starts.push(t), stop: () => {} }
      }
      createGain() {
        return { gain: {}, connect: () => {} }
      }
    }
    vi.stubGlobal('AudioContext', FakeAudioContext)
    const { playBeep } = await import('./timerAlert')

    expect(playBeep()).toBe(true)
    expect(starts).toHaveLength(3)
  })

  it('vibra quando o dispositivo suporta', async () => {
    const vibrar = vi.fn(() => true)
    vi.stubGlobal('navigator', { vibrate: vibrar })
    const { vibrate } = await import('./timerAlert')

    expect(vibrate()).toBe(true)
    expect(vibrar).toHaveBeenCalled()
  })

  it('sem vibração devolve false', async () => {
    vi.stubGlobal('navigator', {})
    const { vibrate } = await import('./timerAlert')
    expect(vibrate()).toBe(false)
  })
})
