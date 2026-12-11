<script setup>
// US-17 — GenAI Sous-Chef: escolhe as sobras da despensa e gera uma receita original
// que respeita o perfil ativo (doses, dietas, alergias e ingredientes excluídos).
// A receita gerada abre na pré-visualização (US-13), onde se pode guardar e concluir.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { usePantryStore } from '@/stores/pantry'
import { useProfilesStore } from '@/stores/profiles'
import { useRecipesStore } from '@/stores/recipes'
import { useRecipeGenerator } from '@/composables/useRecipeGenerator'
import { expiringLeftoverIds, expiryLabel, expiryTone, sortLeftovers, toLeftoverIngredients } from '@/services/sousChef'
import GenAIStatus from '@/components/GenAIStatus.vue'
import PersonalFiltersToggle from '@/components/PersonalFiltersToggle.vue'
import ShoppingListAccess from '@/components/ShoppingListAccess.vue'

const router = useRouter()
const pantry = usePantryStore()
const profiles = useProfilesStore()
const recipes = useRecipesStore()
const { loading, error, generate, cancel } = useRecipeGenerator()

const loaded = ref(false)
const selectedIds = ref([])
const incompleteError = ref('')

onMounted(async () => {
  // Lê sempre da base de dados: a despensa pode ter mudado noutro ecrã.
  await pantry.load({ forcar: true })
  loaded.value = true
})
onBeforeUnmount(cancel)

const leftovers = computed(() => sortLeftovers(pantry.items))
const expiringIds = computed(() => expiringLeftoverIds(pantry.items, pantry.now))
const selectedCount = computed(() => selectedIds.value.length)
const canGenerate = computed(() => selectedCount.value > 0 && !loading.value)

const isSelected = (id) => selectedIds.value.includes(id)

function toggle(id) {
  selectedIds.value = isSelected(id) ? selectedIds.value.filter((x) => x !== id) : [...selectedIds.value, id]
}
function selectExpiring() {
  selectedIds.value = [...new Set([...selectedIds.value, ...expiringIds.value])]
}
function clearSelection() {
  selectedIds.value = []
}

async function generateFromLeftovers() {
  if (!canGenerate.value) return
  incompleteError.value = ''

  const recipe = await generate({
    ingredients: toLeftoverIngredients(pantry.items, selectedIds.value),
    // Doses e restrições do perfil ativo (vazias se os filtros pessoais estiverem desligados)
    profile: profiles.activeRequestProfile,
  })
  if (!recipe) return // erro, cancelamento ou pedido já em curso: o GenAIStatus trata disso

  if (!recipes.openPreview(recipe, { source: 'genai' })) {
    incompleteError.value = 'A IA devolveu uma receita incompleta. Tenta novamente.'
    return
  }
  await router.push({ name: 'recipe-preview' })
}

const toneClass = {
  expired: 'bg-red-100 text-red-700',
  soon: 'bg-amber-100 text-amber-700',
  ok: 'bg-slate-100 text-gray-500',
}
</script>

<template>
  <div class="mx-auto max-w-5xl px-4 pt-5 text-gray-800 sm:px-6 md:pt-8" data-testid="sous-chef-view">
    <header class="mb-6 flex items-start justify-between gap-4 md:mb-8">
      <div class="min-w-0">
        <h1 class="page-title">Sous-Chef</h1>
        <p class="page-subtitle">Escolhe as sobras e cria uma receita original.</p>
      </div>
      <ShoppingListAccess />
    </header>

    <div class="mb-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start">
    <section class="card">
      <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="m-0 text-xl font-bold text-gray-900">Sobras da despensa</h2>
        <span class="tabular text-sm font-medium text-gray-500" data-testid="sous-chef-selected-count">
          {{ selectedCount }} {{ selectedCount === 1 ? 'selecionado' : 'selecionados' }}
        </span>
      </div>

      <p v-if="!loaded" class="m-0 text-gray-500" data-testid="sous-chef-loading-pantry">A ler a despensa…</p>

      <p v-else-if="leftovers.length === 0" class="m-0 text-gray-500" data-testid="sous-chef-empty">
        A tua despensa está vazia. Adiciona produtos para criar uma receita.
      </p>

      <template v-else>
        <div class="-ml-3 mb-3 flex flex-wrap gap-1">
          <button
            type="button"
            class="btn-ghost"
            data-testid="sous-chef-select-expiring"
            :disabled="expiringIds.length === 0"
            @click="selectExpiring"
          >
            <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="7" /><path d="M12 10v3l2 1.5" /><path d="M10 3h4" /></svg>
            Selecionar o que expira
          </button>
          <button
            type="button"
            class="btn-ghost"
            data-testid="sous-chef-clear"
            :disabled="selectedCount === 0"
            @click="clearSelection"
          >
            Limpar
          </button>
        </div>

        <ul class="m-0 flex list-none flex-col gap-2 p-0">
          <li v-for="item in leftovers" :key="item.id" data-testid="leftover-item">
            <label
              class="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors"
              :class="isSelected(item.id) ? 'border-green-500 bg-green-50 ring-1 ring-green-500' : 'border-gray-200 bg-surface hover:border-gray-300'"
            >
              <input
                type="checkbox"
                class="h-5 w-5 accent-green-600"
                data-testid="leftover-checkbox"
                :checked="isSelected(item.id)"
                :disabled="loading"
                @change="toggle(item.id)"
              />
              <span class="min-w-0 flex-1 truncate font-semibold text-gray-900" data-testid="leftover-name">{{ item.name }}</span>
              <span class="tabular whitespace-nowrap text-sm text-gray-500" data-testid="leftover-qty">{{ item.quantity }} {{ item.unit }}</span>
              <span
                v-if="expiryLabel(item, pantry.now)"
                class="whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold"
                :class="toneClass[expiryTone(item, pantry.now)]"
                data-testid="leftover-expiry"
              >
                {{ expiryLabel(item, pantry.now) }}
              </span>
            </label>
          </li>
        </ul>
      </template>

      <button
        type="button"
        data-testid="sous-chef-generate"
        class="btn-primary mt-5 w-full sm:w-auto"
        :disabled="!canGenerate"
        @click="generateFromLeftovers"
      >
        <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 13.8 9l5.7 1.5-5.7 1.6L12 17.5l-1.8-5.4L4.5 10.5 10.2 9z" /><path d="M19 16v4M17 18h4" /></svg>
        Gerar receita
      </button>
    </section>
    <PersonalFiltersToggle />
    </div>

    <GenAIStatus
      :loading="loading"
      :error="error"
      loading-text="O Sous-Chef está a criar uma receita com as tuas sobras…"
      @cancel="cancel"
      @retry="generateFromLeftovers"
    />

    <p v-if="incompleteError" class="mt-4 rounded-xl bg-red-50 px-4 py-3 text-center text-sm font-medium text-red-700" role="alert" data-testid="sous-chef-incomplete">
      {{ incompleteError }}
    </p>
  </div>
</template>
