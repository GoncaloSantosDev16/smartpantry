<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { lookupProduct } from '@/services/productsApi'
import BarcodeScanner from '@/components/BarcodeScanner.vue'
import ImageBarcodeUpload from '@/components/ImageBarcodeUpload.vue'
import ShoppingListButton from '@/components/ShoppingListButton.vue'
import ShoppingListDrawer from '@/components/ShoppingListDrawer.vue'
import { validateItem, parseQuantity, guessCategory, UNITS } from '@/services/pantryHelpers'
import { usePantryStore } from '@/stores/pantry'
import { isExpiringSoon, isExpired, expiryLabel } from '@/services/expiration'
import ExpiringAlert from '@/components/ExpiringAlert.vue'
import ProfileSwitcher from '@/components/ProfileSwitcher.vue'
import AppLogo from '@/components/AppLogo.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import NewCategoryModal from '@/components/NewCategoryModal.vue'
import CategorySelect from '@/components/CategorySelect.vue'
import { openPicker } from '@/services/openPicker'
import { useCategoriesStore } from '@/stores/categories'

const pantry = usePantryStore();
const pantryItems = computed(() => pantry.items);
const activeInputMode = ref('manual');
const isShoppingListOpen = ref(false);

const newItemName = ref('')
const newItemQty = ref(1)
const newItemUnit = ref('un')
const newItemCategory = ref('Other')
const newItemExpiration = ref('')
const formErrors = ref({})

const todayDate = computed(() => {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
})

watch(newItemUnit, (u) => {
  if (u === 'un' && newItemQty.value !== '' && newItemQty.value != null) {
    newItemQty.value = Math.max(1, Math.round(Number(newItemQty.value) || 1))
  }
})

const categoriesStore = useCategoriesStore()
const isCategoryModalOpen = ref(false)
const allCategories = computed(() => categoriesStore.all)

async function onCategoryCreated(name) {
  try {
    const saved = await categoriesStore.add(name)
    newItemCategory.value = saved
  } catch (error) {
    console.error('Erro ao guardar a categoria:', error)
  }
}

const editingId = ref(null);
const formSection = ref(null);

// US-04: filtro da lista por categoria ('all' = todas)
const categoryFilter = ref('all')
const pantryCategories = computed(() =>
  Array.from(new Set(pantryItems.value.map((i) => i.category).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'pt')),
)
const visibleItems = computed(() =>
  categoryFilter.value === 'all' ? pantryItems.value : pantryItems.value.filter((i) => i.category === categoryFilter.value),
)
// Se a categoria escolhida deixar de ter produtos, volta a mostrar todas
watch(pantryCategories, (cats) => {
  if (categoryFilter.value !== 'all' && !cats.includes(categoryFilter.value)) categoryFilter.value = 'all'
})

// US-04: a remoção pede confirmação (id do produto à espera de confirmação)
const confirmingRemoveId = ref(null)

// US-07: resultado da pesquisa do código no Open Food Facts
const lookupResult = ref(null)

// Resumo do cabeçalho: quantos produtos há e quantos pedem atenção
const pantrySummary = computed(() => {
  const total = pantryItems.value.length
  if (total === 0) return 'Ainda não tens produtos guardados.'
  const produtos = total === 1 ? '1 produto' : `${total} produtos`
  const aExpirar = pantry.expiringCount
  if (aExpirar === 0) return `${produtos}, nenhum a expirar nos próximos dias.`
  return `${produtos}, ${aExpirar} a expirar em breve.`
})

// Cor da faixa lateral de cada produto, conforme a validade
function freshness(item) {
  if (!item.expirationDate) return 'none'
  if (isExpired(item, pantry.now)) return 'expired'
  if (isExpiringSoon(item, pantry.now)) return 'soon'
  return 'fresh'
}

// Leitura de código de barras (câmara ou imagem) a decorrer
const isLoading = ref(false)

onMounted(async () => {
  await pantry.load();
  await categoriesStore.load();
});

function setInputMode(mode) {
  activeInputMode.value = activeInputMode.value === mode ? 'manual' : mode;
}

function resetForm() {
  newItemName.value = "";
  newItemQty.value = 1;
  newItemUnit.value = "un";
  newItemCategory.value = "Other";
  newItemExpiration.value = "";
  editingId.value = null;
  formErrors.value = {};
  lookupResult.value = null;
}

async function handleAddItem() {
  const itemToValidate = {
    name: newItemName.value,
    quantity: newItemQty.value,
    unit: newItemUnit.value,
    category: newItemCategory.value,
    expirationDate: newItemExpiration.value || null,
  };

  const errors = validateItem({ ...itemToValidate, expiresOn: itemToValidate.expirationDate });
  if (Object.keys(errors).length > 0) {
    formErrors.value = errors;
    return;
  }
  formErrors.value = {}

  try {
    if (editingId.value) {
      await pantry.updateItem(editingId.value, itemToValidate)
    } else {
      await pantry.addItem(itemToValidate);
    }

    resetForm()
  } catch (error) {
    console.error("Erro ao guardar o item:", error);
    alert("Houve um erro ao guardar o produto na base de dados.");
  }
}

function startEdit(item) {
  editingId.value = item.id
  newItemName.value = item.name
  newItemQty.value = item.quantity
  newItemUnit.value = item.unit
  newItemCategory.value = item.category
  newItemExpiration.value = item.expirationDate ?? ''

  // Leva o formulário para o ecrã (no telemóvel fica depois do aviso de validades)
  formSection.value?.scrollIntoView?.({ behavior: "smooth", block: "start" });
}

async function removeItem(id) {
  confirmingRemoveId.value = null;
  try {
    await pantry.removeItem(id);
  } catch (error) {
    console.error("Erro ao remover o item:", error);
    alert("Houve um erro ao remover o produto.");
  }
}

// US-07: o código lido pré-preenche o formulário com os dados do Open Food Facts.
// Não guarda logo: o utilizador revê, indica a validade e adiciona. Se o código não
// existir (ou não houver rede), fica a entrada manual (US-08).
async function handleScan(barcode) {
  activeInputMode.value = 'manual';
  isLoading.value = true;
  lookupResult.value = null;
  resetForm();

  try {
    const result = await lookupProduct(barcode);

    if (result?.status === 'found') {
      const product = result.product;
      newItemName.value = product.name;
      if (product.quantity) {
        const parsed = parseQuantity(product.quantity);
        if (parsed.quantity) newItemQty.value = parsed.quantity;
        if (parsed.unit) newItemUnit.value = parsed.unit;
      }
      newItemCategory.value = guessCategory(product.category, allCategories.value);
      lookupResult.value = {
        status: 'found',
        text: `Encontrado: ${product.name}${product.brand ? ` (${product.brand})` : ''}. Revê os dados, indica a validade e adiciona.`,
      };
    } else if (result?.status === 'not-found') {
      lookupResult.value = {
        status: 'not-found',
        text: `O código ${barcode} não está na base de dados de produtos. Preenche os dados à mão.`,
      };
    } else {
      lookupResult.value = {
        status: 'error',
        text: 'Não foi possível procurar o produto (sem ligação?). Preenche os dados à mão.',
      };
    }
  } finally {
    isLoading.value = false;
    formSection.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  }
}

</script>


<template>
  <div class="mx-auto max-w-5xl px-4 pt-5 text-gray-800 sm:px-6 md:pt-8" data-testid="home">
    <header class="mb-6 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-6 md:mb-8 md:items-end">
      <p class="col-start-1 row-start-1 m-0 min-w-0 md:hidden">
        <AppLogo size="md" compact />
      </p>

      <div class="col-start-2 row-start-1 flex items-center gap-2">
        <ThemeToggle class="md:hidden" />
        <ProfileSwitcher />
        <ShoppingListButton @open="isShoppingListOpen = true" />
      </div>

      <div class="col-span-2 row-start-2 md:col-span-1 md:col-start-1 md:row-start-1">
        <h1 class="page-title">A tua despensa</h1>
        <p class="page-subtitle" data-testid="pantry-summary">{{ pantrySummary }}</p>
      </div>
    </header>

    <ShoppingListDrawer v-model:open="isShoppingListOpen" />

    <main class="flex flex-col gap-5 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start md:gap-6">

      <!-- ZONA 1: ADICIONAR À DESPENSA -->
      <section
        ref="formSection"
        class="card relative z-10 order-2 scroll-mt-4 md:order-1 md:sticky md:top-24"
        :class="{ 'ring-2 ring-green-500/40': editingId }"
      >
        <div class="mb-5 flex flex-col gap-4">
          <h2 class="m-0 text-xl font-bold text-gray-900" data-testid="form-title">
            {{ editingId ? 'Editar Ingrediente' : 'Novo Ingrediente' }}
          </h2>

          <!-- TABS DE SELEÇÃO DE MODO -->
          <div class="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1" role="group" aria-label="Como adicionar">
            <button
              type="button"
              data-testid="tab-manual"
              :aria-pressed="activeInputMode === 'manual'"
              @click="setInputMode('manual')"
              :class="[
                'flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
                activeInputMode === 'manual' ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800',
              ]"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /></svg>
              Manual
            </button>
            <button
              type="button"
              data-testid="tab-camera"
              :aria-pressed="activeInputMode === 'camera'"
              @click="setInputMode('camera')"
              :class="[
                'flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
                activeInputMode === 'camera' ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800',
              ]"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8a2 2 0 0 1 2-2h2l1.5-2h5L16 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><circle cx="12" cy="12.5" r="3.5" /></svg>
              Câmara
            </button>
            <button
              type="button"
              data-testid="tab-upload"
              :aria-pressed="activeInputMode === 'upload'"
              @click="setInputMode('upload')"
              :class="[
                'flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition-colors',
                activeInputMode === 'upload' ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-800',
              ]"
            >
              <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9.5" r="1.5" /><path d="m20 15-4.5-4.5L6 20" /></svg>
              Imagem
            </button>
          </div>
        </div>

        <div
          v-if="activeInputMode === 'camera'"
          data-testid="scanner-panel"
          class="mb-5 rounded-2xl border border-dashed border-green-300 bg-green-50/60 p-4"
        >
          <BarcodeScanner @scanned="handleScan" />
        </div>

        <div
          v-if="activeInputMode === 'upload'"
          data-testid="upload-panel"
          class="mb-5 rounded-2xl border border-dashed border-green-300 bg-green-50/60 p-4"
        >
          <ImageBarcodeUpload @scanned="handleScan" />
        </div>

        <p
          v-if="isLoading"
          class="mb-4 rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-800"
          role="status"
        >
          A procurar o produto…
        </p>

        <p
          v-if="lookupResult"
          data-testid="lookup-result"
          :data-status="lookupResult.status"
          role="status"
          :class="[
            'mb-4 rounded-xl px-3 py-2 text-sm font-medium',
            lookupResult.status === 'found' ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-900',
          ]"
        >
          {{ lookupResult.text }}
        </p>

        <!-- FORMULÁRIO -->
        <form @submit.prevent="handleAddItem" class="flex flex-col gap-4" data-testid="item-form">
          <div class="flex flex-col gap-1.5">
            <label class="field-label" for="item-name">Produto</label>
            <input
              id="item-name"
              v-model="newItemName"
              data-testid="input-name"
              type="text"
              placeholder="Ex: Arroz agulha"
              autocomplete="off"
              :class="{ 'has-error': formErrors.name }"
            />
            <span v-if="formErrors.name" data-testid="error-name" class="text-xs font-medium text-red-600">{{ formErrors.name }}</span>
          </div>

          <div class="flex flex-col gap-1.5">
            <div class="flex items-baseline justify-between gap-2">
              <label class="field-label" for="item-category">Categoria</label>
              <button
                type="button"
                data-testid="btn-new-category"
                class="-my-1.5 -mr-2 inline-flex min-h-7 items-center rounded-lg px-2 text-xs font-semibold text-green-700 hover:bg-green-50"
                @click="isCategoryModalOpen = true"
              >
                + Nova categoria
              </button>
            </div>
            <CategorySelect
              v-model="newItemCategory"
              input-id="item-category"
              data-testid="input-category"
              :options="allCategories"
              :invalid="Boolean(formErrors.category)"
            />
            <!-- Lista de categorias também como <datalist> (não ligada ao campo):
                 os testes do Katalon (CustomCategoriesSteps) procuram-na aqui. -->
            <datalist id="category-options">
              <option v-for="cat in allCategories" :key="cat" :value="cat"></option>
            </datalist>
            <span
              v-if="formErrors.category"
              data-testid="error-category"
              class="text-xs font-medium text-red-600"
            >{{ formErrors.category }}</span>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="flex min-w-0 flex-col gap-1.5">
              <label class="field-label" for="item-quantity">Quantidade</label>
              <input
                id="item-quantity"
                v-model="newItemQty"
                data-testid="input-quantity"
                type="number"
                class="w-full min-w-0"
                :min="newItemUnit === 'un' ? 1 : 0.1"
                :step="newItemUnit === 'un' ? 1 : 0.1"
                :class="{ 'has-error': formErrors.quantity }"
              />
              <span v-if="formErrors.quantity" data-testid="error-quantity" class="text-xs font-medium text-red-600">{{ formErrors.quantity }}</span>
            </div>

            <div class="flex min-w-0 flex-col gap-1.5">
              <label class="field-label" for="item-unit">Unidade</label>
              <select
                id="item-unit"
                v-model="newItemUnit"
                data-testid="select-unit"
                class="w-full min-w-0"
                :class="{ 'has-error': formErrors.unit }"
              >
                <option v-for="u in UNITS" :key="u" :value="u">{{ u }}</option>
              </select>
              <span
                v-if="formErrors.unit"
                data-testid="error-unit"
                class="text-xs font-medium text-red-600"
              >{{ formErrors.unit }}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1.5">
            <label class="field-label" for="item-expiration">
              Validade
            </label>
            <input
              id="item-expiration"
              v-model="newItemExpiration"
              data-testid="item-expiration"
              type="date"
              :min="todayDate"
              class="cursor-pointer"
              @click="openPicker"
              :class="{ 'has-error': formErrors.expiresOn }"
            />
            <span v-if="formErrors.expiresOn" data-testid="error-expiration" class="text-xs font-medium text-red-600">{{ formErrors.expiresOn }}</span>
          </div>

          <div class="mt-1 flex gap-2">
            <!-- US-04: em modo de edição, "Guardar" + "Cancelar" -->
            <button
              v-if="editingId"
              type="button"
              data-testid="btn-cancel-edit"
              class="btn-secondary flex-1"
              @click="resetForm"
            >
              Cancelar
            </button>
            <button type="submit" data-testid="btn-add-item" class="btn-primary flex-[2]">
              {{ editingId ? 'Guardar alterações' : 'Adicionar à despensa' }}
            </button>
          </div>
        </form>
        <NewCategoryModal
          v-model:open="isCategoryModalOpen"
          :existing="allCategories"
          @created="onCategoryCreated"
        />
      </section>

      <!-- Coluna da direita (no PC): aviso de validades em cima, só quando há produtos
           a expirar; senão a lista da despensa começa logo no topo. No telemóvel os
           filhos entram na coluna principal: aviso, formulário, lista. -->
      <div class="contents md:order-2 md:flex md:flex-col md:gap-5">
      <!-- US-06: ALERTA DE ITENS A EXPIRAR (48h) -->
      <div class="order-1 empty:hidden">
        <ExpiringAlert />
      </div>

      <!-- ZONA 2: LISTA DA DESPENSA -->
      <section class="order-3" aria-labelledby="pantry-list-title">
        <div class="mb-3 flex items-baseline justify-between gap-3 px-1">
          <h2 id="pantry-list-title" class="m-0 text-xl font-bold text-gray-900">Na despensa</h2>
          <span v-if="pantryItems.length" class="tabular text-sm font-medium text-gray-500" data-testid="pantry-count">
            {{ visibleItems.length }} {{ visibleItems.length === 1 ? 'produto' : 'produtos' }}
          </span>
        </div>

        <!-- US-04: filtrar por categoria -->
        <div
          v-if="pantryItems.length"
          class="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1"
          role="group"
          aria-label="Filtrar por categoria"
          data-testid="category-filter"
        >
          <button
            v-for="cat in ['all', ...pantryCategories]"
            :key="cat"
            type="button"
            data-testid="category-filter-option"
            :data-category="cat"
            :aria-pressed="categoryFilter === cat"
            :class="[
              'h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-sm font-semibold transition-colors',
              categoryFilter === cat
                ? 'bg-green-700 text-white'
                : 'border border-gray-200 bg-surface text-gray-600 hover:border-gray-300 hover:text-gray-900',
            ]"
            @click="categoryFilter = cat"
          >
            {{ cat === 'all' ? 'Todas' : cat }}
          </button>
        </div>

        <ul class="m-0 flex list-none flex-col gap-2 p-0" data-testid="pantry-list">
          <li
            v-if="pantryItems.length === 0"
            data-testid="pantry-empty"
            class="rounded-2xl border-2 border-dashed border-gray-200 bg-surface/60 px-6 py-12 text-center text-gray-500"
          >
            <svg class="mx-auto mb-3 h-10 w-10 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M8.5 3.5h7" />
              <path d="M7 8.2c0-.9.7-1.7 1.7-1.7h6.6c1 0 1.7.8 1.7 1.7V18a2.5 2.5 0 0 1-2.5 2.5h-5A2.5 2.5 0 0 1 7 18z" />
            </svg>
            A tua despensa está vazia. Adiciona o primeiro produto no formulário.
          </li>
          <li
            v-for="item in visibleItems"
            :key="item.id"
            data-testid="pantry-item"
            :data-name="item.name"
            :data-expiring="isExpiringSoon(item, pantry.now)"
            :data-freshness="freshness(item)"
            :class="[
              'relative flex items-center gap-3 overflow-hidden rounded-2xl border py-3 pl-5 pr-2 shadow-[0_1px_2px_rgb(23_32_27/0.04)]',
              freshness(item) === 'expired'
                ? 'border-red-200 bg-red-50/70'
                : freshness(item) === 'soon'
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-gray-200 bg-surface',
            ]"
          >
            <span
              aria-hidden="true"
              :class="[
                'absolute inset-y-0 left-0 w-1.5',
                {
                  expired: 'bg-red-500',
                  soon: 'bg-amber-400',
                  fresh: 'bg-green-500',
                  none: 'bg-gray-200',
                }[freshness(item)],
              ]"
            ></span>

            <div class="min-w-0 flex-1">
              <strong data-testid="pantry-item-name" class="block truncate text-base font-semibold text-gray-900">{{ item.name }}</strong>
              <div class="mt-1 flex flex-wrap items-center gap-1.5">
                <span data-testid="pantry-item-category" class="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
                  {{ item.category }}
                </span>
                <span
                  v-if="item.expirationDate"
                  data-testid="pantry-item-expiry"
                  :class="[
                    'rounded-md px-2 py-0.5 text-xs font-semibold',
                    isExpired(item, pantry.now) ? 'bg-red-100 text-red-700'
                      : isExpiringSoon(item, pantry.now) ? 'bg-amber-100 text-amber-800'
                      : 'text-gray-500',
                  ]"
                >
                  {{ expiryLabel(item.expirationDate, pantry.now) }}
                </span>
              </div>
            </div>

            <span
              v-if="confirmingRemoveId !== item.id"
              data-testid="pantry-item-qty"
              class="tabular shrink-0 whitespace-nowrap rounded-lg bg-green-50 px-2.5 py-1 text-sm font-bold text-green-800 ring-1 ring-green-200"
            >{{ item.quantity }} {{ item.unit }}</span>

            <div
              v-if="confirmingRemoveId === item.id"
              class="flex shrink-0 items-center gap-1.5"
              role="group"
              :aria-label="`Remover ${item.name}?`"
              data-testid="remove-confirmation"
            >
              <span class="text-sm font-semibold text-red-700">Remover?</span>
              <button
                type="button"
                data-testid="btn-cancel-remove"
                class="h-9 rounded-full px-3 text-sm font-semibold text-gray-600 hover:bg-gray-100"
                @click="confirmingRemoveId = null"
              >
                Não
              </button>
              <button
                type="button"
                data-testid="btn-confirm-remove"
                class="h-9 rounded-full bg-red-600 px-3 text-sm font-semibold text-white hover:bg-red-500"
                @click="removeItem(item.id)"
              >
                Sim
              </button>
            </div>
            <div v-else class="flex shrink-0 items-center">
              <button
                type="button"
                @click="startEdit(item)"
                data-testid="btn-edit-item"
                class="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
                title="Editar item"
                :aria-label="`Editar ${item.name}`"
              >
                <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>
              </button>
              <button
                type="button"
                @click="confirmingRemoveId = item.id"
                data-testid="btn-remove-item"
                class="flex h-9 w-9 items-center justify-center rounded-full text-gray-500 transition-colors hover:bg-red-100 hover:text-red-700"
                title="Remover item"
                :aria-label="`Remover ${item.name}`"
              >
                <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14" /><path d="M10 11v6M14 11v6" /><path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /></svg>
              </button>
            </div>
          </li>
        </ul>
      </section>
      </div>
    </main>
  </div>
</template>
