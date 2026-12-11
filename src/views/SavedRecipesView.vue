<script setup>
// US-16 / SCRUM-100: ecrã "Receitas Guardadas". Lê sempre diretamente do IndexedDB
// (Dexie), por isso funciona sem ligação à internet.
// US-15 (SCRUM-43): cada cartão mostra quantas vezes a receita já foi cozinhada.
// US-14 (SCRUM-42): barra de coleções para filtrar, criar, mudar o nome e apagar.
import { computed, onMounted, ref } from 'vue'
import { useRecipesStore } from '@/stores/recipes'
import { useCollectionsStore } from '@/stores/collections'
import CollectionFilters from '@/components/CollectionFilters.vue'
import ShoppingListAccess from '@/components/ShoppingListAccess.vue'
import { formatDuration, totalMinutes } from '@/services/recipeModel'
import { formatTimesCooked, timesCookedCount } from '@/services/timesCooked'

const store = useRecipesStore()
const collections = useCollectionsStore()
const loading = ref(true)
// US-14: coleção escolhida na barra (null = todas as receitas)
const selectedCollection = ref(null)

onMounted(async () => {
  await Promise.all([store.load({ forcar: true }), collections.load({ forcar: true })])
  loading.value = false
})

const visibleRecipes = computed(() => {
  const colecao = collections.collections.find((c) => c.id === selectedCollection.value)
  if (!colecao) return store.recipes
  return store.recipes.filter((r) => colecao.recipeIds.includes(r.id))
})

const collectionNames = (recipe) =>
  collections
    .collectionsOf(recipe.id)
    .map((c) => c.name)
    .join(', ')

function summary(recipe) {
  const parts = []
  const total = totalMinutes(recipe)
  if (total !== null) parts.push(formatDuration(total))
  if (recipe.servings) parts.push(`${recipe.servings} ${recipe.servings === 1 ? 'dose' : 'doses'}`)
  parts.push(`${recipe.ingredients.length} ${recipe.ingredients.length === 1 ? 'ingrediente' : 'ingredientes'}`)
  return parts.join(' · ')
}
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 pt-5 text-gray-800 sm:px-6 md:pt-8" data-testid="recipes-screen">
    <header class="mb-6 flex items-start justify-between gap-4 md:mb-8">
      <div class="min-w-0">
        <h1 class="page-title">Receitas guardadas</h1>
        <p v-if="!loading && store.recipes.length" class="page-subtitle">
          {{ store.recipes.length === 1 ? '1 receita' : `${store.recipes.length} receitas` }} para cozinhar sem internet.
        </p>
      </div>
      <ShoppingListAccess />
    </header>

    <p v-if="loading" class="text-gray-500" data-testid="recipes-loading">A carregar receitas…</p>

    <p v-else-if="store.error" class="rounded-xl bg-red-50 px-4 py-3 font-medium text-red-700" role="alert" data-testid="recipes-error">
      Não foi possível ler as receitas guardadas neste dispositivo.
    </p>

    <div
      v-else-if="store.recipes.length === 0"
      class="rounded-[1.25rem] border-2 border-dashed border-gray-200 bg-surface/60 px-6 py-14 text-center text-gray-500"
      data-testid="recipes-empty"
    >
      <svg class="mx-auto mb-3 h-10 w-10 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h10a1 1 0 0 1 1 1v16l-6-3.8-6 3.8v-16a1 1 0 0 1 1-1z" /></svg>
      Ainda não guardaste nenhuma receita.
      <RouterLink to="/receitas" class="mt-4 flex w-fit mx-auto btn-secondary h-10 text-sm">Procurar receitas</RouterLink>
    </div>

    <template v-else>
      <CollectionFilters v-model="selectedCollection" />

      <p
        v-if="visibleRecipes.length === 0"
        class="rounded-[1.25rem] border-2 border-dashed border-gray-200 bg-surface/60 px-6 py-10 text-center text-gray-500"
        data-testid="collection-empty"
      >
        Esta coleção ainda não tem receitas. Junta receitas no botão «Coleções» de cada receita.
      </p>

      <ul v-else class="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="recipe in visibleRecipes" :key="recipe.id" class="flex">
          <RouterLink
            :to="{ name: 'recipe-detail', params: { id: recipe.id } }"
            class="group flex w-full flex-col gap-1.5 rounded-[1.25rem] border border-gray-200 bg-surface p-5 text-inherit no-underline shadow-[var(--shadow-card)] transition-colors hover:border-green-300"
            data-testid="recipe-card"
          >
            <strong class="font-display text-lg font-bold leading-snug tracking-tight text-gray-900 group-hover:text-green-800" data-testid="recipe-card-title">{{ recipe.title }}</strong>
            <span class="text-sm text-gray-500" data-testid="recipe-card-summary">{{ summary(recipe) }}</span>
            <span class="mt-auto flex flex-wrap items-center gap-1.5 pt-3">
              <span
                class="rounded-md px-2 py-0.5 text-xs font-semibold"
                :class="timesCookedCount(recipe) > 0 ? 'bg-amber-100 text-amber-900' : 'bg-gray-100 text-gray-500'"
                data-testid="recipe-card-times-cooked"
                :data-count="timesCookedCount(recipe)"
              >
                🍳 {{ formatTimesCooked(timesCookedCount(recipe)) }}
              </span>
              <span v-if="collectionNames(recipe)" class="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700" data-testid="recipe-card-collections">
                {{ collectionNames(recipe) }}
              </span>
            </span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </div>
</template>
