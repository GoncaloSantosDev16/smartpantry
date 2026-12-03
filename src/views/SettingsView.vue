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
    class="mx-auto min-h-screen max-w-lg space-y-8 p-4 pb-12 sm:p-6"
    data-testid="settings-view"
  >
    <header class="flex items-center gap-3">
      <button
        type="button"
        class="rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        data-testid="settings-back-btn"
        @click="router.push({ name: 'home' })"
      >
        ← Voltar
      </button>
      <h1 class="text-2xl font-bold text-gray-900">Definições</h1>
    </header>

    <section class="space-y-4">
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-lg font-semibold text-gray-800">
            Perfis Familiares
          </h2>
          <p class="text-xs text-gray-500">
            Gere doses habituais, dietas, alergias e exclusões
          </p>
        </div>
        <button
          type="button"
          class="rounded-xl bg-[#42b883] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#38a373]"
          data-testid="new-profile-btn"
          @click="openCreateForm"
        >
          + Novo Perfil
        </button>
      </div>

      <form
        v-if="formOpen"
        class="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
        data-testid="profile-form"
        @submit.prevent="saveProfile"
      >
        <h3 class="text-base font-bold text-gray-900">
          {{ editingId !== null ? "Editar Perfil" : "Novo Perfil" }}
        </h3>

        <label class="block">
          <span class="text-sm font-medium text-gray-700">Nome do perfil</span>
          <input
            v-model="form.name"
            type="text"
            placeholder="Ex: Ana"
            data-testid="profile-name"
            class="mt-1 w-full rounded-lg border border-gray-300 p-2.5 text-sm"
          />
        </label>

        <div>
          <span class="text-sm font-medium text-gray-700">Doses habituais</span>
          <div class="mt-1 flex items-center gap-4">
            <button
              type="button"
              data-testid="servings-minus"
              class="h-10 w-10 rounded-full border border-gray-300 text-lg disabled:opacity-40"
              :disabled="form.servings <= 1"
              @click="form.servings--"
            >
              −
            </button>
            <span class="text-lg font-semibold" data-testid="servings-value">
              {{ form.servings }}
            </span>
            <button
              type="button"
              data-testid="servings-plus"
              class="h-10 w-10 rounded-full border border-gray-300 text-lg"
              @click="form.servings++"
            >
              +
            </button>
          </div>
        </div>

        <div class="space-y-2">
          <span class="block text-sm font-medium text-gray-700"
            >Estilo alimentar</span
          >
          <label
            v-for="d in DIETS"
            :key="d.value"
            class="flex items-center gap-3 rounded-lg border border-gray-200 p-2.5 text-sm"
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
            class="flex-1 rounded-xl border border-gray-300 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            data-testid="cancel-profile-btn"
            @click="cancelForm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            class="flex-1 rounded-xl bg-[#42b883] py-2.5 text-sm font-semibold text-white hover:bg-[#38a373] disabled:opacity-50"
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
          class="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
          data-testid="profile-card"
          :data-profile-name="perfil.name"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-base font-bold text-gray-900">
                  {{ perfil.name }}
                </h3>
                <span
                  v-if="perfil.id === profiles.activeProfile?.id"
                  class="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800"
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
              <p class="mt-1 text-sm text-gray-600">
                {{ perfil.servings }}
                {{ perfil.servings === 1 ? "dose" : "doses" }}
              </p>
            </div>

            <div class="flex items-center gap-2">
              <button
                type="button"
                class="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                data-testid="edit-profile-btn"
                @click="openEditForm(perfil)"
              >
                Editar
              </button>
              <button
                type="button"
                class="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                :disabled="profiles.profiles.length <= 1"
                data-testid="delete-profile-btn"
                @click="removeProfile(perfil.id)"
              >
                Eliminar
              </button>
            </div>
          </div>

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
              class="rounded-full bg-emerald-50 px-2.5 py-0.5 text-emerald-700"
            >
              {{ diet }}
            </span>
            <span
              v-for="allergy in perfil.allergies"
              :key="allergy"
              class="rounded-full bg-amber-50 px-2.5 py-0.5 text-amber-800"
            >
              Alergia: {{ allergy }}
            </span>
            <span
              v-for="excl in perfil.excludedIngredients"
              :key="excl"
              class="rounded-full bg-gray-100 px-2.5 py-0.5 text-gray-700"
            >
              Sem {{ excl }}
            </span>
          </div>
        </article>
      </div>
    </section>

    <section
      class="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm"
      data-testid="backup-section"
    >
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-lg font-semibold text-gray-800">
            Dados e Cópia de Segurança
          </h2>
          <p class="text-xs text-gray-500">
            Exporta ou restaura uma cópia em JSON com a tua despensa, perfis e
            preferências
          </p>
        </div>

        <div class="flex items-center gap-2">
          <button
            type="button"
            class="shrink-0 rounded-xl border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50 disabled:opacity-50"
            :disabled="exporting"
            data-testid="export-json-btn"
            @click="handleExportJson"
          >
            {{ exporting ? "A exportar..." : "Exportar JSON" }}
          </button>

          <button
            type="button"
            class="shrink-0 rounded-xl border border-emerald-600 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-700 shadow-sm hover:bg-emerald-100"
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
        class="rounded-lg px-3 py-2 text-xs font-medium"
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
        class="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
        data-testid="import-error"
      >
        {{ importError }}
      </p>

      <p
        v-if="importSuccess"
        class="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700"
        data-testid="import-status"
      >
        {{ importSuccess }}
      </p>

      <div
        v-if="pendingBackup"
        class="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-3"
        data-testid="import-options-panel"
      >
        <p class="text-xs font-medium text-gray-700" data-testid="import-summary">
          Ficheiro validado: <strong>{{ pendingBackup.filename }}</strong> ({{
            pendingBackup.summary.profilesCount
          }}
          perfis, {{ pendingBackup.summary.pantryCount }} itens na despensa)
        </p>

        <div class="space-y-2 text-xs">
          <label
            class="flex cursor-pointer items-start gap-2 rounded-lg border border-gray-200 bg-white p-2.5"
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
            class="flex cursor-pointer items-start gap-2 rounded-lg border border-gray-200 bg-white p-2.5"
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
            class="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
            data-testid="cancel-import-btn"
            @click="cancelImport"
          >
            Cancelar
          </button>
          <button
            type="button"
            class="rounded-lg bg-[#42b883] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#38a373] disabled:opacity-50"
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