<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useProfilesStore } from "@/stores/profiles";

// SCRUM-103 — Menu do cabeçalho para trocar o perfil ativo.
// A escolha é feita na store (SCRUM-104), que a guarda entre arranques.

const router = useRouter();
const profiles = useProfilesStore();
const aberto = ref(false);
const raiz = ref(null);

const ativo = computed(() => profiles.activeProfile);

function alternar() {
  aberto.value = !aberto.value;
}

function fechar() {
  aberto.value = false;
}

function escolher(perfil) {
  profiles.setActiveProfile(perfil.id);
  fechar();
}

// SCRUM-142 — Abre a vista de Definições e gestão de perfis.
function abrirDefinicoes() {
  fechar();
  router?.push({ name: "settings" });
}

// Fecha ao clicar fora do menu ou ao carregar em Escape.
function aoClicarFora(evento) {
  if (aberto.value && raiz.value && !raiz.value.contains(evento.target))
    fechar();
}

function aoCarregarTecla(evento) {
  if (evento.key === "Escape") fechar();
}

onMounted(() => {
  document.addEventListener("click", aoClicarFora);
  document.addEventListener("keydown", aoCarregarTecla);
});

onBeforeUnmount(() => {
  document.removeEventListener("click", aoClicarFora);
  document.removeEventListener("keydown", aoCarregarTecla);
});
</script>

<template>
  <div
    v-if="ativo"
    ref="raiz"
    class="relative inline-block text-left"
    data-testid="profile-switcher"
  >
    <button
      type="button"
      class="flex h-10 items-center gap-2 rounded-full border border-gray-200 bg-surface pl-1.5 pr-3 text-sm font-semibold text-gray-800 shadow-[0_1px_2px_rgb(23_32_27/0.06)] transition-colors hover:border-gray-300"
      aria-haspopup="listbox"
      :aria-expanded="aberto"
      data-testid="profile-switcher-toggle"
      @click="alternar"
    >
      <span
        aria-hidden="true"
        class="flex h-7 w-7 items-center justify-center rounded-full bg-green-100 font-display text-sm font-bold text-green-800"
      >{{ ativo.name.charAt(0).toUpperCase() }}</span>
      <span data-testid="active-profile-name" class="max-w-[8rem] truncate">{{ ativo.name }}</span>
      <svg aria-hidden="true" class="h-4 w-4 text-gray-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
    </button>

    <ul
      v-if="aberto"
      role="listbox"
      aria-label="Perfis"
      class="absolute right-0 z-40 mt-2 min-w-[14rem] overflow-hidden rounded-2xl border border-gray-200 bg-surface p-1.5 shadow-[var(--shadow-float)]"
      data-testid="profile-menu"
    >
      <li v-for="perfil in profiles.profiles" :key="perfil.id" role="none">
        <button
          type="button"
          role="option"
          :aria-selected="perfil.id === ativo.id"
          class="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm hover:bg-gray-50"
          :class="
            perfil.id === ativo.id
              ? 'bg-green-50 font-semibold text-green-800'
              : 'text-gray-700'
          "
          data-testid="profile-option"
          :data-profile-name="perfil.name"
          @click="escolher(perfil)"
        >
          <span>{{ perfil.name }}</span>
          <span v-if="perfil.isDefault" class="text-xs text-gray-400"
            >predefinido</span
          >
        </button>
      </li>
      <li role="none" class="mt-1.5 border-t border-gray-100 pt-1.5">
        <button
          type="button"
          class="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-gray-700 hover:bg-gray-50"
          data-testid="manage-profiles-link"
          @click="abrirDefinicoes"
        >
          <svg aria-hidden="true" class="h-4 w-4 text-gray-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
          <span>Definições e perfis</span>
        </button>
      </li>
    </ul>
  </div>
</template>