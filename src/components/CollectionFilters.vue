<script setup>
// US-14 (SCRUM-42) — Barra de coleções no ecrã "Receitas Guardadas":
// filtrar por coleção, criar uma coleção nova, mudar o nome e apagar a selecionada.
// v-model = id da coleção selecionada (null = "Todas").
import { computed, nextTick, onMounted, ref } from 'vue'
import { useCollectionsStore, MAX_NAME_LENGTH } from '@/stores/collections'

const props = defineProps({
  modelValue: { type: Number, default: null },
})
const emit = defineEmits(['update:modelValue'])

const store = useCollectionsStore()
const mode = ref(null) // null | 'create' | 'rename'
const name = ref('')
const error = ref('')
const busy = ref(false)
const confirmingDelete = ref(false)
const input = ref(null)

onMounted(() => store.load())

const selected = computed(() => store.collections.find((c) => c.id === props.modelValue) ?? null)

function select(id) {
  emit('update:modelValue', id)
  closeForm()
  confirmingDelete.value = false
}

async function openForm(novoModo) {
  mode.value = novoModo
  name.value = novoModo === 'rename' ? selected.value?.name ?? '' : ''
  error.value = ''
  confirmingDelete.value = false
  await nextTick()
  input.value?.focus()
}

function closeForm() {
  mode.value = null
  name.value = ''
  error.value = ''
}

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    if (mode.value === 'rename' && selected.value) {
      await store.rename(selected.value.id, name.value)
      closeForm()
    } else {
      const criada = await store.create(name.value)
      closeForm()
      emit('update:modelValue', criada.id)
    }
  } catch (err) {
    error.value = err.message
  } finally {
    busy.value = false
  }
}

async function confirmDelete() {
  if (!selected.value || busy.value) return
  busy.value = true
  try {
    await store.remove(selected.value.id)
    confirmingDelete.value = false
    emit('update:modelValue', null)
  } catch (err) {
    error.value = 'Não foi possível apagar a coleção.'
    console.error('Erro ao apagar a coleção:', err)
  } finally {
    busy.value = false
  }
}

const chip = 'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors'
const chipOn = 'border-ink bg-ink text-paper'
const chipOff = 'border-gray-200 bg-surface text-gray-700 hover:border-gray-400'
</script>

<template>
  <section class="mb-6 flex flex-col gap-3" data-testid="collections-bar">
    <div class="flex flex-wrap gap-2">
      <button
        type="button"
        :class="[chip, modelValue === null ? chipOn : chipOff]"
        :aria-pressed="modelValue === null"
        data-testid="collection-filter-all"
        @click="select(null)"
      >
        Todas
      </button>
      <button
        v-for="collection in store.collections"
        :key="collection.id"
        type="button"
        :class="[chip, modelValue === collection.id ? chipOn : chipOff]"
        :aria-pressed="modelValue === collection.id"
        data-testid="collection-filter"
        :data-name="collection.name"
        @click="select(collection.id)"
      >
        {{ collection.name }}
        <span class="tabular text-xs opacity-75">{{ collection.recipeIds.length }}</span>
      </button>
      <button
        type="button"
        :class="[chip, 'border-dashed border-gray-300 bg-transparent text-gray-600 hover:border-green-500 hover:text-green-700']"
        data-testid="collection-new"
        @click="openForm('create')"
      >
        + Nova coleção
      </button>
    </div>

    <form v-if="mode" class="flex flex-wrap gap-2 rounded-2xl border border-gray-200 bg-surface p-2" data-testid="collection-form" @submit.prevent="submit">
      <input
        ref="input"
        v-model="name"
        type="text"
        :maxlength="MAX_NAME_LENGTH"
        :placeholder="mode === 'rename' ? 'Novo nome da coleção' : 'Nome da coleção (ex.: Jantares rápidos)'"
        class="min-w-0 flex-1"
        data-testid="collection-name-input"
      />
      <button type="submit" class="btn-primary" :disabled="busy" data-testid="collection-save">
        {{ mode === 'rename' ? 'Guardar' : 'Criar' }}
      </button>
      <button
        type="button"
        class="btn-secondary"
        data-testid="collection-cancel"
        @click="closeForm"
      >
        Cancelar
      </button>
    </form>

    <p v-if="error" class="m-0 text-sm font-medium text-red-600" role="alert" data-testid="collection-error">
      {{ error }}
    </p>

    <div v-if="selected && !mode && !confirmingDelete" class="flex flex-wrap gap-1 text-sm">
      <button
        type="button"
        class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-gray-600 hover:bg-surface hover:text-gray-900"
        data-testid="collection-rename"
        @click="openForm('rename')"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /></svg>
        Mudar nome
      </button>
      <button
        type="button"
        class="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-semibold text-red-600 hover:bg-red-50"
        data-testid="collection-delete"
        @click="confirmingDelete = true"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14" /><path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /></svg>
        Apagar coleção
      </button>
    </div>

    <div
      v-if="selected && confirmingDelete"
      class="flex flex-wrap items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
      data-testid="collection-delete-box"
    >
      <span class="mr-auto">Apagar a coleção «{{ selected.name }}»? As receitas continuam guardadas.</span>
      <button
        type="button"
        class="h-9 rounded-xl bg-red-600 px-4 font-semibold text-white hover:bg-red-500"
        :disabled="busy"
        data-testid="collection-delete-confirm"
        @click="confirmDelete"
      >
        Apagar
      </button>
      <button
        type="button"
        class="h-9 rounded-xl border border-gray-300 bg-surface px-4 font-semibold text-gray-700 hover:bg-gray-50"
        data-testid="collection-delete-cancel"
        @click="confirmingDelete = false"
      >
        Cancelar
      </button>
    </div>
  </section>
</template>
