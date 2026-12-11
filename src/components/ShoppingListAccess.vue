<script setup>
// Botão da lista de compras + gaveta, para os cabeçalhos das vistas principais
// (o Início e as Receitas já têm os dois diretamente).
import { ref } from 'vue'
import ShoppingListButton from '@/components/ShoppingListButton.vue'
import ShoppingListDrawer from '@/components/ShoppingListDrawer.vue'

const isOpen = ref(false)
</script>

<template>
  <ShoppingListButton class="shrink-0" @open="isOpen = true" />
  <ShoppingListDrawer v-model:open="isOpen" />
</template>
