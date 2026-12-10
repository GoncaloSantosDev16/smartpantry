<script setup>
// SCRUM-107 — Aviso no ecrã de início com os produtos a expirar nas próximas 48h.
import { computed, onMounted, onBeforeUnmount } from 'vue'
import { usePantryStore } from '@/stores/pantry'
import { expiryLabel, isExpired } from '@/services/expiration'

const pantry = usePantryStore()
let timer = null

// Atualiza a hora de referência a cada minuto: um produto pode entrar na janela
// das 48h (ou expirar) com a app aberta.
onMounted(() => {
  pantry.load()
  timer = setInterval(() => pantry.refreshNow(), 60 * 1000)
})
onBeforeUnmount(() => clearInterval(timer))

const title = computed(() =>
  pantry.expiringCount === 1
    ? '1 produto a expirar nas próximas 48h'
    : `${pantry.expiringCount} produtos a expirar nas próximas 48h`,
)
</script>

<template>
  <section
    v-if="pantry.expiringCount > 0"
    data-testid="expiring-alert"
    role="alert"
    class="rounded-[1.25rem] border border-amber-200 bg-amber-50 p-4 sm:p-5"
  >
    <h2 class="m-0 flex items-center gap-2.5 text-base font-bold text-amber-900">
      <span aria-hidden="true" class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400 text-amber-950">
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="7" /><path d="M12 10v3l2 1.5" /><path d="M10 3h4" /></svg>
      </span>
      <span data-testid="expiring-alert-title">{{ title }}</span>
    </h2>

    <ul class="m-0 mt-3 flex list-none flex-col gap-2 p-0">
      <li
        v-for="item in pantry.expiringItems"
        :key="item.id"
        data-testid="expiring-item"
        :data-name="item.name"
        class="flex items-center justify-between gap-3 rounded-xl bg-surface/80 px-3 py-2 text-sm ring-1 ring-amber-100"
      >
        <span class="font-semibold text-gray-900">
          {{ item.name }}
          <span class="ml-1 font-normal text-gray-500">{{ item.quantity }} {{ item.unit }}</span>
        </span>
        <span
          class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-bold"
          :class="isExpired(item, pantry.now) ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'"
        >
          {{ expiryLabel(item.expirationDate, pantry.now) }}
        </span>
      </li>
    </ul>
  </section>
</template>
