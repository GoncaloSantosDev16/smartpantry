<script setup>
// US-20 (SCRUM-48) — Temporizador de um passo: tempo em mm:ss e botões
// ▶ Iniciar / ⏸ Pausar / ↺ Repor. O estado vem de useCookingTimers.
import { computed } from 'vue'
import { formatClock } from '@/services/cookingTimer'

const props = defineProps({
  timer: { type: Object, required: true },
})
const emit = defineEmits(['start', 'pause', 'reset'])

const estado = computed(
  () =>
    ({
      idle: 'Pronto a começar',
      running: 'A contar…',
      paused: 'Em pausa',
      done: 'Terminado!',
    })[props.timer.status],
)

const btn = 'cursor-pointer rounded-xl px-4 py-2 font-semibold active:scale-95 disabled:opacity-40'
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3"
    :class="
      timer.status === 'done'
        ? 'border-red-200 bg-red-50'
        : timer.status === 'running'
          ? 'border-[#42b883] bg-white'
          : 'border-gray-200 bg-white'
    "
    data-testid="step-timer"
    :data-status="timer.status"
    :data-remaining="timer.remaining"
  >
    <div class="flex flex-col">
      <span
        class="font-mono text-3xl font-bold tabular-nums"
        :class="timer.status === 'done' ? 'text-red-600' : 'text-gray-800'"
        data-testid="step-timer-clock"
        >{{ formatClock(timer.remaining) }}</span
      >
      <span class="text-xs font-semibold uppercase tracking-wide text-gray-500" data-testid="step-timer-state">
        {{ estado }}
      </span>
    </div>

    <div class="ml-auto flex gap-2">
      <button
        v-if="timer.status === 'idle' || timer.status === 'paused'"
        type="button"
        :class="[btn, 'border-0 bg-[#42b883] text-white']"
        data-testid="step-timer-start"
        @click="emit('start')"
      >
        ▶ {{ timer.status === 'paused' ? 'Continuar' : 'Iniciar' }}
      </button>
      <button
        v-if="timer.status === 'running'"
        type="button"
        :class="[btn, 'border-0 bg-amber-500 text-white']"
        data-testid="step-timer-pause"
        @click="emit('pause')"
      >
        ⏸ Pausar
      </button>
      <button
        v-if="timer.status !== 'idle'"
        type="button"
        :class="[btn, 'border border-gray-200 bg-white text-gray-700']"
        data-testid="step-timer-reset"
        @click="emit('reset')"
      >
        ↺ Repor
      </button>
    </div>
  </div>
</template>
