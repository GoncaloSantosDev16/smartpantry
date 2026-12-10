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

const btn = 'inline-flex h-11 items-center gap-1.5 rounded-xl px-4 font-semibold transition-colors active:scale-95 disabled:opacity-40'
</script>

<template>
  <div
    class="flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3.5 text-gray-900 ring-2"
    :class="
      timer.status === 'done'
        ? 'bg-red-50 ring-red-400'
        : timer.status === 'running'
          ? 'bg-surface ring-amber-300'
          : 'bg-surface ring-transparent'
    "
    data-testid="step-timer"
    :data-status="timer.status"
    :data-remaining="timer.remaining"
  >
    <div class="flex flex-col">
      <span
        class="font-display text-[2.125rem] font-bold leading-none tracking-tight tabular-nums"
        :class="timer.status === 'done' ? 'text-red-600' : 'text-gray-900'"
        data-testid="step-timer-clock"
        >{{ formatClock(timer.remaining) }}</span
      >
      <span class="mt-1 text-xs font-semibold text-gray-500" data-testid="step-timer-state">
        {{ estado }}
      </span>
    </div>

    <div class="ml-auto flex gap-2">
      <button
        v-if="timer.status === 'idle' || timer.status === 'paused'"
        type="button"
        :class="[btn, 'border-0 bg-green-600 text-white hover:bg-green-500']"
        data-testid="step-timer-start"
        @click="emit('start')"
      >
        ▶ {{ timer.status === 'paused' ? 'Continuar' : 'Iniciar' }}
      </button>
      <button
        v-if="timer.status === 'running'"
        type="button"
        :class="[btn, 'border-0 bg-amber-400 text-amber-950 hover:bg-amber-300']"
        data-testid="step-timer-pause"
        @click="emit('pause')"
      >
        ⏸ Pausar
      </button>
      <button
        v-if="timer.status !== 'idle'"
        type="button"
        :class="[btn, 'border border-gray-300 bg-surface text-gray-700 hover:bg-gray-50']"
        data-testid="step-timer-reset"
        @click="emit('reset')"
      >
        ↺ Repor
      </button>
    </div>
  </div>
</template>
