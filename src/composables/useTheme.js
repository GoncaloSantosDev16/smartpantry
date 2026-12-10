import { computed, ref } from 'vue'

// Tema claro / escuro da app.
// A escolha ('light', 'dark' ou 'system') fica guardada neste dispositivo.
// Com 'system' segue o tema do sistema operativo e muda quando ele muda.
// O index.html aplica o tema guardado antes de a página aparecer.

export const THEME_STORAGE_KEY = 'smartpantry-theme'
export const THEME_OPTIONS = ['light', 'dark', 'system']

const THEME_COLORS = { light: '#f2f5f1', dark: '#0f1512' }

function lerEscolha() {
  try {
    const guardada = globalThis.localStorage?.getItem(THEME_STORAGE_KEY)
    return THEME_OPTIONS.includes(guardada) ? guardada : 'system'
  } catch {
    return 'system'
  }
}

function consultaSistema() {
  return globalThis.matchMedia?.('(prefers-color-scheme: dark)') ?? null
}

// Estado partilhado por todos os componentes que usam o tema.
const preference = ref(lerEscolha())
const systemDark = ref(Boolean(consultaSistema()?.matches))
let aOuvirSistema = false

/** Tema efetivo ('light' ou 'dark') para uma escolha e o tema do sistema. */
export function resolveTheme(escolha, sistemaEscuro) {
  if (escolha === 'dark' || escolha === 'light') return escolha
  return sistemaEscuro ? 'dark' : 'light'
}

function aplicar() {
  const tema = resolveTheme(preference.value, systemDark.value)
  const raiz = globalThis.document?.documentElement
  if (!raiz) return
  raiz.dataset.theme = tema
  const meta = globalThis.document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', THEME_COLORS[tema])
}

function ouvirSistema() {
  if (aOuvirSistema) return
  const consulta = consultaSistema()
  if (!consulta?.addEventListener) return
  consulta.addEventListener('change', (evento) => {
    systemDark.value = evento.matches
    aplicar()
  })
  aOuvirSistema = true
}

export function useTheme() {
  ouvirSistema()

  const theme = computed(() => resolveTheme(preference.value, systemDark.value))
  const isDark = computed(() => theme.value === 'dark')

  function setTheme(escolha) {
    if (!THEME_OPTIONS.includes(escolha)) return
    preference.value = escolha
    try {
      globalThis.localStorage?.setItem(THEME_STORAGE_KEY, escolha)
    } catch {
      // Sem armazenamento (modo privado): o tema vale só até fechar a app.
    }
    aplicar()
  }

  /** Alterna entre claro e escuro (sai do modo "sistema"). */
  function toggleTheme() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  return { preference, theme, isDark, setTheme, toggleTheme }
}
