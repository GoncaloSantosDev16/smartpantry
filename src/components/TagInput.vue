<script setup>
import { ref } from 'vue'

defineProps({ label: String, testid: String })
const tags = defineModel({ type: Array, default: () => [] })
const text = ref('')

function add() {
  const value = text.value.trim().toLowerCase()
  if (value && !tags.value.includes(value)) tags.value = [...tags.value, value]
  text.value = ''
}

function remove(tag) {
  tags.value = tags.value.filter((t) => t !== tag)
}
</script>

<template>
  <div>
    <span class="field-label">{{ label }}</span>
    <div class="mt-1.5 flex gap-2">
      <input v-model="text" :aria-label="label" :data-testid="`${testid}-input`"
        class="min-w-0 flex-1" placeholder="Ex: amendoim" @keydown.enter.prevent="add" />
      <button type="button" :data-testid="`${testid}-add`" class="btn-secondary h-auto px-4 text-sm" @click="add">
        Adicionar
      </button>
    </div>
    <ul class="mt-2 flex flex-wrap gap-1.5 empty:hidden">
      <li v-for="tag in tags" :key="tag" class="flex items-center gap-1 rounded-full bg-ink py-1 pl-3 pr-1 text-sm font-medium text-paper">
        {{ tag }}
        <button type="button" class="flex h-6 w-6 items-center justify-center rounded-full opacity-70 hover:opacity-100" :aria-label="`Remover ${tag}`" @click="remove(tag)">×</button>
      </li>
    </ul>
  </div>
</template>