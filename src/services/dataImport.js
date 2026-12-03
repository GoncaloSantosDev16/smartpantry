import { db } from "@/db";

const APP_STORAGE_PREFIX = "smartpantry.";
const SUPPORTED_VERSIONS = [1];

function isPlainObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * SCRUM-172 — Faz parse de uma string JSON e valida se respeita o esquema
 * de cópia de segurança do SmartPantry.
 */
export function parseAndValidateBackup(rawText) {
  if (typeof rawText !== "string" || rawText.trim().length === 0) {
    return {
      valid: false,
      error: "O ficheiro selecionado está vazio ou é inválido.",
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      error: "Ficheiro JSON inválido ou corrompido.",
    };
  }

  if (!isPlainObject(parsed)) {
    return {
      valid: false,
      error: "Esquema inválido: a raiz do JSON tem de ser um objeto.",
    };
  }

  if (parsed.app !== "SmartPantry") {
    return {
      valid: false,
      error: "Esquema inválido: o ficheiro não pertence ao SmartPantry.",
    };
  }

  if (
    typeof parsed.version !== "number" ||
    !SUPPORTED_VERSIONS.includes(parsed.version)
  ) {
    return {
      valid: false,
      error: "Esquema inválido: versão de cópia de segurança não suportada.",
    };
  }

  if (!isPlainObject(parsed.indexedDB)) {
    return {
      valid: false,
      error: "Esquema inválido: secção indexedDB em falta ou incorreta.",
    };
  }

  const tables = Object.keys(parsed.indexedDB);
  for (const tableName of tables) {
    if (!Array.isArray(parsed.indexedDB[tableName])) {
      return {
        valid: false,
        error: `Esquema inválido: a tabela "${tableName}" tem de ser uma lista.`,
      };
    }
  }

  if (!isPlainObject(parsed.localStorage)) {
    return {
      valid: false,
      error: "Esquema inválido: secção localStorage em falta ou incorreta.",
    };
  }

  const profilesCount = Array.isArray(parsed.indexedDB.profiles)
    ? parsed.indexedDB.profiles.length
    : 0;
  const pantryCount = Array.isArray(parsed.indexedDB.pantryItems)
    ? parsed.indexedDB.pantryItems.length
    : Array.isArray(parsed.indexedDB.pantry)
      ? parsed.indexedDB.pantry.length
      : 0;

  return {
    valid: true,
    data: parsed,
    summary: {
      tables,
      profilesCount,
      pantryCount,
      exportedAt: parsed.exportedAt ?? null,
    },
  };
}

function readTextFallback(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Erro ao ler o ficheiro."));
    reader.readAsText(file);
  });
}

/**
 * Lê um File selecionado no browser e valida o seu conteúdo JSON.
 */
export async function readBackupFile(file) {
  if (!file) {
    return {
      valid: false,
      error: "Nenhum ficheiro selecionado.",
    };
  }

  try {
    const text =
      typeof file.text === "function"
        ? await file.text()
        : await readTextFallback(file);

    const validation = parseAndValidateBackup(text);
    return {
      ...validation,
      filename: file.name ?? "backup.json",
    };
  } catch {
    return {
      valid: false,
      error: "Não foi possível ler o ficheiro selecionado.",
    };
  }
}

function validateBackupObject(backupData) {
  if (!isPlainObject(backupData)) {
    throw new Error("Esquema inválido: dados de cópia de segurança incorretos.");
  }
  const check = parseAndValidateBackup(JSON.stringify(backupData));
  if (!check.valid) {
    throw new Error(check.error);
  }
  return check.data;
}

/**
 * SCRUM-173 — Substitui integralmente os dados locais pelos da cópia de segurança,
 * preservando os IDs originais via bulkPut para manter intactas as referências
 * entre collections.recipeIds e recipes, bem como smartpantry.activeProfileId.
 */
export async function importBackupOverwrite(backupData) {
  const validBackup = validateBackupObject(backupData);

  await db.transaction("rw", db.tables, async () => {
    for (const table of db.tables) {
      await table.clear();
      const rows = validBackup.indexedDB[table.name];
      if (Array.isArray(rows) && rows.length > 0) {
        await table.bulkPut(rows);
      }
    }
  });

  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(APP_STORAGE_PREFIX)) {
      keysToRemove.push(key);
    }
  }
  for (const key of keysToRemove) {
    localStorage.removeItem(key);
  }

  for (const [key, value] of Object.entries(validBackup.localStorage)) {
    if (key.startsWith(APP_STORAGE_PREFIX) && typeof value === "string") {
      localStorage.setItem(key, value);
    }
  }
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function nextNumericId(usedIds) {
  let max = 0;
  for (const id of usedIds) {
    if (typeof id === "number" && id > max) {
      max = id;
    }
  }
  const next = max + 1;
  usedIds.add(next);
  return next;
}

async function mergeByKey(table, incomingRows, keyFn) {
  const existingRows = await table.toArray();
  const seenKeys = new Set(existingRows.map(keyFn).filter(Boolean));
  const usedIds = new Set(
    existingRows.map((r) => r.id).filter((id) => typeof id === "number"),
  );

  const candidates = [];
  for (const row of incomingRows) {
    const key = keyFn(row);
    if (key && seenKeys.has(key)) continue;
    if (key) seenKeys.add(key);
    candidates.push(row);
  }

  const availableIds = new Set();
  for (const row of candidates) {
    if (
      typeof row.id === "number" &&
      !usedIds.has(row.id) &&
      !availableIds.has(row.id)
    ) {
      availableIds.add(row.id);
      usedIds.add(row.id);
    }
  }

  const toPut = candidates.map((row) => {
    const finalId =
      typeof row.id === "number" && availableIds.has(row.id)
        ? (availableIds.delete(row.id), row.id)
        : nextNumericId(usedIds);
    return { ...row, id: finalId };
  });

  if (toPut.length > 0) {
    await table.bulkPut(toPut);
  }
}

async function mergeItemsWithQuantity(table, incomingRows) {
  const existingRows = await table.toArray();
  const makeKey = (item) =>
    `${normalizeText(item.name)}::${normalizeText(item.unit)}`;

  const byKey = new Map();
  for (const item of existingRows) {
    const k = makeKey(item);
    if (k !== "::") byKey.set(k, { ...item });
  }

  const usedIds = new Set(
    existingRows.map((r) => r.id).filter((id) => typeof id === "number"),
  );

  const updatedMap = new Map();
  const newItems = [];

  for (const row of incomingRows) {
    const k = makeKey(row);
    const existing = k !== "::" ? byKey.get(k) : undefined;
    if (existing) {
      existing.quantity =
        (Number(existing.quantity) || 0) + (Number(row.quantity) || 0);
      updatedMap.set(existing.id, existing);
    } else {
      if (k !== "::") byKey.set(k, { ...row });
      newItems.push(row);
    }
  }

  const availableIds = new Set();
  for (const row of newItems) {
    if (
      typeof row.id === "number" &&
      !usedIds.has(row.id) &&
      !availableIds.has(row.id)
    ) {
      availableIds.add(row.id);
      usedIds.add(row.id);
    }
  }

  const toPut = [...updatedMap.values()];
  for (const row of newItems) {
    const finalId =
      typeof row.id === "number" && availableIds.has(row.id)
        ? (availableIds.delete(row.id), row.id)
        : nextNumericId(usedIds);
    toPut.push({ ...row, id: finalId });
  }

  if (toPut.length > 0) {
    await table.bulkPut(toPut);
  }
}

/**
 * SCRUM-174 — Combina os dados da cópia de segurança com os dados locais sem duplicar
 * registos, preservando IDs livres via bulkPut e remapeando collections.recipeIds
 * quando ocorre colisão de IDs em receitas novas.
 */
export async function importBackupMerge(backupData) {
  const validBackup = validateBackupObject(backupData);
  const tablesByName = Object.fromEntries(db.tables.map((t) => [t.name, t]));

  await db.transaction("rw", db.tables, async () => {
    if (tablesByName.profiles && Array.isArray(validBackup.indexedDB.profiles)) {
      await mergeByKey(
        tablesByName.profiles,
        validBackup.indexedDB.profiles,
        (p) => normalizeText(p.name),
      );
    }

    if (
      tablesByName.categories &&
      Array.isArray(validBackup.indexedDB.categories)
    ) {
      await mergeByKey(
        tablesByName.categories,
        validBackup.indexedDB.categories,
        (c) => normalizeText(c.name),
      );
    }

    if (
      tablesByName.pantryItems &&
      Array.isArray(validBackup.indexedDB.pantryItems)
    ) {
      await mergeItemsWithQuantity(
        tablesByName.pantryItems,
        validBackup.indexedDB.pantryItems,
      );
    }

    if (
      tablesByName.shoppingItems &&
      Array.isArray(validBackup.indexedDB.shoppingItems)
    ) {
      await mergeItemsWithQuantity(
        tablesByName.shoppingItems,
        validBackup.indexedDB.shoppingItems,
      );
    }

    const recipeIdMap = new Map();
    if (tablesByName.recipes && Array.isArray(validBackup.indexedDB.recipes)) {
      const existingRecipes = await tablesByName.recipes.toArray();
      const byTitle = new Map(
        existingRecipes.map((r) => [normalizeText(r.title ?? r.name), r]),
      );
      const usedIds = new Set(
        existingRecipes.map((r) => r.id).filter((id) => typeof id === "number"),
      );

      const newRecipes = [];
      for (const incoming of validBackup.indexedDB.recipes) {
        const key = normalizeText(incoming.title ?? incoming.name);
        const existing = key ? byTitle.get(key) : undefined;
        if (existing) {
          if (incoming.id !== undefined) {
            recipeIdMap.set(incoming.id, existing.id);
          }
        } else {
          newRecipes.push(incoming);
        }
      }

      const availableForNew = new Set();
      for (const item of newRecipes) {
        if (
          typeof item.id === "number" &&
          !usedIds.has(item.id) &&
          !availableForNew.has(item.id)
        ) {
          availableForNew.add(item.id);
          usedIds.add(item.id);
        }
      }

      const toInsert = [];
      for (const item of newRecipes) {
        const finalId =
          typeof item.id === "number" && availableForNew.has(item.id)
            ? (availableForNew.delete(item.id), item.id)
            : nextNumericId(usedIds);
        if (item.id !== undefined) {
          recipeIdMap.set(item.id, finalId);
        }
        toInsert.push({ ...item, id: finalId });
      }

      if (toInsert.length > 0) {
        await tablesByName.recipes.bulkPut(toInsert);
      }
    }

    if (
      tablesByName.collections &&
      Array.isArray(validBackup.indexedDB.collections)
    ) {
      const existingCollections = await tablesByName.collections.toArray();
      const byName = new Map(
        existingCollections.map((c) => [normalizeText(c.name), c]),
      );
      const usedIds = new Set(
        existingCollections
          .map((c) => c.id)
          .filter((id) => typeof id === "number"),
      );

      const newCollections = [];
      const updatedCollections = [];

      for (const incoming of validBackup.indexedDB.collections) {
        const remappedIds = Array.isArray(incoming.recipeIds)
          ? Array.from(
              new Set(
                incoming.recipeIds.map((oldId) =>
                  recipeIdMap.has(oldId) ? recipeIdMap.get(oldId) : oldId,
                ),
              ),
            )
          : [];

        const key = normalizeText(incoming.name);
        const existing = key ? byName.get(key) : undefined;
        if (existing) {
          const mergedRecipeIds = Array.from(
            new Set([...(existing.recipeIds ?? []), ...remappedIds]),
          );
          const merged = { ...existing, recipeIds: mergedRecipeIds };
          byName.set(key, merged);
          updatedCollections.push(merged);
        } else {
          newCollections.push({ ...incoming, recipeIds: remappedIds });
        }
      }

      const availableForNew = new Set();
      for (const col of newCollections) {
        if (
          typeof col.id === "number" &&
          !usedIds.has(col.id) &&
          !availableForNew.has(col.id)
        ) {
          availableForNew.add(col.id);
          usedIds.add(col.id);
        }
      }

      const toPut = [...updatedCollections];
      for (const col of newCollections) {
        const finalId =
          typeof col.id === "number" && availableForNew.has(col.id)
            ? (availableForNew.delete(col.id), col.id)
            : nextNumericId(usedIds);
        toPut.push({ ...col, id: finalId });
      }

      if (toPut.length > 0) {
        await tablesByName.collections.bulkPut(toPut);
      }
    }
  });

  for (const [key, value] of Object.entries(validBackup.localStorage)) {
    if (
      key.startsWith(APP_STORAGE_PREFIX) &&
      typeof value === "string" &&
      localStorage.getItem(key) === null
    ) {
      localStorage.setItem(key, value);
    }
  }
}