<script setup>
// US-21 — Resumo de ingredientes consumidos (SCRUM-129), aberto no fim da receita (SCRUM-130).
//   /receitas/:id/resumo       receita guardada
//   /receitas/preview/resumo   receita ainda não guardada (ex.: gerada pela IA)
// O utilizador confirma ou ajusta o que gastou; ao confirmar, a despensa é descontada.
// US-22 — Mostrar alterações na despensa (SCRUM-135) e opção "Saltar" (SCRUM-136).
// US-23 — Guardar receita opcionalmente (SCRUM-164) e incrementar contador ao concluir (SCRUM-165).
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePantryStore } from '@/stores/pantry'
import { useRecipesStore } from '@/stores/recipes'
import { formatQuantity } from '@/services/recipeModel'
import { countCooked, saveRecipeOnFinish } from '@/services/mealCompletion'
import {
  buildConsumptionSummary,
  describeConsumption,
  formatAmount,
  planConsumption,
  validateConsumedLine,
} from '@/services/mealSummary'

const route = useRoute()
const router = useRouter()
const pantry = usePantryStore()
const recipes = useRecipesStore()

const recipe = ref(null)
const status = ref('loading') // loading | ready | not-found | done | skipped
const lines = ref([])
const notInPantry = ref([])
const saving = ref(false)
const saveError = ref('')
const changes = ref([]) // US-22: o que mudou na despensa depois de confirmar

// US-23: ao concluir, guardar a receita (se ainda não estiver) e contar mais uma vez cozinhada
const saveOnFinish = ref(true)
const stockUpdated = ref(false)
const cookedCounted = ref(false)
const savedNow = ref(false)
const timesCooked = ref(null)
const isUnsaved = computed(() => recipe.value?.id === undefined)

const errors = computed(() => Object.fromEntries(lines.value.map((l) => [l.key, validateConsumedLine(l)])))
const hasErrors = computed(() => Object.values(errors.value).some(Boolean))
const usedCount = computed(() => lines.value.filter((l) => l.included).length)
const canConfirm = computed(() => !saving.value && !hasErrors.value && lines.value.length > 0)

async function load() {
  status.value = 'loading'
  saveError.value = ''
  changes.value = []
  saveOnFinish.value = true
  stockUpdated.value = false
  cookedCounted.value = false
  savedNow.value = false
  timesCooked.value = null

  let found = null
  if (route.name === 'meal-summary-preview') {
    found = recipes.preview
  } else {
    const id = Number(route.params.id)
    found = Number.isInteger(id) && id > 0 ? await recipes.getById(id) : null
  }
  if (!found) {
    status.value = 'not-found'
    return
  }

  await pantry.load({ forcar: true })
  const summary = buildConsumptionSummary(found, pantry.items)
  recipe.value = found
  lines.value = summary.lines.map((l) => ({ ...l, quantity: formatAmount(l.quantity) }))
  notInPantry.value = summary.notInPantry
  status.value = 'ready'
}

watch(() => route.fullPath, load, { immediate: true })

async function confirm() {
  if (!canConfirm.value) return
  saving.value = true
  saveError.value = ''
  try {
    // 1) Guardar a receita primeiro: se algo falhar a seguir, "tentar novamente" não a duplica.
    const finished = await saveRecipeOnFinish(recipes, recipe.value, { save: saveOnFinish.value })
    recipe.value = finished.recipe
    savedNow.value = savedNow.value || finished.savedNow

    // 2) Descontar a despensa (uma só vez, mesmo que se tente novamente).
    if (!stockUpdated.value) {
      const operations = planConsumption(lines.value, pantry.items)
      changes.value = describeConsumption(operations, pantry.items)
      await pantry.consumeItems(operations)
      stockUpdated.value = true
    }

    // 3) Contar mais uma vez cozinhada (uma só vez, apenas em receitas guardadas).
    if (!cookedCounted.value) {
      timesCooked.value = await countCooked(recipes, recipe.value)
      cookedCounted.value = true
    }

    status.value = 'done'
  } catch (error) {
    console.error('Erro ao atualizar a despensa:', error)
    saveError.value = 'Não foi possível atualizar a despensa. Tenta novamente.'
  } finally {
    saving.value = false
  }
}

// US-22 / SCRUM-136 + US-23 — "Saltar": conclui a refeição sem mexer na despensa,
// mas guarda a receita (se o utilizador quiser) e incrementa o contador de vezes cozinhada.
async function skip() {
  if (saving.value) return
  saving.value = true
  saveError.value = ''
  try {
    const finished = await saveRecipeOnFinish(recipes, recipe.value, { save: saveOnFinish.value })
    recipe.value = finished.recipe
    savedNow.value = savedNow.value || finished.savedNow

    if (!cookedCounted.value) {
      timesCooked.value = await countCooked(recipes, recipe.value)
      cookedCounted.value = true
    }

    status.value = 'skipped'
  } catch (error) {
    console.error('Erro ao concluir a refeição:', error)
    saveError.value = 'Não foi possível concluir a refeição. Tenta novamente.'
  } finally {
    saving.value = false
  }
}

function goBack() {
  if (window.history.state?.back) router.back()
  else router.push('/')
}

const recipeHint = (line) => line.recipeIngredients.map((i) => [formatQuantity(i), i.name].filter(Boolean).join(' ')).join(' + ')
</script>

<template>
  <div class="mx-auto max-w-2xl px-4 pt-5 sm:px-6 md:pt-8" data-testid="meal-summary">
    <button
      v-if="status !== 'done' && status !== 'skipped'"
      type="button"
      class="back-link mb-5"
      data-testid="meal-summary-back"
      @click="goBack"
    >
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      Voltar à receita
    </button>

    <p v-if="status === 'loading'" class="text-gray-500">A preparar o resumo…</p>

    <div v-else-if="status === 'not-found'" class="card text-center" data-testid="meal-summary-not-found">
      <p class="mt-0 text-gray-600">Receita não encontrada.</p>
      <RouterLink to="/" class="font-semibold text-green-700">Voltar ao início</RouterLink>
    </div>

    <div v-else-if="status === 'done'" class="card flex flex-col items-center gap-3 py-10 text-center" data-testid="meal-summary-done" role="status">
      <span class="flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-green-700" aria-hidden="true">
        <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      </span>
      <h1 class="page-title mt-2">Despensa atualizada</h1>
      <p class="m-0 text-gray-500">Descontámos os ingredientes que usaste em «{{ recipe.title }}».</p>
      <p v-if="savedNow" class="m-0 font-semibold text-green-700" data-testid="meal-summary-saved">
        ✓ Receita guardada nas receitas guardadas
      </p>
      <p v-if="timesCooked !== null" class="m-0 text-sm text-gray-500" data-testid="meal-summary-times">
        {{ timesCooked === 1 ? 'Cozinhaste esta receita 1 vez.' : `Cozinhaste esta receita ${timesCooked} vezes.` }}
      </p>
      <ul v-if="changes.length" class="m-0 my-3 flex w-full list-none flex-col gap-1.5 p-0 text-left text-sm" data-testid="stock-changes">
        <li
          v-for="change in changes"
          :key="change.name + change.unit"
          class="flex justify-between gap-2 rounded-xl bg-gray-50 px-4 py-2.5"
          data-testid="stock-change"
          :data-name="change.name"
          :data-removed="String(change.removed)"
        >
          <span class="font-semibold text-gray-800">{{ change.name }}</span>
          <span v-if="change.removed" class="font-medium text-red-600">acabou, removido</span>
          <span v-else class="tabular text-gray-600">
            {{ formatAmount(change.before) }} → <strong>{{ formatAmount(change.after) }}</strong> {{ change.unit }}
          </span>
        </li>
      </ul>
      <RouterLink
        v-if="recipe.id !== undefined"
        :to="{ name: 'recipe-detail', params: { id: recipe.id } }"
        class="font-semibold text-green-700"
        data-testid="meal-summary-open-recipe"
      >
        Ver receita guardada
      </RouterLink>
      <RouterLink to="/" class="btn-primary mt-1 no-underline" data-testid="meal-summary-home">Ver despensa</RouterLink>
    </div>

    <div v-else-if="status === 'skipped'" class="card flex flex-col items-center gap-3 py-10 text-center" data-testid="meal-summary-skipped" role="status">
      <span class="flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-800" aria-hidden="true">
        <svg class="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5h16v5.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" /><path d="M2.5 10.5h19" /><path d="M9 7c0-1.2 1-1.6 1-2.8M14 7c0-1.2 1-1.6 1-2.8" /></svg>
      </span>
      <h1 class="page-title mt-2">Bom apetite!</h1>
      <p class="m-0 text-gray-500">A despensa não foi alterada.</p>
      <p v-if="savedNow" class="m-0 font-semibold text-green-700" data-testid="meal-summary-saved">
        ✓ Receita guardada nas receitas guardadas
      </p>
      <p v-if="timesCooked !== null" class="m-0 text-sm text-gray-500" data-testid="meal-summary-times">
        {{ timesCooked === 1 ? 'Cozinhaste esta receita 1 vez.' : `Cozinhaste esta receita ${timesCooked} vezes.` }}
      </p>
      <RouterLink
        v-if="recipe.id !== undefined"
        :to="{ name: 'recipe-detail', params: { id: recipe.id } }"
        class="font-semibold text-green-700"
        data-testid="meal-summary-open-recipe"
      >
        Ver receita guardada
      </RouterLink>
      <RouterLink to="/" class="btn-primary mt-1 no-underline" data-testid="meal-summary-home">Ver despensa</RouterLink>
    </div>

    <article v-else class="card flex flex-col gap-6">
      <header class="flex flex-col gap-2">
        <p class="m-0 text-sm font-semibold text-green-700">Refeição concluída</p>
        <h1 class="m-0 font-display text-[1.75rem] font-bold leading-tight tracking-[-0.03em] text-gray-900 sm:text-3xl" data-testid="meal-summary-title">{{ recipe.title }}</h1>
        <p class="m-0 text-gray-600">Confirma ou ajusta o que gastaste. Vamos descontar da despensa.</p>
      </header>

      <p v-if="lines.length === 0" class="m-0 rounded-xl bg-gray-50 px-4 py-3 text-gray-500" data-testid="meal-summary-empty">
        Nenhum ingrediente desta receita está na despensa.
      </p>

      <ul v-else class="m-0 flex list-none flex-col gap-2 p-0">
        <li
          v-for="line in lines"
          :key="line.key"
          class="flex flex-col gap-2 rounded-2xl border px-4 py-3 transition-colors"
          :class="line.included ? 'border-gray-200 bg-surface' : 'border-dashed border-gray-300 bg-gray-50 opacity-60'"
          data-testid="consumed-item"
          :data-name="line.name"
          :data-included="String(line.included)"
        >
          <div class="flex items-center gap-3">
            <input
              :id="`used-${line.key}`"
              v-model="line.included"
              type="checkbox"
              class="!h-5 !w-5 shrink-0 cursor-pointer"
              data-testid="consumed-item-toggle"
              :aria-label="`Usei ${line.name}`"
            />
            <label :for="`used-${line.key}`" class="flex min-w-0 flex-1 cursor-pointer flex-col">
              <span class="font-semibold text-gray-900" data-testid="consumed-item-name">{{ line.name }}</span>
              <span class="text-xs text-gray-500" data-testid="consumed-item-recipe">
                Receita: {{ recipeHint(line) }}
              </span>
            </label>
            <div class="flex items-center gap-2">
              <input
                v-model="line.quantity"
                type="text"
                inputmode="decimal"
                class="tabular w-20 px-2! py-1.5! text-right"
                :class="{ 'has-error': errors[line.key] }"
                :disabled="!line.included"
                data-testid="consumed-item-qty"
                :aria-label="`Quantidade usada de ${line.name}`"
                :aria-invalid="Boolean(errors[line.key])"
              />
              <span class="w-6 text-sm text-gray-600" data-testid="consumed-item-unit">{{ line.unit }}</span>
            </div>
          </div>
          <div class="flex justify-between gap-2 pl-8 text-xs">
            <span class="text-gray-500" data-testid="consumed-item-available">
              Na despensa: {{ formatAmount(line.available) }} {{ line.unit }}
            </span>
            <span v-if="errors[line.key]" class="font-medium text-red-600" role="alert" data-testid="consumed-item-error">
              {{ errors[line.key] }}
            </span>
          </div>
        </li>
      </ul>

      <section v-if="notInPantry.length" data-testid="not-in-pantry">
        <h2 class="mb-2 mt-0 font-sans text-sm font-semibold tracking-normal text-gray-600">Não estavam na despensa</h2>
        <ul class="m-0 flex list-none flex-wrap gap-2 p-0">
          <li
            v-for="(ingredient, index) in notInPantry"
            :key="index"
            class="rounded-lg border border-dashed border-gray-300 px-3 py-1 text-sm text-gray-500"
            data-testid="not-in-pantry-item"
            :data-name="ingredient.name"
          >
            {{ ingredient.name }}
          </li>
        </ul>
      </section>

      <footer class="flex flex-col gap-2 border-t border-gray-100 pt-5">
        <label
          v-if="isUnsaved"
          class="mb-2 flex cursor-pointer items-center gap-3 rounded-xl bg-gray-50 px-4 py-3 text-sm font-medium text-gray-700"
          data-testid="save-on-finish-option"
        >
          <input
            v-model="saveOnFinish"
            type="checkbox"
            class="!h-5 !w-5 shrink-0 cursor-pointer"
            data-testid="save-on-finish"
          />
          Guardar esta receita nas receitas guardadas
        </label>
        <button
          type="button"
          class="btn-primary"
          data-testid="meal-summary-confirm"
          :disabled="!canConfirm"
          @click="confirm"
        >
          {{ saving ? 'A atualizar…' : `Confirmar e descontar (${usedCount})` }}
        </button>
        <button
          type="button"
          class="btn-secondary disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="meal-summary-skip"
          :disabled="saving"
          @click="skip"
        >
          Saltar, sem mexer na despensa
        </button>
        <p v-if="saveError" class="m-0 text-sm font-medium text-red-600" role="alert" data-testid="meal-summary-error">
          {{ saveError }}
        </p>
      </footer>
    </article>
  </div>
</template>
