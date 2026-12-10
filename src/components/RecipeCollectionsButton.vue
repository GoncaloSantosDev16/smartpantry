<script setup>
// US-14 (SCRUM-42) — Botão "📁 Coleções" no detalhe de uma receita guardada:
// mostra em que coleções a receita está e deixa marcar/desmarcar cada coleção
// ou criar uma nova (que já fica com esta receita).
import { computed, nextTick, onMounted, ref } from 'vue'
import { useCollectionsStore, MAX_NAME_LENGTH } from '@/stores/collections'

const props = defineProps({
  recipeId: { type: Number, required: true },
})

const store = useCollectionsStore()
const open = ref(false)
const newName = ref('')
const error = ref('')
const busy = ref(false)

onMounted(() => store.load())

const mine = computed(() => store.collectionsOf(props.recipeId))

// Ao abrir, traz o painel todo para o ecrã (no telemóvel podia ficar tapado pela barra de baixo)
const panel = ref(null)
async function togglePanel() {
  open.value = !open.value
  if (!open.value) return
  await nextTick()
  panel.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}

async function toggle(collection, dentro) {
  error.value = ''
  try {
    await store.setRecipe(collection.id, props.recipeId, dentro)
  } catch (err) {
    error.value = err.message
  }
}

async function createHere() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await store.create(newName.value, { recipeIds: [props.recipeId] })
    newName.value = ''
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="flex flex-col gap-2" data-testid="recipe-collections">
    <div class="flex flex-wrap items-center gap-2">
      <span
        v-for="collection in mine"
        :key="collection.id"
        class="inline-flex h-8 items-center gap-1.5 rounded-full bg-blue-50 px-3 text-sm font-semibold text-blue-700 ring-1 ring-blue-100"
        data-testid="recipe-collection-chip"
        :data-name="collection.name"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></svg>
        {{ collection.name }}
      </span>
      <button
        type="button"
        class="inline-flex h-8 items-center gap-1.5 rounded-full border border-dashed border-gray-300 bg-surface px-3 text-sm font-semibold text-gray-600 hover:border-gray-400 hover:text-gray-900"
        :aria-expanded="open"
        data-testid="recipe-collections-button"
        @click="togglePanel"
      >
        <svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 7.5a2 2 0 0 1 2-2h3.8l2 2h7.2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z" /></svg>
        Coleções
      </button>
    </div>

    <div
      v-if="open"
      ref="panel"
      class="flex flex-col gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-3"
      data-testid="recipe-collections-panel"
    >
      <p v-if="store.collections.length === 0" class="m-0 px-1 pb-1 text-sm text-gray-500" data-testid="recipe-collections-none">
        Ainda não tens coleções. Cria a primeira:
      </p>
      <label
        v-for="collection in store.collections"
        :key="collection.id"
        class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-xl px-2 text-gray-800 hover:bg-surface"
        data-testid="recipe-collection-option"
        :data-name="collection.name"
      >
        <input
          type="checkbox"
          :checked="collection.recipeIds.includes(recipeId)"
          data-testid="recipe-collection-checkbox"
          @change="toggle(collection, $event.target.checked)"
        />
        {{ collection.name }}
      </label>

      <form class="mt-1 flex gap-2" @submit.prevent="createHere">
        <input
          v-model="newName"
          type="text"
          :maxlength="MAX_NAME_LENGTH"
          placeholder="Nova coleção"
          class="min-w-0 flex-1 !bg-surface !py-2"
          data-testid="recipe-collection-new-input"
        />
        <button type="submit" class="btn-primary h-[2.625rem]" :disabled="busy" data-testid="recipe-collection-create">
          Criar
        </button>
      </form>

      <p v-if="error" class="m-0 px-1 text-sm font-medium text-red-600" role="alert" data-testid="recipe-collection-error">
        {{ error }}
      </p>
    </div>
  </div>
</template>
