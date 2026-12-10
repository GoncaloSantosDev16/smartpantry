<script setup>
import emblema from '@/assets/logo-emblem.webp'

// Logótipo do SmartPantry: o emblema (robot de cozinha) + o nome.
// size: 'sm' (navegação), 'md' (cabeçalho) ou 'lg' (boas-vindas).
defineProps({
  size: { type: String, default: 'sm' },
  showName: { type: Boolean, default: true },
  // Em ecrãs muito estreitos esconde o nome (fica só para leitores de ecrã)
  compact: { type: Boolean, default: false },
})

const EMBLEMA = { sm: 'h-8 w-8 rounded-[0.6rem]', md: 'h-9 w-9 rounded-[0.7rem]', lg: 'h-24 w-24 rounded-[1.5rem]' }
const NOME = { sm: 'text-xl', md: 'text-lg', lg: 'text-3xl' }
</script>

<template>
  <span class="inline-flex items-center gap-2.5" :class="{ 'flex-col !gap-4': size === 'lg' }">
    <img
      :src="emblema"
      alt=""
      aria-hidden="true"
      class="shrink-0 object-cover shadow-[0_2px_8px_rgb(9_33_10/0.25)]"
      :class="EMBLEMA[size]"
      width="320"
      height="320"
      decoding="async"
    />
    <span
      v-if="showName"
      class="font-display font-bold tracking-tight text-gray-900"
      :class="[NOME[size], { 'max-[389px]:sr-only': compact }]"
    >Smart<span class="text-brand">Pantry</span></span>
  </span>
</template>
