<script setup>
import { useTheme } from '@/composables/useTheme'

// Botão redondo que alterna entre o tema claro e o escuro.
const { isDark, toggleTheme } = useTheme()
</script>

<template>
  <button
    type="button"
    class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-surface text-gray-700 shadow-[0_1px_2px_rgb(23_32_27/0.06)] transition-colors hover:border-gray-300 hover:text-gray-900"
    :aria-label="isDark ? 'Mudar para o tema claro' : 'Mudar para o tema escuro'"
    :title="isDark ? 'Tema claro' : 'Tema escuro'"
    :aria-pressed="isDark"
    data-testid="theme-toggle"
    @click="toggleTheme"
  >
    <svg
      v-if="isDark"
      class="h-[1.125rem] w-[1.125rem]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" />
    </svg>
    <svg
      v-else
      class="h-[1.125rem] w-[1.125rem]"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.9"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
    </svg>
  </button>
</template>
