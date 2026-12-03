import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/db";
import {
  parseAndValidateBackup,
  readBackupFile,
  importBackupOverwrite,
  importBackupMerge,
} from "./dataImport";

function criarBackupValido(overrides = {}) {
  return {
    app: "SmartPantry",
    version: 1,
    exportedAt: "2026-12-02T10:00:00.000Z",
    indexedDB: {
      profiles: [{ id: 1, name: "Casa", servings: 2 }],
      pantry: [{ id: 10, name: "Arroz", quantity: 1 }],
    },
    localStorage: {
      smartpantry_active_profile: "1",
    },
    ...overrides,
  };
}

describe("dataImport service — schema validation (SCRUM-172)", () => {
  it("aceita um JSON válido do SmartPantry e devolve resumo dos dados", () => {
    const raw = JSON.stringify(criarBackupValido());

    const result = parseAndValidateBackup(raw);

    expect(result.valid).toBe(true);
    expect(result.data.app).toBe("SmartPantry");
    expect(result.summary.profilesCount).toBe(1);
    expect(result.summary.pantryCount).toBe(1);
    expect(result.summary.tables).toEqual(["profiles", "pantry"]);
  });

  it("rejeita texto que não seja JSON válido", () => {
    const result = parseAndValidateBackup("{ json corrompido :::");

    expect(result.valid).toBe(false);
    expect(result.error).toContain("JSON inválido");
  });

  it("rejeita JSON que não seja um objeto na raiz", () => {
    const result = parseAndValidateBackup(JSON.stringify([1, 2, 3]));

    expect(result.valid).toBe(false);
    expect(result.error).toContain("Esquema");
  });

  it("rejeita ficheiros de outra aplicação ou sem campo app correto", () => {
    const raw = JSON.stringify(criarBackupValido({ app: "OutraApp" }));

    const result = parseAndValidateBackup(raw);

    expect(result.valid).toBe(false);
    expect(result.error).toContain("SmartPantry");
  });

  it("rejeita versões não suportadas ou ausentes", () => {
    const semVersao = parseAndValidateBackup(
      JSON.stringify(criarBackupValido({ version: undefined })),
    );
    const versaoFutura = parseAndValidateBackup(
      JSON.stringify(criarBackupValido({ version: 99 })),
    );

    expect(semVersao.valid).toBe(false);
    expect(versaoFutura.valid).toBe(false);
  });

  it("rejeita quando indexedDB não é um objeto ou contém tabelas que não são arrays", () => {
    const semIndexedDb = parseAndValidateBackup(
      JSON.stringify(criarBackupValido({ indexedDB: null })),
    );
    const tabelaInvalida = parseAndValidateBackup(
      JSON.stringify(
        criarBackupValido({ indexedDB: { profiles: "nao-e-array" } }),
      ),
    );

    expect(semIndexedDb.valid).toBe(false);
    expect(tabelaInvalida.valid).toBe(false);
  });

  it("rejeita quando localStorage não é um objeto plano", () => {
    const result = parseAndValidateBackup(
      JSON.stringify(criarBackupValido({ localStorage: ["invalido"] })),
    );

    expect(result.valid).toBe(false);
    expect(result.error).toContain("localStorage");
  });

  it("lê e valida um objeto File através de readBackupFile", async () => {
    const file = new File(
      [JSON.stringify(criarBackupValido())],
      "smartpantry-backup.json",
      { type: "application/json" },
    );

    const result = await readBackupFile(file);

    expect(result.valid).toBe(true);
    expect(result.filename).toBe("smartpantry-backup.json");
    expect(result.summary.profilesCount).toBe(1);
  });

  it("devolve erro quando nenhum ficheiro é fornecido", async () => {
    const result = await readBackupFile(null);

    expect(result.valid).toBe(false);
    expect(result.error).toContain("Nenhum ficheiro");
  });
});

describe("dataImport service — overwrite mode (SCRUM-173)", () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    localStorage.clear();
  });

  it("substitui os dados locais mantendo os IDs originais das receitas e coleções via bulkPut", async () => {
    await db.profiles.bulkPut([{ id: 1, name: "Casa", servings: 2 }]);
    await db.pantryItems.bulkPut([
      { id: 5, name: "Arroz antigo", quantity: 1, unit: "kg" },
    ]);
    await db.recipes.bulkPut([{ id: 99, title: "Receita antiga" }]);
    localStorage.setItem("smartpantry.activeProfileId", "1");
    localStorage.setItem("smartpantry.obsoleteKey", "remover");
    localStorage.setItem("__vue-devtools-theme__", "auto");

    const backup = criarBackupValido({
      indexedDB: {
        profiles: [{ id: 7, name: "BackupFamilia", servings: 4 }],
        pantryItems: [
          { id: 10, name: "Leche entera", quantity: 1, unit: "L" },
        ],
        categories: [{ id: 1, name: "Congelados" }],
        shoppingItems: [],
        recipes: [
          { id: 42, title: "Bacalhau à Brás" },
          { id: 43, title: "Arroz de Pato" },
        ],
        collections: [{ id: 3, name: "Favoritas", recipeIds: [42, 43] }],
      },
      localStorage: {
        "smartpantry.activeProfileId": "7",
        "__vue-devtools-theme__": "dark",
      },
    });

    await importBackupOverwrite(backup);

    const profiles = await db.profiles.toArray();
    expect(profiles).toEqual([{ id: 7, name: "BackupFamilia", servings: 4 }]);

    const pantry = await db.pantryItems.toArray();
    expect(pantry).toEqual([
      { id: 10, name: "Leche entera", quantity: 1, unit: "L" },
    ]);

    const recipes = await db.recipes.toArray();
    const collections = await db.collections.toArray();
    expect(recipes.map((r) => r.id)).toEqual([42, 43]);
    expect(collections).toEqual([
      { id: 3, name: "Favoritas", recipeIds: [42, 43] },
    ]);

    expect(localStorage.getItem("smartpantry.activeProfileId")).toBe("7");
    expect(localStorage.getItem("smartpantry.obsoleteKey")).toBeNull();
    expect(localStorage.getItem("__vue-devtools-theme__")).toBe("auto");
  });

  it("rejeita um objeto de backup inválido sem apagar os dados existentes", async () => {
    await db.profiles.bulkPut([{ id: 1, name: "Casa", servings: 2 }]);

    await expect(
      importBackupOverwrite({ app: "OutraApp", version: 1 }),
    ).rejects.toThrow("SmartPantry");

    const profiles = await db.profiles.toArray();
    expect(profiles).toHaveLength(1);
    expect(profiles[0].name).toBe("Casa");
  });
});

describe("dataImport service — merge mode with duplicate resolution (SCRUM-174)", () => {
  beforeEach(async () => {
    await Promise.all(db.tables.map((table) => table.clear()));
    localStorage.clear();
  });

  it("combina perfis e itens da despensa sem duplicar registos existentes", async () => {
    await db.profiles.bulkPut([
      { id: 1, name: "Casa", servings: 2, isDefault: true },
    ]);
    await db.pantryItems.bulkPut([
      { id: 1, name: "Arroz", quantity: 2, unit: "kg", category: "grains" },
    ]);
    localStorage.setItem("smartpantry.activeProfileId", "1");

    const backup = criarBackupValido({
      indexedDB: {
        profiles: [
          { id: 1, name: "casa", servings: 4 },
          { id: 2, name: "Convidados", servings: 6 },
        ],
        pantryItems: [
          { id: 10, name: "arroz", quantity: 1, unit: "kg", category: "grains" },
          { id: 11, name: "Leite", quantity: 2, unit: "L", category: "dairies" },
        ],
        categories: [{ id: 1, name: "Congelados" }],
        shoppingItems: [],
        recipes: [],
        collections: [],
      },
      localStorage: {
        "smartpantry.activeProfileId": "2",
      },
    });

    await importBackupMerge(backup);

    const profiles = await db.profiles.toArray();
    expect(profiles).toHaveLength(2);
    expect(profiles.map((p) => p.name)).toEqual(["Casa", "Convidados"]);
    expect(profiles[0].servings).toBe(2);

    const pantry = await db.pantryItems.toArray();
    expect(pantry).toHaveLength(2);
    const arroz = pantry.find((item) => item.name.toLowerCase() === "arroz");
    expect(arroz.quantity).toBe(3);

    expect(localStorage.getItem("smartpantry.activeProfileId")).toBe("1");
  });

  it("preserva a ligação entre collections.recipeIds e recipes mesmo quando há colisão de IDs", async () => {
    await db.recipes.bulkPut([{ id: 10, title: "Sopa de Legumes" }]);
    await db.collections.bulkPut([
      { id: 1, name: "Favoritas", recipeIds: [10] },
    ]);

    const backup = criarBackupValido({
      indexedDB: {
        profiles: [],
        pantryItems: [],
        categories: [],
        shoppingItems: [],
        recipes: [
          { id: 50, title: "Sopa de Legumes" },
          { id: 10, title: "Bacalhau à Brás" },
          { id: 77, title: "Arroz Doce" },
        ],
        collections: [
          { id: 5, name: "Favoritas", recipeIds: [50, 10] },
          { id: 6, name: "Sobremesas", recipeIds: [77] },
        ],
      },
      localStorage: {},
    });

    await importBackupMerge(backup);

    const recipes = await db.recipes.toArray();
    expect(recipes).toHaveLength(3);

    const bacalhau = recipes.find((r) => r.title === "Bacalhau à Brás");
    const arrozDoce = recipes.find((r) => r.title === "Arroz Doce");
    expect(bacalhau.id).not.toBe(10);
    expect(arrozDoce.id).toBe(77);

    const collections = await db.collections.toArray();
    expect(collections).toHaveLength(2);

    const favoritas = collections.find((c) => c.name === "Favoritas");
    expect(favoritas.recipeIds).toEqual([10, bacalhau.id]);

    const sobremesas = collections.find((c) => c.name === "Sobremesas");
    expect(sobremesas.recipeIds).toEqual([77]);
  });
});