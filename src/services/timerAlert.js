// US-20 (SCRUM-48) — Alerta de fim de temporizador: som (bip) e vibração.
// Nenhum dos dois pede permissões ao utilizador. Se o browser não os suportar,
// não acontece nada (o aviso no ecrã aparece sempre).

let audio = null

/** Três bips curtos com a Web Audio API. Devolve false se não houver som disponível. */
export function playBeep({ times = 3, frequency = 880, duration = 0.18, gap = 0.12 } = {}) {
  const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext
  if (!AudioCtx) return false
  try {
    audio ??= new AudioCtx()
    if (audio.state === 'suspended') audio.resume?.()
    const inicio = audio.currentTime
    for (let i = 0; i < times; i++) {
      const oscilador = audio.createOscillator()
      const volume = audio.createGain()
      oscilador.type = 'sine'
      oscilador.frequency.value = frequency
      volume.gain.value = 0.25
      oscilador.connect(volume)
      volume.connect(audio.destination)
      const t = inicio + i * (duration + gap)
      oscilador.start(t)
      oscilador.stop(t + duration)
    }
    return true
  } catch (err) {
    console.warn('Não foi possível tocar o alerta:', err)
    return false
  }
}

/** Vibra o telemóvel (só funciona em dispositivos que o suportem). */
export function vibrate(pattern = [300, 120, 300, 120, 300]) {
  try {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
      ? navigator.vibrate(pattern)
      : false
  } catch {
    return false
  }
}

/** Som + vibração. */
export function timerFinishedAlert() {
  playBeep()
  vibrate()
}
