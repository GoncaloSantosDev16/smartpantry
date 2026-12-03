import { describe, expect, it } from 'vitest'
import {
  createTimer,
  formatClock,
  pauseTimer,
  remainingAt,
  resetTimer,
  startTimer,
  tickTimer,
} from './cookingTimer'

const T0 = 1_000_000 // instante inicial (ms)

describe('US-20: createTimer', () => {
  it('começa parado com a duração completa', () => {
    expect(createTimer(300)).toEqual({ duration: 300, remaining: 300, status: 'idle', endsAt: null })
  })

  it('aceita valores estranhos sem rebentar', () => {
    expect(createTimer('90').duration).toBe(90)
    expect(createTimer(-5).duration).toBe(0)
    expect(createTimer(undefined).duration).toBe(0)
  })
})

describe('US-20: iniciar e contar', () => {
  it('iniciar marca a hora de fim e conta para baixo', () => {
    const aContar = startTimer(createTimer(60), T0)
    expect(aContar).toMatchObject({ status: 'running', endsAt: T0 + 60_000 })

    expect(tickTimer(aContar, T0 + 1_000).remaining).toBe(59)
    expect(tickTimer(aContar, T0 + 30_500).remaining).toBe(30)
  })

  it('arredonda para cima: com 2,1 s ainda mostra 3', () => {
    const aContar = startTimer(createTimer(10), T0)
    expect(remainingAt(aContar, T0 + 7_900)).toBe(3)
  })

  it('quando chega a zero passa a "done"', () => {
    const aContar = startTimer(createTimer(3), T0)
    expect(tickTimer(aContar, T0 + 3_000)).toEqual({ duration: 3, remaining: 0, status: 'done', endsAt: null })
    expect(tickTimer(aContar, T0 + 10_000).status).toBe('done')
  })

  it('iniciar duas vezes não muda a hora de fim', () => {
    const aContar = startTimer(createTimer(60), T0)
    expect(startTimer(aContar, T0 + 5_000)).toBe(aContar)
  })

  it('um temporizador terminado ou de 0 s não volta a começar sem repor', () => {
    const terminado = tickTimer(startTimer(createTimer(1), T0), T0 + 2_000)
    expect(startTimer(terminado, T0 + 3_000)).toBe(terminado)
    expect(startTimer(createTimer(0), T0).status).toBe('idle')
  })

  it('tick sem mudanças devolve o mesmo objeto (evita atualizar o ecrã)', () => {
    const aContar = tickTimer(startTimer(createTimer(60), T0), T0 + 1_000)
    expect(tickTimer(aContar, T0 + 1_200)).toBe(aContar)
    const parado = createTimer(60)
    expect(tickTimer(parado, T0)).toBe(parado)
  })
})

describe('US-20: pausar e repor', () => {
  it('pausar guarda o tempo que falta e deixa de contar', () => {
    const pausado = pauseTimer(startTimer(createTimer(60), T0), T0 + 10_000)
    expect(pausado).toMatchObject({ status: 'paused', remaining: 50, endsAt: null })
    expect(tickTimer(pausado, T0 + 40_000).remaining).toBe(50)
  })

  it('continuar depois da pausa conta a partir do que faltava', () => {
    const pausado = pauseTimer(startTimer(createTimer(60), T0), T0 + 10_000)
    const retomado = startTimer(pausado, T0 + 100_000)
    expect(retomado.endsAt).toBe(T0 + 100_000 + 50_000)
    expect(tickTimer(retomado, T0 + 105_000).remaining).toBe(45)
  })

  it('pausar um temporizador parado não faz nada', () => {
    const parado = createTimer(60)
    expect(pauseTimer(parado, T0)).toBe(parado)
  })

  it('repor volta ao tempo total, parado', () => {
    const terminado = tickTimer(startTimer(createTimer(5), T0), T0 + 9_000)
    expect(resetTimer(terminado)).toEqual(createTimer(5))
    expect(resetTimer(pauseTimer(startTimer(createTimer(5), T0), T0 + 1_000))).toEqual(createTimer(5))
  })
})

describe('US-20: formatClock', () => {
  it.each([
    [0, '00:00'],
    [3, '00:03'],
    [60, '01:00'],
    [300, '05:00'],
    [905, '15:05'],
    [3661, '1:01:01'],
  ])('%i s -> %s', (segundos, texto) => {
    expect(formatClock(segundos)).toBe(texto)
  })
})
