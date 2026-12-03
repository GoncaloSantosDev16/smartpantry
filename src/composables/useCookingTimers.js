// US-20 (SCRUM-48) — Temporizadores dos passos de uma receita (Cook Mode).
// Cada passo com tempo (timerSeconds) tem o seu temporizador. Vários podem contar
// ao mesmo tempo e continuam a contar quando se muda de passo.
import { computed, onBeforeUnmount, ref, unref } from 'vue'
import { createTimer, pauseTimer, resetTimer, startTimer, tickTimer } from '@/services/cookingTimer'

/**
 * @param steps        lista (ou ref) de passos { timerSeconds }
 * @param onFinished   chamada com o índice do passo quando um temporizador chega a 0
 * @param now          relógio (para os testes)
 * @param intervalMs   de quanto em quanto tempo se atualiza
 */
export function useCookingTimers(steps, { onFinished = () => {}, now = () => Date.now(), intervalMs = 250 } = {}) {
  // { [índice do passo]: estado do temporizador }
  const timers = ref({})
  let intervalo = null

  const duracaoDoPasso = (index) => unref(steps)?.[index]?.timerSeconds ?? 0

  /** Temporizador do passo (criado na primeira vez) ou null se o passo não tiver tempo. */
  function timerFor(index) {
    if (!(duracaoDoPasso(index) > 0)) return null
    return timers.value[index] ?? createTimer(duracaoDoPasso(index))
  }

  function guardar(index, timer) {
    timers.value = { ...timers.value, [index]: timer }
    atualizarIntervalo()
  }

  function start(index) {
    const timer = timerFor(index)
    if (timer) guardar(index, startTimer(timer, now()))
  }

  function pause(index) {
    const timer = timerFor(index)
    if (timer) guardar(index, pauseTimer(timer, now()))
  }

  function reset(index) {
    const timer = timerFor(index)
    if (timer) guardar(index, resetTimer(timer))
  }

  /** Iniciar se estiver parado ou em pausa; pausar se estiver a contar. */
  function toggle(index) {
    if (timerFor(index)?.status === 'running') pause(index)
    else start(index)
  }

  /** Atualiza todos os que estão a contar e avisa os que acabaram. */
  function tick() {
    const instante = now()
    const terminados = []
    let mudou = false
    const novos = { ...timers.value }

    for (const [chave, timer] of Object.entries(timers.value)) {
      const atualizado = tickTimer(timer, instante)
      if (atualizado === timer) continue
      mudou = true
      novos[chave] = atualizado
      if (atualizado.status === 'done') terminados.push(Number(chave))
    }

    if (mudou) timers.value = novos
    atualizarIntervalo()
    terminados.forEach((index) => onFinished(index))
  }

  function atualizarIntervalo() {
    const algumAContar = Object.values(timers.value).some((t) => t.status === 'running')
    if (algumAContar && !intervalo) intervalo = setInterval(tick, intervalMs)
    if (!algumAContar && intervalo) {
      clearInterval(intervalo)
      intervalo = null
    }
  }

  /** Temporizadores que já foram mexidos (a contar, em pausa ou terminados), por ordem dos passos. */
  const active = computed(() =>
    Object.entries(timers.value)
      .filter(([, timer]) => timer.status !== 'idle')
      .map(([index, timer]) => ({ index: Number(index), timer }))
      .sort((a, b) => a.index - b.index),
  )

  function stopAll() {
    if (intervalo) clearInterval(intervalo)
    intervalo = null
  }

  onBeforeUnmount(stopAll)

  return { timers, timerFor, start, pause, reset, toggle, tick, active, stopAll }
}
