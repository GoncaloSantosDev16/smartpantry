<script setup>
import { computed, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import TagInput from "@/components/TagInput.vue";
import { db } from "@/db";
import { exportAllDataToJson } from "@/services/dataExport";
import {
  readBackupFile,
  importBackupOverwrite,
  importBackupMerge,
} from "@/services/dataImport";
import { useProfilesStore } from "@/stores/profiles";
import { useTheme } from "@/composables/useTheme";

// Aparência: tema claro, escuro ou igual ao do sistema
const { preference: themePreference, setTheme } = useTheme();
const THEME_CHOICES = [
  { value: "light", label: "Claro" },
  { value: "dark", label: "Escuro" },
  { value: "system", label: "Automático" },
];

const router = useRouter();
const profiles = useProfilesStore();

const DIETS = [
  { value: "vegetarian", label: "Vegetariano" },
  { value: "vegan", label: "Vegano" },
  { value: "pescatarian", label: "Pescetariano" },
];

const formOpen = ref(false);
const editingId = ref(null);
const saving = ref(false);

const exporting = ref(false);
const exportStatus = ref("");
const exportError = ref(false);

const importInputRef = ref(null);
const importError = ref("");
const importSuccess = ref("");
const pendingBackup = ref(null);
const importMode = ref("merge");
const importing = ref(false);

const form = reactive({
  name: "",
  servings: 2,
  diets: [],
  allergies: [],
  excludedIngredients: [],
});

const canSave = computed(
  () => form.name.trim().length > 0 && form.servings >= 1,
);

function resetForm() {
  form.name = "";
  form.servings = 2;
  form.diets = [];
  form.allergies = [];
  form.excludedIngredients = [];
  editingId.value = null;
}

function openCreateForm() {
  resetForm();
  formOpen.value = true;
}

function openEditForm(perfil) {
  editingId.value = perfil.id;
  form.name = perfil.name;
  form.servings = perfil.servings ?? 2;
  form.diets = [...(perfil.diets ?? [])];
  form.allergies = [...(perfil.allergies ?? [])];
  form.excludedIngredients = [...(perfil.excludedIngredients ?? [])];
  formOpen.value = true;
}

function cancelForm() {
  formOpen.value = false;
  resetForm();
}

async function saveProfile() {
  if (!canSave.value || saving.value) return;
  saving.value = true;
  try {
    const payload = {
      name: form.name.trim(),
      servings: form.servings,
      diets: [...form.diets],
      allergies: [...form.allergies],
      excludedIngredients: [...form.excludedIngredients],
    };

    if (editingId.value !== null) {
      await profiles.updateProfile(editingId.value, payload);
    } else {
      await profiles.createProfile(payload);
    }

    formOpen.value = false;
    resetForm();
  } finally {
    saving.value = false;
  }
}

async function removeProfile(id) {
  await profiles.deleteProfile(id);
}

async function handleExportJson() {
  if (exporting.value) return;
  exporting.value = true;
  exportError.value = false;
  exportStatus.value = "";
  try {
    const { filename } = await exportAllDataToJson();
    exportStatus.value = `Cópia de segurança exportada (${filename}).`;
  } catch (err) {
    exportError.value = true;
    exportStatus.value = "Não foi possível exportar os dados para JSON.";
    console.error("Erro ao exportar dados:", err);
  } finally {
    exporting.value = false;
  }
}

function triggerImportPicker() {
  importInputRef.value?.click();
}

async function handleImportFileChange(event) {
  const file = event.target?.files?.[0] ?? null;
  importError.value = "";
  importSuccess.value = "";
  pendingBackup.value = null;

  if (!file) return;

  const result = await readBackupFile(file);
  if (!result.valid) {
    importError.value = result.error;
    if (importInputRef.value) {
      importInputRef.value.value = "";
    }
    return;
  }

  pendingBackup.value = {
    filename: result.filename,
    data: result.data,
    summary: result.summary,
  };
}

function cancelImport() {
  pendingBackup.value = null;
  importError.value = "";
  if (importInputRef.value) {
    importInputRef.value.value = "";
  }
}

async function reloadProfilesState() {
  const all = await db.profiles.toArray();
  const savedActiveId = Number(
    localStorage.getItem("smartpantry.activeProfileId"),
  );
  const active =
    all.find((p) => p.id === savedActiveId) ??
    all.find((p) => p.isDefault) ??
    all[0] ??
    null;

  if (typeof profiles.loadProfiles === "function") {
    await profiles.loadProfiles();
  } else if (typeof profiles.fetchProfiles === "function") {
    await profiles.fetchProfiles();
  } else if (typeof profiles.init === "function") {
    await profiles.init();
  }

  try {
    profiles.profiles = all;
  } catch {
    // Store gerida por computed/liveQuery
  }
  try {
    if ("activeProfileId" in profiles) {
      profiles.activeProfileId = active?.id ?? null;
    }
  } catch {
    // Store gerida por computed/liveQuery
  }
}

async function handleConfirmImport() {
  if (!pendingBackup.value || importing.value) return;
  importing.value = true;
  importError.value = "";
  importSuccess.value = "";

  try {
    if (importMode.value === "overwrite") {
      await importBackupOverwrite(pendingBackup.value.data);
      await reloadProfilesState();
      importSuccess.value =
        "Dados substituídos com sucesso a partir da cópia de segurança.";
    } else {
      await importBackupMerge(pendingBackup.value.data);
      await reloadProfilesState();
      importSuccess.value = "Dados combinados com sucesso sem duplicados.";
    }

    pendingBackup.value = null;
    if (importInputRef.value) {
      importInputRef.value.value = "";
    }
  } catch (err) {
    importError.value =
      err?.message || "Não foi possível concluir a importação.";
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <main
    class="mx-auto max-w-2xl space-y-10 px-4 pt-5 sm:px-6 md:pt-8"
    data-testid="settings-view"
  >
    <header>
      <button
        type="button"
        class="back-link mb-5"
        data-testid="settings-back-btn"
        @click="router.push({ name: 'home' })"
      >
        <svg class="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
        Voltar
      </button>
      <h1 class="page-title">Definições</h1>
      <p class="page-subtitle">Perfis da casa e cópias de segurança dos teus dados.</p>
    </header>

    <section class="space-y-4">
      <div class="flex items-end justify-between gap-4">
        <div>
          <h2 class="text-xl font-bold text-gray-900">
            Perfis familiares
          </h2>
          <p class="mt-1 text-sm text-gray-500">
            Doses habituais, dietas, alergias e exclusões de cada pessoa.
          </p>
        </div>
        <button
          type="button"
          class="btn-primary h-10 shrink-0 whitespace-nowrap px-4 text-sm"
          data-testid="new-profile-btn"
          @click="openCreateForm"
        >
          + Novo perfil
        </button>
      </div>

      <form
        v-if="formOpen"
        class="card space-y-5 ring-2 ring-green-500/30"
        data-testid="profile-form"
        @submit.prevent="saveProfile"
      >
        <h3 class="text-lg font-bold text-gray-900">
          {{ editingId !== null ? "Editar Perfil" : "Novo Perfil" }}
        </h3>

        <label class="block">
          <span class="field-label">Nome do perfil</span>
          <input
            v-model="form.name"
            type="text"
            placeholder="Ex: Ana"
            data-testid="profile-name"
            class="mt-1.5 w-full"
          />
        </label>

        <div>
          <span class="field-label">Doses habituais</span>
          <div class="mt-1.5 flex items-center gap-4">
            <button
              type="button"
              data-testid="servings-minus"
              class="h-10 w-10 rounded-full border border-gray-300 bg-surface text-lg font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
              :disabled="form.servings <= 1"
              @click="form.servings--"
            >
              −
            </button>
            <span class="tabular min-w-6 text-center font-display text-2xl font-bold" data-testid="servings-value">
              {{ form.servings }}
            </span>
            <button
              type="button"
              data-testid="servings-plus"
              class="h-10 w-10 rounded-full border border-gray-300 bg-surface text-lg font-semibold text-gray-700 hover:bg-gray-50"
              @click="form.servings++"
            >
              +
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <span class="field-label block">Estilo alimentar</span>
          <label
            v-for="d in DIETS"
            :key="d.value"
            class="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-gray-200 px-3 text-sm font-medium text-gray-800 hover:border-gray-300 has-[:checked]:border-green-500 has-[:checked]:bg-green-50"
          >
            <input
              v-model="form.diets"
              type="checkbox"
              :value="d.value"
              :data-testid="`diet-${d.value}`"
            />
            {{ d.label }}
          </label>
        </div>

        <TagInput v-model="form.allergies" label="Alergias" testid="allergy" />
        <TagInput
          v-model="form.excludedIngredients"
          label="Ingredientes excluídos"
          testid="excluded"
        />

        <div class="flex gap-3 pt-2">
          <button
            type="button"
            class="btn-secondary flex-1"
            data-testid="cancel-profile-btn"
            @click="cancelForm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            class="btn-primary flex-1"
            :disabled="!canSave || saving"
            data-testid="save-profile-btn"
          >
            Guardar
          </button>
        </div>
      </form>

      <div class="space-y-3" data-testid="profiles-list">
        <article
          v-for="perfil in profiles.profiles"
          :key="perfil.id"
          class="rounded-[1.25rem] border border-gray-200 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5"
          data-testid="profile-card"
          :data-profile-name="perfil.name"
        >
          <div class="flex items-start gap-3">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100 font-display text-lg font-bold text-green-800" aria-hidden="true">{{ perfil.name.charAt(0).toUpperCase() }}</span>
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-1.5">
                <h3 class="mr-1 text-lg font-bold text-gray-900">
                  {{ perfil.name }}
                </h3>
                <span
                  v-if="perfil.id === profiles.activeProfile?.id"
                  class="rounded-full bg-green-600 px-2 py-0.5 text-xs font-semibold text-white"
                >
                  Ativo
                </span>
                <span
                  v-if="perfil.isDefault"
                  class="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
                >
                  Predefinido
                </span>
              </div>
              <p class="m-0 mt-0.5 text-sm text-gray-600">
                {{ perfil.servings }}
                {{ perfil.servings === 1 ? "dose" : "doses" }}
              </p>

              <div
                v-if="
                  perfil.diets?.length ||
                  perfil.allergies?.length ||
                  perfil.excludedIngredients?.length
                "
                class="mt-3 flex flex-wrap gap-1.5 text-xs"
              >
                <span
                  v-for="diet in perfil.diets"
                  :key="diet"
                  class="rounded-md bg-green-50 px-2 py-0.5 font-medium text-green-800"
                >
                  {{ diet }}
                </span>
                <span
                  v-for="allergy in perfil.allergies"
                  :key="allergy"
                  class="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-900"
                >
                  Alergia: {{ allergy }}
                </span>
                <span
                  v-for="excl in perfil.excludedIngredients"
                  :key="excl"
                  class="rounded-md bg-gray-100 px-2 py-0.5 font-medium text-gray-700"
                >
                  Sem {{ excl }}
                </span>
              </div>
            </div>

            <div class="flex shrink-0 items-center gap-1">
              <button
                type="button"
                class="h-8 rounded-lg border border-gray-200 px-3 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                data-testid="edit-profile-btn"
                @click="openEditForm(perfil)"
              >
                Editar
              </button>
              <button
                type="button"
                class="h-8 rounded-lg px-3 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="profiles.profiles.length <= 1"
                data-testid="delete-profile-btn"
                @click="removeProfile(perfil.id)"
              >
                Eliminar
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="card space-y-4" data-testid="appearance-section">
      <div>
        <h2 class="text-xl font-bold text-gray-900">Aparência</h2>
        <p class="mt-1 text-sm text-gray-500">
          O modo automático segue o tema do teu telemóvel ou computador.
        </p>
      </div>
      <div class="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1" role="radiogroup" aria-label="Tema">
        <button
          v-for="opcao in THEME_CHOICES"
          :key="opcao.value"
          type="button"
          role="radio"
          :aria-checked="themePreference === opcao.value"
          :data-testid="`theme-${opcao.value}`"
          class="h-10 rounded-lg text-sm font-semibold transition-colors"
          :class="
            themePreference === opcao.value
              ? 'bg-surface text-gray-900 shadow-sm'
              : 'text-gray-500 hover:text-gray-800'
          "
          @click="setTheme(opcao.value)"
        >
          {{ opcao.label }}
        </button>
      </div>
    </section>

    <section
      class="card space-y-4"
      data-testid="backup-section"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold text-gray-900">
            Dados e cópia de segurança
          </h2>
          <p class="mt-1 text-sm text-gray-500">
            Exporta ou restaura uma cópia em JSON com a tua despensa, perfis e
            preferências.
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="btn-secondary h-10 shrink-0 px-4 text-sm disabled:opacity-50"
            :disabled="exporting"
            data-testid="export-json-btn"
            @click="handleExportJson"
          >
            {{ exporting ? "A exportar..." : "Exportar JSON" }}
          </button>

          <button
            type="button"
            class="btn-secondary h-10 shrink-0 px-4 text-sm"
            data-testid="import-json-btn"
            @click="triggerImportPicker"
          >
            Importar JSON
          </button>

          <input
            ref="importInputRef"
            type="file"
            accept=".json,application/json"
            class="hidden"
            data-testid="import-json-input"
            @change="handleImportFileChange"
          />
        </div>
      </div>

      <p
        v-if="exportStatus"
        class="rounded-xl px-3 py-2 text-sm font-medium"
        :class="
          exportError
            ? 'bg-red-50 text-red-700'
            : 'bg-emerald-50 text-emerald-700'
        "
        data-testid="export-status"
      >
        {{ exportStatus }}
      </p>

      <p
        v-if="importError"
        class="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
        data-testid="import-error"
      >
        {{ importError }}
      </p>

      <p
        v-if="importSuccess"
        class="rounded-xl bg-green-50 px-3 py-2 text-sm font-medium text-green-800"
        data-testid="import-status"
      >
        {{ importSuccess }}
      </p>

      <div
        v-if="pendingBackup"
        class="space-y-3 rounded-2xl border border-gray-200 bg-gray-50 p-4"
        data-testid="import-options-panel"
      >
        <p class="text-sm font-medium text-gray-700" data-testid="import-summary">
          Ficheiro validado: <strong>{{ pendingBackup.filename }}</strong> ({{
            pendingBackup.summary.profilesCount
          }}
          perfis, {{ pendingBackup.summary.pantryCount }} itens na despensa)
        </p>

        <div class="space-y-2 text-sm">
          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-surface p-3 has-[:checked]:border-green-500 has-[:checked]:ring-1 has-[:checked]:ring-green-500"
          >
            <input
              v-model="importMode"
              type="radio"
              value="merge"
              data-testid="import-mode-merge"
              class="mt-0.5"
            />
            <span>
              <strong class="block text-gray-900">Combinar (Merge)</strong>
              <span class="text-gray-500">
                Mantém os dados atuais e adiciona novos registos sem duplicar
              </span>
            </span>
          </label>

          <label
            class="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 bg-surface p-3 has-[:checked]:border-green-500 has-[:checked]:ring-1 has-[:checked]:ring-green-500"
          >
            <input
              v-model="importMode"
              type="radio"
              value="overwrite"
              data-testid="import-mode-overwrite"
              class="mt-0.5"
            />
            <span>
              <strong class="block text-gray-900"
                >Substituir tudo (Overwrite)</strong
              >
              <span class="text-gray-500">
                Apaga os dados locais atuais e restaura exatamente a cópia
              </span>
            </span>
          </label>
        </div>

        <div class="flex justify-end gap-2">
          <button
            type="button"
            class="btn-secondary h-10 px-4 text-sm"
            data-testid="cancel-import-btn"
            @click="cancelImport"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="btn-primary h-10 px-4 text-sm"
            :disabled="importing"
            data-testid="confirm-import-btn"
            @click="handleConfirmImport"
          >
            {{ importing ? "A importar..." : "Confirmar Importação" }}
          </button>
        </div>
      </div>
    </section>
  </main>
</template>