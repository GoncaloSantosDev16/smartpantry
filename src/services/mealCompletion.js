// US-23 — Fecho da refeição: guardar a receita (se ainda não estiver guardada) e
// contá-la como cozinhada. Usado pelo resumo de ingredientes consumidos (US-21 / US-22).

/**
 * SCRUM-164 — Guarda a receita nas receitas guardadas, se ainda não estiver e o
 * utilizador quiser. Receitas do Spoonacular já guardadas não se duplicam.
 * Devolve { recipe, savedNow }: a receita com id (se foi guardada) ou a original.
 */
export async function saveRecipeOnFinish(recipesStore, recipe, { save = true } = {}) {
  if (!recipe || recipe.id !== undefined || !save) return { recipe, savedNow: false }
  const existedBefore =
    recipe.externalId !== undefined &&
    Array.isArray(recipesStore?.recipes) &&
    recipesStore.recipes.some((r) => r.source === recipe.source && r.externalId === recipe.externalId)
  const saved = await recipesStore.saveRecipe(recipe, { source: recipe.source })
  recipesStore.clearPreview() // já não é uma pré-visualização: passou a estar guardada
  return { recipe: saved, savedNow: !existedBefore }
}

/**
 * SCRUM-165 — Conta mais uma vez cozinhada (só receitas guardadas).
 * Devolve o novo número de vezes, ou null se a receita não estiver guardada.
 */
export async function countCooked(recipesStore, recipe) {
  if (recipe?.id === undefined) return null
  await recipesStore.markCooked(recipe.id)
  const updated = await recipesStore.getById(recipe.id)
  return updated?.timesCooked ?? null
}
