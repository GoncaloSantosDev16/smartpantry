<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

// Campo de categoria com lista de escolha.
// Carregar em qualquer parte do campo abre a lista (não só na seta); escrever filtra;
// setas + Enter escolhem; Escape ou clicar fora fecham. Continua a aceitar texto livre.
defineOptions({ inheritAttrs: false }) // data-testid, etc. vão para o <input>

const model = defineModel({ type: String, default: '' })
const props = defineProps({
  options: { type: Array, default: () => [] },
  inputId: { type: String, default: undefined },
  placeholder: { type: String, default: 'Seleciona ou escreve uma' },
  invalid: { type: Boolean, default: false },
})

const aberto = ref(false)
const filtrar = ref(false) // só filtra depois de o utilizador escrever
const ativo = ref(-1)
const raiz = ref(null)
const campo = ref(null)
const lista = ref(null)
const listId = `category-list-${Math.random().toString(36).slice(2, 8)}`
let focoPorCodigo = false

// Devolve o foco ao campo sem voltar a abrir a lista
function focarSemAbrir() {
  focoPorCodigo = true
  campo.value?.focus()
  focoPorCodigo = false
}

function aoFocar() {
  if (!focoPorCodigo) abrir()
}

const visiveis = computed(() => {
  const texto = (model.value ?? '').trim().toLowerCase()
  if (!filtrar.value || !texto) return props.options
  return props.options.filter((o) => o.toLowerCase().includes(texto))
})

function abrir() {
  if (aberto.value) return
  aberto.value = true
  filtrar.value = false
  ativo.value = props.options.findIndex((o) => o === model.value)
  nextTick(() => {
    lista.value?.scrollIntoView?.({ block: 'nearest' })
    lista.value?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  })
}

function fechar() {
  aberto.value = false
  filtrar.value = false
  ativo.value = -1
}

function alternar() {
  if (aberto.value) fechar()
  else abrir()
  focarSemAbrir()
}

function escolher(opcao) {
  model.value = opcao
  fechar()
  focarSemAbrir()
}

function aoEscrever(evento) {
  model.value = evento.target.value
  // Só abre se o campo tiver o foco (o valor também pode ser mudado por código)
  if (document.activeElement !== campo.value) return
  if (!aberto.value) abrir()
  filtrar.value = true
  ativo.value = visiveis.value.length ? 0 : -1
}

function mover(passo) {
  if (!aberto.value) return abrir()
  const n = visiveis.value.length
  if (!n) return
  ativo.value = (ativo.value + passo + n) % n
  nextTick(() => lista.value?.querySelector(`[data-index="${ativo.value}"]`)?.scrollIntoView?.({ block: 'nearest' }))
}

function aoTeclar(evento) {
  if (evento.key === 'ArrowDown') {
    evento.preventDefault()
    mover(1)
  } else if (evento.key === 'ArrowUp') {
    evento.preventDefault()
    mover(-1)
  } else if (evento.key === 'Enter' && aberto.value && ativo.value >= 0 && visiveis.value[ativo.value]) {
    // Enter escolhe a opção destacada em vez de submeter o formulário
    evento.preventDefault()
    escolher(visiveis.value[ativo.value])
  } else if (evento.key === 'Escape' && aberto.value) {
    evento.stopPropagation()
    fechar()
  } else if (evento.key === 'Tab') {
    fechar()
  }
}

// Fecha quando o foco ou um clique vão para fora do componente
function aoClicarFora(evento) {
  if (raiz.value && !raiz.value.contains(evento.target)) fechar()
}
function aoSairFoco(evento) {
  if (raiz.value && !raiz.value.contains(evento.relatedTarget)) fechar()
}

watch(aberto, (v) => {
  if (v) document.addEventListener('pointerdown', aoClicarFora)
  else document.removeEventListener('pointerdown', aoClicarFora)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', aoClicarFora))
</script>

<template>
  <div ref="raiz" class="relative" @focusout="aoSairFoco">
    <input
      :id="inputId"
      ref="campo"
      :value="model"
      v-bind="$attrs"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="aberto"
      :aria-controls="listId"
      :aria-activedescendant="aberto && ativo >= 0 ? `${listId}-${ativo}` : undefined"
      :placeholder="placeholder"
      class="w-full cursor-pointer !pr-11"
      :class="{ 'has-error': invalid }"
      @click="abrir"
      @focus="aoFocar"
      @input="aoEscrever"
      @keydown="aoTeclar"
    />
    <button
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-gray-500 hover:text-gray-800"
      data-testid="category-toggle"
      @mousedown.prevent
      @click="alternar"
    >
      <svg
        class="h-4 w-4 transition-transform"
        :class="{ 'rotate-180': aberto }"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="m6 9 6 6 6-6" />
      </svg>
    </button>

    <ul
      v-if="aberto"
      :id="listId"
      ref="lista"
      role="listbox"
      aria-label="Categorias"
      class="absolute inset-x-0 top-full z-30 m-0 mt-1.5 max-h-60 list-none overflow-y-auto rounded-2xl border border-gray-200 bg-surface p-1.5 shadow-[var(--shadow-float)]"
      data-testid="category-listbox"
    >
      <li
        v-for="(opcao, i) in visiveis"
        :id="`${listId}-${i}`"
        :key="opcao"
        role="option"
        :aria-selected="opcao === model"
        :data-index="i"
        :data-name="opcao"
        data-testid="category-option"
        class="flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-sm"
        :class="[
          i === ativo ? 'bg-gray-100 text-gray-900' : 'text-gray-700',
          opcao === model ? 'font-semibold text-green-800' : '',
        ]"
        @mousedown.prevent
        @mousemove="ativo = i"
        @click="escolher(opcao)"
      >
        <span class="truncate">{{ opcao }}</span>
        <svg
          v-if="opcao === model"
          class="h-4 w-4 shrink-0 text-green-700"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </li>
      <li
        v-if="visiveis.length === 0"
        class="px-3 py-2.5 text-sm text-gray-500"
        data-testid="category-no-match"
      >
        Nenhuma categoria com «{{ model.trim() }}». Usa «+ Nova categoria» para a criar.
      </li>
    </ul>
  </div>
</template>
