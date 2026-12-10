<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from "vue";
import { useShoppingListStore } from "@/stores/shoppingList";
import { UNITS } from "@/services/pantryHelpers";
import ShoppingTransferPanel from "@/components/ShoppingTransferPanel.vue";

const open = defineModel("open", { type: Boolean, default: false });
const store = useShoppingListStore();

const name = ref("");
const quantity = ref(1);
const unit = ref("un");
const error = ref("");
const nameInput = ref(null);
// US-25: "list" (lista normal) ou "transfer" (passar os comprados para a despensa)
const mode = ref("list");
const transferred = ref(0);

function onTransferDone(count) {
  transferred.value = count;
  mode.value = "list";
}

// "un" só aceita inteiros: ao mudar para unidades arredonda a quantidade.
watch(unit, (u) => {
  if (u === "un") quantity.value = Math.max(1, Math.round(Number(quantity.value) || 1));
});

async function add() {
  try {
    await store.addItem({ name: name.value, quantity: quantity.value, unit: unit.value });
    name.value = "";
    quantity.value = 1;
    unit.value = "un";
    error.value = "";
    nameInput.value?.focus();
  } catch (err) {
    error.value = err.message;
  }
}

const close = () => (open.value = false);
const onKey = (e) => e.key === "Escape" && open.value && close();

watch(open, (v) => {
  if (v) store.load();
  mode.value = "list";
  transferred.value = 0;
  document.body.style.overflow = v ? "hidden" : "";
});

onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKey);
  document.body.style.overflow = "";
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition-opacity duration-200"
      leave-active-class="transition-opacity duration-200"
    >
      <div v-if="open" class="fixed inset-0 z-40 bg-gray-950/40" @click="close" />
    </Transition>

    <Transition
      enter-from-class="translate-x-full"
      leave-to-class="translate-x-full"
      enter-active-class="transition-transform duration-300 ease-out"
      leave-active-class="transition-transform duration-200 ease-in"
    >
      <aside
        v-if="open"
        data-testid="shopping-list-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shopping-list-title"
        class="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-surface shadow-[var(--shadow-float)] sm:my-3 sm:mr-3 sm:max-h-[calc(100dvh-1.5rem)] sm:overflow-hidden sm:rounded-[1.5rem]"
      >
        <header class="flex items-center justify-between border-b border-gray-100 px-5 py-4">
          <h2 id="shopping-list-title" class="flex items-baseline gap-2 text-xl font-bold text-gray-900">
            Lista de compras
            <span class="tabular font-sans text-sm font-medium tracking-normal text-gray-500">{{ store.pendingCount }} por comprar</span>
          </h2>
          <button
            type="button"
            data-testid="shopping-list-close"
            aria-label="Fechar"
            class="flex h-10 w-10 items-center justify-center rounded-full text-lg text-gray-500 hover:bg-gray-100 hover:text-gray-900"
            @click="close"
          >
            ✕
          </button>
        </header>

        <ShoppingTransferPanel
          v-if="mode === 'transfer'"
          @cancel="mode = 'list'"
          @done="onTransferDone"
        />

        <template v-else>
        <p
          v-if="transferred"
          data-testid="shopping-transfer-done"
          role="status"
          class="m-0 border-b border-green-100 bg-green-50 px-5 py-2.5 text-sm font-medium text-green-800"
        >
          ✓ {{ transferred }} {{ transferred === 1 ? "item passou" : "itens passaram" }} para a despensa.
        </p>

        <form class="space-y-2 border-b border-gray-100 px-5 py-4" @submit.prevent="add">
          <input
            ref="nameInput"
            v-model="name"
            data-testid="shopping-item-name"
            placeholder="Ex: Leite"
            class="w-full"
            :class="{ 'has-error': error }"
          />
          <div class="flex gap-2">
            <input
              v-model.number="quantity"
              data-testid="shopping-item-qty"
              type="number"
              :min="unit === 'un' ? 1 : 0.1"
              :step="unit === 'un' ? 1 : 0.1"
              class="tabular w-20 min-w-0"
            />
            <select
              v-model="unit"
              data-testid="shopping-item-unit"
              class="min-w-0"
            >
              <option v-for="u in UNITS" :key="u" :value="u">{{ u }}</option>
            </select>
            <button
              type="submit"
              data-testid="shopping-item-add"
              class="btn-primary h-auto flex-1 px-3"
            >
              Adicionar
            </button>
          </div>
          <p v-if="error" data-testid="shopping-item-error" class="text-sm text-red-600">{{ error }}</p>
        </form>

        <div class="flex-1 overflow-y-auto px-5 py-4">
          <p
            v-if="store.items.length === 0"
            data-testid="shopping-list-empty"
            class="py-12 text-center text-gray-500"
          >
            A lista de compras está vazia.
          </p>

          <ul class="space-y-2">
            <li
              v-for="item in [...store.pendingItems, ...store.checkedItems]"
              :key="item.id"
              data-testid="shopping-item"
              :data-name="item.name"
              :data-checked="item.checked"
              class="flex min-h-12 items-center gap-3 rounded-xl border border-gray-200 py-1.5 pl-3 pr-1.5"
              :class="{ 'border-transparent bg-gray-50': item.checked }"
            >
              <!-- A linha toda (caixa, nome e quantidade) marca o item como comprado -->
              <label class="flex min-h-9 min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  data-testid="shopping-item-toggle"
                  class="!h-5 !w-5 shrink-0"
                  :checked="item.checked"
                  :aria-label="`Marcar ${item.name} como comprado`"
                  @change="store.toggleChecked(item.id)"
                />
                <span class="min-w-0 flex-1 truncate font-medium text-gray-900" :class="{ '!font-normal !text-gray-500 line-through': item.checked }">
                  {{ item.name }}
                </span>
                <span class="tabular whitespace-nowrap text-sm text-gray-500">{{ item.quantity }} {{ item.unit }}</span>
              </label>
              <button
                type="button"
                data-testid="shopping-item-remove"
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-red-50 hover:text-red-600"
                :aria-label="`Remover ${item.name}`"
                @click="store.removeItem(item.id)"
              >
                <svg class="h-[1.125rem] w-[1.125rem]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 7h14" /><path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7" /><path d="M9.5 7V5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2" /></svg>
              </button>
            </li>
          </ul>
        </div>

        <footer v-if="store.checkedItems.length" class="space-y-2 border-t border-gray-100 bg-gray-50/60 px-5 py-4">
          <button
            type="button"
            data-testid="shopping-transfer-start"
            class="btn-primary w-full"
            @click="mode = 'transfer'"
          >
            Passar comprados para a despensa ({{ store.checkedItems.length }})
          </button>
          <button
            type="button"
            data-testid="shopping-clear-checked"
            class="btn-secondary w-full"
            @click="store.clearChecked()"
          >
            Limpar comprados ({{ store.checkedItems.length }})
          </button>
        </footer>
        </template>
      </aside>
    </Transition>
  </Teleport>
</template>
