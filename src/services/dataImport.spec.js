import { describe, it, expect } from "vitest";
import { parseAndValidateBackup, readBackupFile } from "./dataImport";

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