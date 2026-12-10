<script setup>
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import TagInput from '@/components/TagInput.vue'
import AppLogo from '@/components/AppLogo.vue'
import { useProfilesStore } from '@/stores/profiles'

const router = useRouter()
const profiles = useProfilesStore()
const step = ref(1)
const totalSteps = 3
const saving = ref(false)

const DIETS = [
  { value: 'vegetarian', label: 'Vegetariano' },
  { value: 'vegan', label: 'Vegano' },
  { value: 'pescatarian', label: 'Pescetariano' },
]

const form = reactive({
  name: 'Casa',
  servings: 2,
  diets: [],
  allergies: [],
  excludedIngredients: [],
})

const canContinue = computed(() => {
  if (step.value === 1) return form.name.trim().length > 0 && form.servings >= 1
  return true
})

async function finish() {
  if (saving.value) return
  saving.value = true
  try {
    await profiles.createProfile({
      name: form.name.trim(),
      servings: form.servings,
      diets: [...form.diets],
      allergies: [...form.allergies],
      excludedIngredients: [...form.excludedIngredients],
    })
    router.push({ name: 'home' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <main
    class="mx-auto flex min-h-[100dvh] max-w-md flex-col px-5 pb-6 pt-8 sm:justify-center sm:py-12"
    data-testid="onboarding"
  >
    <div class="flex flex-1 flex-col sm:flex-none sm:rounded-[1.75rem] sm:border sm:border-gray-200 sm:bg-surface sm:p-8 sm:shadow-[var(--shadow-card)]">
      <div class="mb-8 flex items-center justify-between gap-3">
        <p class="m-0">
          <AppLogo size="md" />
        </p>
        <p class="m-0 text-sm font-medium text-gray-500" data-testid="onboarding-step">
          Passo {{ step }} de {{ totalSteps }}
        </p>
      </div>

      <div class="mb-8 flex gap-1.5" aria-hidden="true">
        <span
          v-for="n in totalSteps"
          :key="n"
          class="h-1.5 flex-1 rounded-full transition-colors duration-300"
          :class="n <= step ? 'bg-green-600' : 'bg-gray-200'"
        />
      </div>

      <section class="flex-1 space-y-5">
        <template v-if="step === 1">
          <div>
            <AppLogo size="lg" :show-name="false" class="mb-6" />
            <h1 class="page-title">Bem-vindo ao SmartPantry</h1>
            <p class="page-subtitle">Cria o perfil da tua casa. Podes mudar tudo mais tarde nas definições.</p>
          </div>
          <label class="block">
            <span class="field-label">Nome do perfil</span>
            <input
              v-model="form.name"
              data-testid="profile-name"
              class="mt-1.5 w-full"
              placeholder="Ex: Casa"
            />
          </label>
          <div>
            <span class="field-label">Doses habituais</span>
            <div class="mt-1.5 flex items-center gap-5">
              <button
                type="button"
                data-testid="servings-minus"
                class="h-12 w-12 rounded-full border border-gray-300 bg-surface text-xl font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                :disabled="form.servings <= 1"
                @click="form.servings--"
              >
                −
              </button>
              <span class="tabular min-w-8 text-center font-display text-3xl font-bold" data-testid="servings-value">
                {{ form.servings }}
              </span>
              <button
                type="button"
                data-testid="servings-plus"
                class="h-12 w-12 rounded-full border border-gray-300 bg-surface text-xl font-semibold text-gray-700 hover:bg-gray-50"
                @click="form.servings++"
              >
                +
              </button>
            </div>
          </div>
        </template>

        <template v-else-if="step === 2">
          <div>
            <h1 class="page-title">Estilo alimentar</h1>
            <p class="page-subtitle">As receitas sugeridas vão respeitar o que escolheres.</p>
          </div>
          <div class="space-y-2">
            <label
              v-for="d in DIETS"
              :key="d.value"
              class="flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border border-gray-200 bg-surface px-4 font-medium text-gray-800 transition-colors hover:border-gray-300 has-[:checked]:border-green-500 has-[:checked]:bg-green-50"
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
        </template>

        <template v-else>
          <div>
            <h1 class="page-title">Alergias e exclusões</h1>
            <p class="page-subtitle">Ingredientes que nunca devem aparecer nas receitas.</p>
          </div>
          <TagInput v-model="form.allergies" label="Alergias" testid="allergy" />
          <TagInput
            v-model="form.excludedIngredients"
            label="Ingredientes excluídos"
            testid="excluded"
          />
        </template>
      </section>

      <footer class="mt-8 flex gap-3">
        <button
          v-if="step > 1"
          type="button"
          data-testid="onboarding-back"
          class="btn-secondary flex-1"
          @click="step--"
        >
          Voltar
        </button>
        <button
          v-if="step < totalSteps"
          type="button"
          data-testid="onboarding-next"
          class="btn-primary flex-[2]"
          :disabled="!canContinue"
          @click="step++"
        >
          Continuar
        </button>
        <button
          v-else
          type="button"
          data-testid="onboarding-finish"
          class="btn-primary flex-[2]"
          :disabled="saving"
          @click="finish"
        >
          Concluir
        </button>
      </footer>
    </div>
  </main>
</template>
