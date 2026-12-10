<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import OfflineBanner from '@/components/OfflineBanner.vue'
import AppNav from '@/components/AppNav.vue'

const route = useRoute()

// A navegação só aparece depois de o router decidir a rota e nunca no onboarding.
const mostrarNavegacao = computed(() => Boolean(route.name) && route.name !== 'onboarding')
</script>

<template>
  <OfflineBanner />
  <AppNav v-if="mostrarNavegacao" />
  <div :class="{ 'pb-nav': mostrarNavegacao }">
    <router-view />
  </div>
</template>
