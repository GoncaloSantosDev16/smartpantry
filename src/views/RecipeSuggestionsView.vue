<script setup>
// US-09 — Pesquisar receitas com base na despensa (Spoonacular).
//   SCRUM-116: lista de ingredientes da despensa -> buildPantryIngredientList
//   SCRUM-117: pesquisa no Spoonacular            -> discoverRecipes
//   SCRUM-118: resultados em grelha               -> toRecipeCards + RecipeCard
//   SCRUM-128: o "+" de um ingrediente em falta põe-no na despensa -> addToPantry
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import { db } from "@/db";
import { useProfilesStore } from "@/stores/profiles";
import { usePantryStore } from "@/stores/pantry";
import { useRecipesStore } from "@/stores/recipes";
import { useRecipeGenerator } from "@/composables/useRecipeGenerator";
import { discoverRecipes } from "@/services/recipeDiscovery";
import { buildPantryIngredientList } from "@/services/pantryIngredients";
import { toRecipeCards } from "@/services/recipeCards";
import { toPantryItem } from "@/services/recipePantry";
import GenAIStatus from "@/components/GenAIStatus.vue";
import RecipeCard from "@/components/RecipeCard.vue";
import PersonalFiltersToggle from "@/components/PersonalFiltersToggle.vue";
import ShoppingListButton from "@/components/ShoppingListButton.vue";
import ShoppingListDrawer from "@/components/ShoppingListDrawer.vue";

const profiles = useProfilesStore();
const pantryStore = usePantryStore();
const savedRecipes = useRecipesStore();

// US-13: guardar uma receita sugerida nas receitas guardadas.
const savingRecipeIds = ref([]);
const saveError = ref("");
const recipesStore = useRecipesStore();

const pantry = ref([]);
const pantryLoaded = ref(false);
const pantryError = ref(false);

// SCRUM-128: ingredientes (nomes do Spoonacular) postos na despensa depois da pesquisa.
const addedToPantry = ref([]);
const addingToPantry = new Set();
const pantryAddError = ref("");
const isShoppingListOpen = ref(false);

// O composable só gere loading/erro/cancelamento; a resposta fica em `result`.
const {
  loading,
  error,
  recipe: result,
  generate,
  cancel,
} = useRecipeGenerator(async (input, options) => {
  const response = await discoverRecipes(input, options);
  return response.status === "ok"
    ? { status: "ok", recipe: response }
    : response;
});

const cards = computed(() =>
  result.value
    ? toRecipeCards(result.value.recipes, [
        ...result.value.pantryNames,
        ...addedToPantry.value,
      ])
    : [],
);
const noResults = computed(
  () => !loading.value && result.value !== null && cards.value.length === 0,
);
const canSearch = computed(() => pantry.value.length > 0 && !loading.value);

async function readPantry() {
  pantry.value = buildPantryIngredientList(await db.pantryItems.toArray());
}

onMounted(async () => {
  // Para os cartões das receitas já guardadas mostrarem "Guardada".
  savedRecipes.load({ forcar: true });
  try {
    await readPantry();
  } catch (err) {
    pantryError.value = true;
    console.error("Erro ao carregar a despensa:", err);
  } finally {
    pantryLoaded.value = true;
  }
});

onBeforeUnmount(cancel);

// SCRUM-128 — Guarda o ingrediente na despensa (pela store, para o dashboard ficar
// atualizado) e marca-o como "tens" em todos os cartões, sem nova pesquisa.
async function addToPantry(ingredient) {
  const item = toPantryItem(ingredient?.name);
  if (!item || addingToPantry.has(ingredient.name)) return;
  addingToPantry.add(ingredient.name);
  pantryAddError.value = "";
  try {
    await pantryStore.addItem(item);
    addedToPantry.value.push(ingredient.name);
    await readPantry();
  } catch (err) {
    console.error("Erro ao adicionar à despensa:", err);
    pantryAddError.value = `Não foi possível adicionar ${item.name} à despensa.`;
  } finally {
    addingToPantry.delete(ingredient.name);
  }
}

// Receitas do Spoonacular já guardadas (mesma origem e mesmo id).
const savedSpoonacularIds = computed(
  () =>
    new Set(
      savedRecipes.recipes
        .filter((r) => r.source === "spoonacular")
        .map((r) => r.externalId),
    ),
);
const isRecipeSaved = (card) => savedSpoonacularIds.value.has(card.id);
const isRecipeSaving = (card) => savingRecipeIds.value.includes(card.id);

// Guarda a receita original do Spoonacular (com as quantidades numéricas), não o cartão.
async function saveRecipe(card) {
  const raw = result.value?.recipes?.find((r) => r.id === card.id);
  if (!raw || isRecipeSaved(card) || isRecipeSaving(card)) return;
  savingRecipeIds.value.push(card.id);
  saveError.value = "";
  try {
    await savedRecipes.saveRecipe(raw, { source: "spoonacular" });
  } catch (err) {
    console.error("Erro ao guardar a receita:", err);
    saveError.value = `Não foi possível guardar «${card.title}».`;
  } finally {
    savingRecipeIds.value = savingRecipeIds.value.filter((id) => id !== card.id);
  }
}

function search() {
  if (!canSearch.value) return;
  // US-11: restrições do perfil ativo, vazias se os filtros estiverem desligados.
  generate({
    ingredients: pantry.value,
    profile: profiles.activeRequestProfile,
  });
}
</script>

<template>
  <div
    class="mx-auto max-w-5xl px-4 pt-5 text-gray-800 sm:px-6 md:pt-8"
    data-testid="recipes-view"
  >
    <header class="mb-6 flex items-start justify-between gap-4 md:mb-8">
      <div class="min-w-0">
        <h1 class="page-title">Receitas com a tua despensa</h1>
        <p v-if="profiles.activeProfile" class="page-subtitle">
          Perfil: {{ profiles.activeProfile.name }}
        </p>
      </div>

      <ShoppingListButton class="shrink-0" @open="isShoppingListOpen = true" />
    </header>

    <ShoppingListDrawer v-model:open="isShoppingListOpen" />

    <div class="mb-8 grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-start">
    <section class="card md:order-first">
      <div class="mb-4 flex items-baseline justify-between gap-3">
        <h2 class="m-0 text-xl font-bold text-gray-900">Na despensa</h2>
        <span v-if="pantry.length" class="tabular text-sm font-medium text-gray-500">
          {{ pantry.length }} {{ pantry.length === 1 ? 'ingrediente' : 'ingredientes' }}
        </span>
      </div>

      <p v-if="pantryError" class="m-0 text-red-600" role="alert">
        Não foi possível ler a despensa.
      </p>

      <p
        v-else-if="pantryLoaded && pantry.length === 0"
        data-testid="recipes-empty-pantry"
        class="m-0 text-gray-500"
      >
        A tua despensa está vazia. Adiciona produtos para procurar receitas.
      </p>

      <ul v-else class="m-0 flex list-none flex-wrap gap-1.5 p-0">
        <li
          v-for="item in pantry"
          :key="`${item.name}|${item.unit}`"
          data-testid="pantry-ingredient"
          class="rounded-lg bg-gray-100 px-2.5 py-1 text-sm text-gray-800"
        >
          {{ item.name }}
          <span class="ml-0.5 text-gray-500">{{ item.quantity }} {{ item.unit }}</span>
        </li>
      </ul>

      <button
        type="button"
        data-testid="recipes-search"
        class="btn-primary mt-5 w-full sm:w-auto"
        :disabled="!canSearch"
        @click="search"
      >
        <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></svg>
        Procurar receitas
      </button>
    </section>
    <PersonalFiltersToggle />
    </div>

    <GenAIStatus
      :loading="loading"
      :error="error"
      loading-text="A procurar receitas com a tua despensa…"
      @cancel="cancel"
      @retry="search"
    />

    <p
      v-if="noResults"
      data-testid="recipes-no-results"
      class="rounded-2xl border-2 border-dashed border-gray-200 px-6 py-10 text-center text-gray-500"
    >
      Não foram encontradas receitas com estes ingredientes.
    </p>

    <p
      v-if="pantryAddError"
      data-testid="recipes-pantry-add-error"
      class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
      role="alert"
    >
      {{ pantryAddError }}
    </p>

    <p
      v-if="saveError"
      data-testid="recipes-save-error"
      class="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
      role="alert"
    >
      {{ saveError }}
    </p>

    <section
      v-if="!loading && cards.length > 0"
      data-testid="recipes-grid"
      class="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
    >
      <RecipeCard
        v-for="card in cards"
        :key="card.id"
        :card="card"
        :saved="isRecipeSaved(card)"
        :saving="isRecipeSaving(card)"
        @add-to-pantry="addToPantry"
        @save="saveRecipe"
      />
    </section>
  </div>
</template>
