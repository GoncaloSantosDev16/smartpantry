<script setup>
// US-14 (SCRUM-42) — Botão "📁 Coleções" no detalhe de uma receita guardada:
// mostra em que coleções a receita está e deixa marcar/desmarcar cada coleção
// ou criar uma nova (que já fica com esta receita).
import { computed, onMounted, ref } from 'vue'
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
        class="rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-700"
        data-testid="recipe-collection-chip"
        :data-name="collection.name"
      >
        📁 {{ collection.name }}
      </span>
      <button
        type="button"
        class="cursor-pointer rounded-full border border-gray-200 bg-white px-3 py-1 text-sm font-semibold text-gray-600 hover:border-gray-300"
        :aria-expanded="open"
        data-testid="recipe-collections-button"
        @click="open = !open"
      >
        📁 Coleções
      </button>
    </div>

    <div
      v-if="open"
      class="flex flex-col gap-2 rounded-xl border border-gray-200 bg-slate-50 p-3"
      data-testid="recipe-collections-panel"
    >
      <p v-if="store.collections.length === 0" class="m-0 text-sm text-gray-500" data-testid="recipe-collections-none">
        Ainda não tens coleções. Cria a primeira:
      </p>
      <label
        v-for="collection in store.collections"
        :key="collection.id"
        class="flex cursor-pointer items-center gap-2 text-gray-700"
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

      <form class="flex gap-2" @submit.prevent="createHere">
        <input
          v-model="newName"
          type="text"
          :maxlength="MAX_NAME_LENGTH"
          placeholder="Nova coleção"
          class="min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-1"
          data-testid="recipe-collection-new-input"
        />
        <button type="submit" class="btn-primary" :disabled="busy" data-testid="recipe-collection-create">
          Criar
        </button>
      </form>

      <p v-if="error" class="m-0 text-sm font-medium text-red-500" role="alert" data-testid="recipe-collection-error">
        {{ error }}
      </p>
    </div>
  </div>
</template>
