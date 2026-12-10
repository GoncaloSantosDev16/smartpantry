<script setup>
import { ref, watch, nextTick, onBeforeUnmount } from 'vue'

// O modal é desenhado diretamente no <body> (Teleport): assim fica sempre por cima
// de tudo, mesmo quando o formulário que o abre está num cartão "sticky".

const props = defineProps({
  open: Boolean,
  existing: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:open', 'created'])

const name = ref('')
const error = ref('')
const inputEl = ref(null)

function onKey(event) {
  if (event.key === 'Escape') close()
}

watch(
  () => props.open,
  async (isOpen) => {
    // Enquanto está aberto: Escape fecha e a página por trás não faz scroll
    if (!isOpen) {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      return
    }
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    name.value = ''
    error.value = ''
    await nextTick()
    inputEl.value?.focus()
  },
  { immediate: true },
)

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  document.body.style.overflow = ''
})

function close() {
  emit('update:open', false)
}

function save() {
  const value = name.value.trim()
  if (!value) {
    error.value = 'Escreve o nome da categoria.'
    return
  }
  if (props.existing.some((c) => c.toLowerCase() === value.toLowerCase())) {
    error.value = 'Essa categoria já existe.'
    return
  }
  emit('created', value)
  close()
}
</script>

<template>
  <Teleport to="body">
  <div
    v-if="open"
    class="fixed inset-0 z-50 flex items-end justify-center bg-gray-950/40 p-0 sm:items-center sm:p-4"
    data-testid="modal-new-category"
    @click.self="close"
  >
    <form
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-category-title"
      class="w-full max-w-sm rounded-t-[1.5rem] bg-surface p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-[var(--shadow-float)] sm:rounded-[1.5rem] sm:pb-6"
      @submit.prevent="save"
    >
      <h3 id="new-category-title" class="mb-4 text-xl font-bold text-gray-900">Nova categoria</h3>
      <input
        ref="inputEl"
        v-model="name"
        data-testid="input-new-category"
        type="text"
        maxlength="30"
        placeholder="Ex: Temperos"
        class="w-full"
      />
      <p
        v-if="error"
        role="alert"
        data-testid="error-new-category"
        class="mt-2 text-sm font-medium text-red-600"
      >
        {{ error }}
      </p>
      <div class="mt-5 flex gap-3">
        <button
          type="button"
          data-testid="btn-cancel-category"
          class="btn-secondary flex-1"
          @click="close"
        >
          Cancelar
        </button>
        <button
          type="submit"
          data-testid="btn-save-category"
          class="btn-primary flex-1"
        >
          Guardar
        </button>
      </div>
    </form>
  </div>
  </Teleport>
</template>