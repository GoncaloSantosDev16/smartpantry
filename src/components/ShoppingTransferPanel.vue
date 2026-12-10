<script setup>
// US-25 / SCRUM-168 — Passar os itens comprados para a despensa, em lote.
// Cada item tem categoria, quantidade, unidade e validade; pode ficar de fora.
import { computed, onMounted, ref } from "vue";
import { useShoppingListStore } from "@/stores/shoppingList";
import { useCategoriesStore } from "@/stores/categories";
import { UNITS } from "@/services/pantryHelpers";
import { buildTransferLines, validateTransferLine } from "@/services/shoppingTransfer";

const emit = defineEmits(["cancel", "done"]);
const store = useShoppingListStore();
const categories = useCategoriesStore();

const lines = ref([]);
const saving = ref(false);
const saveError = ref("");

const todayDate = computed(() => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
});

onMounted(async () => {
  if (!categories.loaded) await categories.load();
  lines.value = buildTransferLines(store.checkedItems, { categories: categories.all });
});

const errors = computed(() => Object.fromEntries(lines.value.map((l) => [l.id, validateTransferLine(l)])));
const hasErrors = computed(() => Object.values(errors.value).some((e) => Object.keys(e).length > 0));
const includedCount = computed(() => lines.value.filter((l) => l.included).length);
const canConfirm = computed(() => !saving.value && !hasErrors.value && includedCount.value > 0);

const firstError = (id) => Object.values(errors.value[id] ?? {})[0] ?? "";

async function confirm() {
  if (!canConfirm.value) return;
  saving.value = true;
  saveError.value = "";
  try {
    const criados = await store.transferToPantry(lines.value);
    emit("done", criados.length);
  } catch (err) {
    console.error("Erro ao passar os itens para a despensa:", err);
    saveError.value = "Não foi possível passar os itens para a despensa. Tenta novamente.";
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <section data-testid="shopping-transfer" class="flex min-h-0 flex-1 flex-col">
    <div class="border-b border-gray-200 px-4 py-3">
      <p class="m-0 font-semibold text-gray-800">📥 Passar para a despensa</p>
      <p class="m-0 text-sm text-gray-500">Confirma a categoria, a quantidade e a validade de cada item.</p>
    </div>

    <ul class="m-0 flex-1 list-none space-y-3 overflow-y-auto p-4">
      <li
        v-for="line in lines"
        :key="line.id"
        data-testid="transfer-item"
        :data-name="line.name"
        :data-included="String(line.included)"
        class="space-y-2 rounded-xl border p-3 transition-colors"
        :class="line.included ? 'border-gray-200 bg-white' : 'border-dashed border-gray-200 bg-gray-50 opacity-60'"
      >
        <label class="flex cursor-pointer items-center gap-3">
          <input
            v-model="line.included"
            type="checkbox"
            data-testid="transfer-item-toggle"
            class="h-5 w-5 accent-green-600"
            :aria-label="`Passar ${line.name} para a despensa`"
          />
          <span class="font-semibold text-gray-800">{{ line.name }}</span>
        </label>

        <div class="grid grid-cols-[1fr_auto] gap-2">
          <input
            v-model="line.quantity"
            data-testid="transfer-item-qty"
            inputmode="decimal"
            class="w-full rounded-lg border border-gray-300 p-2"
            :class="{ 'border-red-500': errors[line.id]?.quantity }"
            :disabled="!line.included"
            :aria-label="`Quantidade de ${line.name}`"
          />
          <select
            v-model="line.unit"
            data-testid="transfer-item-unit"
            class="rounded-lg border border-gray-300 p-2"
            :disabled="!line.included"
            :aria-label="`Unidade de ${line.name}`"
          >
            <option v-for="u in UNITS" :key="u" :value="u">{{ u }}</option>
          </select>

          <select
            v-model="line.category"
            data-testid="transfer-item-category"
            class="col-span-2 rounded-lg border border-gray-300 p-2"
            :class="{ 'border-red-500': errors[line.id]?.category }"
            :disabled="!line.included"
            :aria-label="`Categoria de ${line.name}`"
          >
            <option v-for="c in categories.all" :key="c" :value="c">{{ c }}</option>
          </select>

          <label class="col-span-2 flex items-center gap-2 text-sm text-gray-600">
            Validade
            <input
              v-model="line.expirationDate"
              type="date"
              :min="todayDate"
              data-testid="transfer-item-expiration"
              class="flex-1 rounded-lg border border-gray-300 p-2"
              :disabled="!line.included"
            />
          </label>
        </div>

        <p v-if="firstError(line.id)" data-testid="transfer-item-error" role="alert" class="m-0 text-sm text-red-600">
          {{ firstError(line.id) }}
        </p>
      </li>
    </ul>

    <footer class="space-y-2 border-t border-gray-200 p-4">
      <p v-if="saveError" data-testid="shopping-transfer-error" role="alert" class="m-0 text-sm text-red-600">{{ saveError }}</p>
      <button
        type="button"
        data-testid="shopping-transfer-confirm"
        class="w-full rounded-lg bg-green-600 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        :disabled="!canConfirm"
        @click="confirm"
      >
        {{ saving ? "A passar…" : `Passar ${includedCount} para a despensa` }}
      </button>
      <button
        type="button"
        data-testid="shopping-transfer-cancel"
        class="w-full rounded-lg border border-gray-300 py-3"
        :disabled="saving"
        @click="emit('cancel')"
      >
        Cancelar
      </button>
    </footer>
  </section>
</template>