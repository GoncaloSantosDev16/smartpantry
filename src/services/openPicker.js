// Abre o seletor nativo (calendário) de um campo de data ao carregar em qualquer
// parte do campo, e não só no ícone. Navegadores sem showPicker() ignoram.
export function openPicker(event) {
  const campo = event?.currentTarget ?? event?.target
  if (!campo || campo.disabled || campo.readOnly || typeof campo.showPicker !== 'function') return false
  try {
    campo.showPicker()
    return true
  } catch {
    // Alguns contextos (iframes, sem gesto do utilizador) não deixam abrir: fica o comportamento normal
    return false
  }
}
