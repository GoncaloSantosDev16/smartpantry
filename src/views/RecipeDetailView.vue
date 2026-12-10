<script setup>
// US-13: detalhes de uma receita (SCRUM-97) e botão "Guardar" (SCRUM-98).
//   /receitas/:id      receita já guardada, lida do IndexedDB
//   /receitas/preview  receita ainda não guardada (ex.: acabada de gerar pela IA)
// US-15 (SCRUM-43): mostra quantas vezes a receita guardada já foi cozinhada.
// US-14 (SCRUM-42): botão "📁 Coleções" para juntar/tirar a receita de coleções.
// US-18 (SCRUM-152, SCRUM-153): apresenta tempos, doses e passos numerados validados
// com ações Guardar / Cozinhar.
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useRecipesStore } from "@/stores/recipes";
import {
  formatDuration,
  formatQuantity,
  formatTimer,
  totalMinutes,
} from "@/services/recipeModel";
import { mealSummaryRoute } from "@/services/mealSummary";
import { formatTimesCooked, timesCookedCount } from "@/services/timesCooked";
import CookingCarousel from "@/components/CookingCarousel.vue";
import RecipeCollectionsButton from "@/components/RecipeCollectionsButton.vue";

const route = useRoute();
const router = useRouter();
const store = useRecipesStore();

const recipe = ref(null);
const status = ref("loading"); // loading | ready | not-found
const saving = ref(false);
const saveError = ref("");
// SCRUM-145: true enquanto o carrossel (Cook Mode) está aberto
const cooking = ref(false);

const isSaved = computed(() => recipe.value?.id !== undefined);
const total = computed(() => formatDuration(totalMinutes(recipe.value)));
// US-15: contador de vezes cozinhada (só faz sentido em receitas guardadas)
const timesCooked = computed(() => timesCookedCount(recipe.value));

async function loadRecipe() {
  saveError.value = "";
  cooking.value = false;

  if (route.name === "recipe-preview") {
    if (!store.preview) {
      // Sem receita para mostrar (ex.: recarregaram a página): volta ao início
      router.replace("/");
      return;
    }
    recipe.value = store.preview;
    status.value = "ready";
    return;
  }

  status.value = "loading";
  const id = Number(route.params.id);
  const found = Number.isInteger(id) ? await store.getById(id) : null;
  recipe.value = found;
  status.value = found ? "ready" : "not-found";
}

watch(() => route.fullPath, loadRecipe, { immediate: true });

async function save() {
  if (saving.value || isSaved.value) return;
  saving.value = true;
  saveError.value = "";
  try {
    const saved = await store.saveRecipe(recipe.value, {
      source: recipe.value.source,
    });
    recipe.value = saved;
    store.clearPreview();
    // O URL passa a apontar para a receita guardada: sobrevive a recarregar a página
    await router.replace({ name: "recipe-detail", params: { id: saved.id } });
  } catch (error) {
    console.error("Erro ao guardar a receita:", error);
    saveError.value = "Não foi possível guardar a receita. Tenta novamente.";
  } finally {
    saving.value = false;
  }
}

// SCRUM-130: fim da receita -> resumo dos ingredientes consumidos (o Cook Mode usa a mesma rota)
function finishRecipe() {
  router.push(mealSummaryRoute(recipe.value));
}

function goBack() {
  if (window.history.state?.back) router.back();
  else router.push("/");
}
</script>

<template>
  <div class="mx-auto max-w-3xl px-4 pt-5 sm:px-6 md:pt-8" data-testid="recipe-detail">
    <button
      type="button"
      class="back-link mb-5"
      data-testid="recipe-back"
      @click="goBack"
    >
      <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
      Voltar
    </button>

    <p
      v-if="status === 'loading'"
      class="text-gray-500"
      data-testid="recipe-loading"
    >
      A carregar receita…
    </p>

    <div
      v-else-if="status === 'not-found'"
      class="card text-center"
      data-testid="recipe-not-found"
    >
      <p class="mt-0 text-gray-600">Receita não encontrada.</p>
      <RouterLink to="/" class="font-semibold text-green-700"
        >Voltar ao início</RouterLink
      >
    </div>

    <!-- SCRUM-145: o carrossel ocupa o lugar do detalhe; o "Concluir" do último passo
         usa o mesmo finishRecipe (e o mesmo data-testid) que o botão do detalhe. -->
    <CookingCarousel
      v-else-if="cooking"
      :recipe="recipe"
      @close="cooking = false"
      @finish="finishRecipe"
    />

    <article v-else class="card flex flex-col gap-8 sm:!p-8">
      <header class="flex flex-col gap-3">
        <div v-if="recipe.source === 'genai'" class="flex flex-wrap gap-2">
          <span
            class="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-800 ring-1 ring-green-200"
            data-testid="recipe-source-genai"
          >
            <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 13.8 9l5.7 1.5-5.7 1.6L12 17.5l-1.8-5.4L4.5 10.5 10.2 9z" /></svg>
            Gerada pelo Sous-Chef
          </span>
        </div>

        <h1
          class="m-0 font-display text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-gray-900 sm:text-[2.5rem]"
          data-testid="recipe-title"
        >
          {{ recipe.title }}
        </h1>
        <p
          v-if="recipe.description"
          class="m-0 max-w-prose text-[1.0625rem] text-gray-600"
          data-testid="recipe-description"
        >
          {{ recipe.description }}
        </p>

        <ul
          class="m-0 flex list-none flex-wrap gap-2 p-0 text-sm font-medium text-gray-700"
          data-testid="recipe-meta"
        >
          <li
            v-if="recipe.prepTimeMinutes != null"
            class="rounded-lg bg-gray-100 px-3 py-1.5"
            data-testid="recipe-prep-time"
          >
            Preparação: {{ formatDuration(recipe.prepTimeMinutes) }}
          </li>
          <li
            v-if="recipe.cookTimeMinutes != null"
            class="rounded-lg bg-gray-100 px-3 py-1.5"
            data-testid="recipe-cook-time"
          >
            Cozedura: {{ formatDuration(recipe.cookTimeMinutes) }}
          </li>
          <li
            v-if="total"
            class="rounded-lg bg-gray-100 px-3 py-1.5"
            data-testid="recipe-total-time"
          >
            Total: {{ total }}
          </li>
          <li
            v-if="recipe.servings"
            class="rounded-lg bg-gray-100 px-3 py-1.5"
            data-testid="recipe-servings"
          >
            {{ recipe.servings }} {{ recipe.servings === 1 ? "dose" : "doses" }}
          </li>
        </ul>

        <div class="flex flex-col gap-3 border-t border-gray-100 pt-4">
          <div v-if="isSaved" class="flex flex-wrap items-center gap-2">
            <span
              class="inline-flex h-8 items-center gap-1.5 rounded-full bg-green-600 px-3 text-sm font-semibold text-white"
              data-testid="saved-badge"
              >✓ Receita guardada</span
            >
            <span
              class="inline-flex h-8 items-center rounded-full px-3 text-sm font-semibold"
              :class="
                timesCooked > 0
                  ? 'bg-amber-100 text-amber-900'
                  : 'bg-gray-100 text-gray-500'
              "
              data-testid="recipe-times-cooked"
              :data-count="timesCooked"
              >🍳 {{ formatTimesCooked(timesCooked) }}</span
            >
          </div>
          <RecipeCollectionsButton v-if="isSaved" :recipe-id="recipe.id" />
          <button
            v-else
            type="button"
            class="btn-primary self-start"
            data-testid="save-recipe"
            :disabled="saving"
            @click="save"
          >
            {{ saving ? "A guardar…" : "Guardar receita" }}
          </button>
          <p
            v-if="saveError"
            class="m-0 text-sm font-medium text-red-600"
            role="alert"
            data-testid="save-error"
          >
            {{ saveError }}
          </p>
        </div>
      </header>

      <section>
        <h2 class="mb-3 mt-0 text-xl font-bold text-gray-900">Ingredientes</h2>
        <ul class="m-0 grid list-none grid-cols-1 gap-x-6 p-0 sm:grid-cols-2">
          <li
            v-for="(ingredient, index) in recipe.ingredients"
            :key="index"
            class="flex items-baseline gap-2 border-b border-dashed border-gray-200 py-2.5"
            data-testid="recipe-ingredient"
          >
            <span
              v-if="formatQuantity(ingredient)"
              class="tabular min-w-[4.5rem] font-semibold text-green-700"
              data-testid="recipe-ingredient-qty"
            >
              {{ formatQuantity(ingredient) }}
            </span>
            <span class="text-gray-800" data-testid="recipe-ingredient-name">{{ ingredient.name }}</span>
          </li>
        </ul>
      </section>

      <section>
        <div class="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 class="m-0 text-xl font-bold text-gray-900">Passos</h2>
          <button
            v-if="recipe.steps.length > 0"
            type="button"
            class="btn-primary h-11 text-[0.9375rem]"
            data-testid="start-cooking"
            @click="cooking = true"
          >
            <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.9l10.2-6.5a1 1 0 0 0 0-1.7L9.5 4.6A1 1 0 0 0 8 5.5z" /></svg>
            Começar a cozinhar
          </button>
        </div>
        <p
          v-if="recipe.steps.length === 0"
          class="m-0 text-gray-500"
          data-testid="recipe-no-steps"
        >
          Esta receita não tem passos.
        </p>
        <ol v-else class="m-0 flex list-none flex-col gap-2 p-0">
          <li
            v-for="(step, index) in recipe.steps"
            :key="index"
            class="flex flex-col gap-1.5 rounded-2xl bg-gray-50 px-4 py-3.5 sm:flex-row sm:items-baseline sm:gap-4"
            data-testid="recipe-step"
          >
            <span
              class="shrink-0 font-display text-sm font-bold text-green-700 sm:w-16"
              data-testid="recipe-step-number"
            >Passo {{ index + 1 }}</span>
            <div class="flex-1 leading-relaxed text-gray-800">
              <span data-testid="recipe-step-text">{{ step.text }}</span>
              <span
                v-if="step.timerSeconds"
                class="ml-2 inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-amber-100 px-2 py-0.5 align-[1px] text-xs font-semibold text-amber-900"
                data-testid="recipe-step-timer"
              >
                ⏱ {{ formatTimer(step.timerSeconds) }}
              </span>
            </div>
          </li>
        </ol>
      </section>

      <footer class="border-t border-gray-100 pt-6">
        <button
          type="button"
          class="btn-secondary w-full"
          data-testid="finish-recipe"
          @click="finishRecipe"
        >
          <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
          Concluir receita
        </button>
      </footer>
    </article>
  </div>
</template>
