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