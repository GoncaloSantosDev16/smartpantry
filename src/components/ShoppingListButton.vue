<script setup>
import { computed, onMounted } from "vue";
import { useShoppingListStore } from "@/stores/shoppingList";

const emit = defineEmits(["open"]);
const store = useShoppingListStore();

onMounted(() => store.load());

const badge = computed(() => (store.pendingCount > 99 ? "99+" : String(store.pendingCount)));
</script>

<template>
  <button
    type="button"
    data-testid="shopping-list-button"
    class="relative flex h-10 w-10 items-center justify-center rounded-full border border-gray-200 bg-surface text-gray-700 shadow-[0_1px_2px_rgb(23_32_27/0.06)] transition-colors hover:border-gray-300 hover:text-gray-900 active:scale-95"
    :aria-label="`Lista de compras (${store.pendingCount} por comprar)`"
    @click="emit('open')"
  >
    <svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M3.5 4.5h2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.1L20 8H6.4" />
      <circle cx="9.5" cy="19.5" r="1.2" />
      <circle cx="16.5" cy="19.5" r="1.2" />
    </svg>
    <span
      v-if="store.pendingCount > 0"
      data-testid="shopping-list-badge"
      class="tabular absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-amber-400 px-1 text-center text-[0.6875rem] font-bold leading-5 text-amber-950 ring-2 ring-paper"
    >
      {{ badge }}
    </span>
  </button>
</template>
