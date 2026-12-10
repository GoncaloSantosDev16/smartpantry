<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import AppLogo from '@/components/AppLogo.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'

// Navegação principal, igual em todos os ecrãs (menos no onboarding).
// No telemóvel fica fixa em baixo; a partir de 768px passa para o topo.
// Os data-testid recipes-link, sous-chef-link e saved-recipes-link vieram do
// cabeçalho do Início e continuam a ser usados pelos testes do Katalon.
const route = useRoute()

const SECOES = {
  pantry: ['home', 'scanner'],
  recipes: ['recipes'],
  'sous-chef': ['sous-chef', 'recipe-preview', 'meal-summary-preview'],
  saved: ['saved-recipes', 'recipe-detail', 'meal-summary'],
}

const ativa = computed(() => {
  const nome = route?.name
  return Object.keys(SECOES).find((secao) => SECOES[secao].includes(nome)) ?? null
})

const links = [
  { secao: 'pantry', to: '/', label: 'Despensa', testid: 'pantry-link', icon: 'jar' },
  { secao: 'recipes', to: '/receitas', label: 'Receitas', testid: 'recipes-link', icon: 'pot' },
  { secao: 'sous-chef', to: '/sous-chef', label: 'Sous-Chef', testid: 'sous-chef-link', icon: 'hat' },
  { secao: 'saved', to: '/receitas/guardadas', label: 'Guardadas', testid: 'saved-recipes-link', icon: 'bookmark' },
]
</script>

<template>
  <nav
    class="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-surface/95 pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:bottom-auto md:border-t-0 md:border-b md:bg-paper/95 md:pb-0"
    aria-label="Navegação principal"
    data-testid="app-nav"
  >
    <div class="mx-auto flex max-w-5xl items-center md:h-16 md:gap-4 md:px-6 lg:gap-8">
      <RouterLink
        to="/"
        class="hidden items-center gap-2.5 rounded-lg md:flex"
        aria-label="SmartPantry, ir para a despensa"
      >
        <AppLogo size="sm" />
      </RouterLink>

      <ul class="m-0 flex flex-1 list-none items-stretch p-0 md:flex-none md:gap-0.5 lg:gap-1">
        <li v-for="link in links" :key="link.testid" class="flex-1 md:flex-none">
          <RouterLink
            :to="link.to"
            :data-testid="link.testid"
            :aria-current="ativa === link.secao ? 'page' : undefined"
            class="group flex h-[var(--nav-height)] flex-col items-center justify-center gap-1 text-[0.6875rem] font-semibold transition-colors md:h-10 md:flex-row md:gap-2 md:rounded-full md:px-3 md:text-sm lg:px-4"
            :class="
              ativa === link.secao
                ? 'text-green-700 md:bg-surface md:shadow-[0_1px_2px_rgb(23_32_27/0.08)] md:ring-1 md:ring-gray-200'
                : 'text-gray-500 hover:text-gray-800 md:hover:bg-surface/70'
            "
          >
            <span
              class="flex h-8 w-14 items-center justify-center rounded-full transition-colors md:h-auto md:w-auto"
              :class="ativa === link.secao ? 'bg-green-100 md:bg-transparent' : ''"
              aria-hidden="true"
            >
              <svg
                class="h-[1.375rem] w-[1.375rem] md:h-[1.125rem] md:w-[1.125rem]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <template v-if="link.icon === 'jar'">
                  <path d="M8.5 3.5h7" />
                  <path d="M7 8.2c0-.9.7-1.7 1.7-1.7h6.6c1 0 1.7.8 1.7 1.7V18a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18z" />
                  <path d="M7 12h10" />
                </template>
                <template v-else-if="link.icon === 'pot'">
                  <path d="M4 10.5h16v5.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" />
                  <path d="M2.5 10.5h19" />
                  <path d="M9 7c0-1.2 1-1.6 1-2.8M14 7c0-1.2 1-1.6 1-2.8" />
                </template>
                <template v-else-if="link.icon === 'hat'">
                  <path d="M7 14.5A3.8 3.8 0 0 1 6.2 7a4.6 4.6 0 0 1 8.6-2.2A4 4 0 0 1 17.6 13.6" />
                  <path d="M7 14.5V19a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-5.4" />
                  <path d="M7 17h10" />
                </template>
                <template v-else>
                  <path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-3.8-6 3.8v-16a1 1 0 0 1 1-1z" />
                </template>
              </svg>
            </span>
            <span>{{ link.label }}</span>
          </RouterLink>
        </li>
      </ul>

      <ThemeToggle class="ml-auto hidden md:flex" />
    </div>
  </nav>
</template>
