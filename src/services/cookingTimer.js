// US-20 (SCRUM-48) — Lógica de um temporizador de passo (iniciar, pausar, repor).
// Funções puras: recebem o estado e o instante atual (ms) e devolvem um estado novo.
// O tempo restante é calculado a partir da hora de fim (endsAt), por isso o
// temporizador não se atrasa se o browser abrandar os intervalos em segundo plano.
//
// Estado: { duration, remaining, status, endsAt }
//   duration  segundos totais do passo
//   remaining segundos que faltam (inteiro)
//   status    'idle' (parado) | 'running' (a contar) | 'paused' (em pausa) | 'done' (terminou)
//   endsAt    instante (ms) em que acaba, só quando está a contar

/** Temporizador novo, parado, com a duração do passo (em segundos). */
export function createTimer(durationSeconds) {
  const duration = Math.max(0, Math.round(Number(durationSeconds) || 0))
  return { duration, remaining: duration, status: 'idle', endsAt: null }
}

/** Começa (ou continua depois de uma pausa). Não faz nada se estiver a contar ou terminado. */
export function startTimer(timer, now) {
  if (timer.status === 'running' || timer.status === 'done' || timer.remaining <= 0) return timer
  return { ...timer, status: 'running', endsAt: now + timer.remaining * 1000 }
}

/** Pausa, guardando o tempo que falta. */
export function pauseTimer(timer, now) {
  if (timer.status !== 'running') return timer
  return { ...timer, status: 'paused', remaining: remainingAt(timer, now), endsAt: null }
}

/** Repõe o tempo total e para. */
export function resetTimer(timer) {
  return createTimer(timer.duration)
}

/** Atualiza um temporizador a contar. Quando chega a zero passa a 'done'. */
export function tickTimer(timer, now) {
  if (timer.status !== 'running') return timer
  const remaining = remainingAt(timer, now)
  if (remaining <= 0) return { ...timer, status: 'done', remaining: 0, endsAt: null }
  if (remaining === timer.remaining) return timer
  return { ...timer, remaining }
}

/** Segundos que faltam num certo instante (arredonda para cima: 2,1 s mostra 3). */
export function remainingAt(timer, now) {
  if (timer.status !== 'running' || timer.endsAt === null) return timer.remaining
  return Math.max(0, Math.ceil((timer.endsAt - now) / 1000))
}

/** Tempo no formato mm:ss (ou h:mm:ss a partir de uma hora). */
export function formatClock(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}
