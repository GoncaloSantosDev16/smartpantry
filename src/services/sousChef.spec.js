import { describe, it, expect } from "vitest";
import {
  sortLeftovers,
  expiringLeftoverIds,
  expiryLabel,
  expiryTone,
  toLeftoverIngredients,
} from "./sousChef";

const NOW = Date.parse("2026-05-10T00:00:00.000Z");

describe("sousChef", () => {
  describe("sortLeftovers", () => {
    it("ordena primeiro por validade mais próxima e depois alfabeticamente os sem validade", () => {
      const items = [
        { id: 1, name: "Massa", expirationDate: null },
        { id: 2, name: "Iogurte", expirationDate: "2026-05-12" },
        { id: 3, name: "Arroz", expirationDate: null },
        { id: 4, name: "Leite", expirationDate: "2026-05-11" },
      ];

      const ordenado = sortLeftovers(items);

      expect(ordenado.map((i) => i.name)).toEqual([
        "Leite",
        "Iogurte",
        "Arroz",
        "Massa",
      ]);
      // Não muta o array original
      expect(items.map((i) => i.name)).toEqual([
        "Massa",
        "Iogurte",
        "Arroz",
        "Leite",
      ]);
    });

    it("desempata por ordem alfabética quando dois itens expiram na mesma data", () => {
      const items = [
        { id: 1, name: "Tomate", expirationDate: "2026-05-11" },
        { id: 2, name: "Alface", expirationDate: "2026-05-11" },
      ];

      expect(sortLeftovers(items).map((i) => i.name)).toEqual([
        "Alface",
        "Tomate",
      ]);
    });

    it("lida com entradas não-array ou itens sem nome", () => {
      expect(sortLeftovers(null)).toEqual([]);
      expect(sortLeftovers(undefined)).toEqual([]);
      expect(
        sortLeftovers([{ id: 1 }, { id: 2, name: "Azeite" }]).map((i) => i.id),
      ).toEqual([1, 2]);
    });
  });

  describe("expiringLeftoverIds", () => {
    it("devolve os ids que expiram nas próximas 48h (incluindo já expirados)", () => {
      const items = [
        { id: 1, name: "Expirado", expirationDate: "2026-05-09" },
        { id: 2, name: "Hoje", expirationDate: "2026-05-10" },
        { id: 3, name: "Amanhã", expirationDate: "2026-05-11" },
        { id: 4, name: "Longe", expirationDate: "2026-05-20" },
        { id: 5, name: "Sem data", expirationDate: null },
      ];

      expect(expiringLeftoverIds(items, NOW)).toEqual([1, 2, 3]);
    });

    it("devolve array vazio se items não for um array", () => {
      expect(expiringLeftoverIds(null, NOW)).toEqual([]);
    });
  });

  describe("expiryLabel", () => {
    it("devolve o texto correto para cada estado de validade", () => {
      expect(expiryLabel({ expirationDate: null }, NOW)).toBe("");
      expect(expiryLabel(null, NOW)).toBe("");
      expect(expiryLabel({ expirationDate: "2026-05-09" }, NOW)).toBe(
        "Expirado",
      );
      expect(expiryLabel({ expirationDate: "2026-05-10" }, NOW)).toBe(
        "Expira hoje",
      );
      expect(expiryLabel({ expirationDate: "2026-05-11" }, NOW)).toBe(
        "Expira amanhã",
      );
      expect(expiryLabel({ expirationDate: "2026-05-15" }, NOW)).toBe(
        "Expira em 5 dias",
      );
    });
  });

  describe("expiryTone", () => {
    it("devolve o tom visual correspondente à validade", () => {
      expect(expiryTone({ expirationDate: null }, NOW)).toBe("none");
      expect(expiryTone({ expirationDate: "2026-05-09" }, NOW)).toBe(
        "expired",
      );
      expect(expiryTone({ expirationDate: "2026-05-10" }, NOW)).toBe("soon");
      expect(expiryTone({ expirationDate: "2026-05-11" }, NOW)).toBe("soon");
      expect(expiryTone({ expirationDate: "2026-05-15" }, NOW)).toBe("ok");
    });
  });

  describe("toLeftoverIngredients", () => {
    it("filtra pelos ids selecionados e projeta apenas name, quantity e unit", () => {
      const items = [
        { id: 1, name: "Frango", quantity: 300, unit: "g", extra: true },
        { id: 2, name: "Arroz", quantity: 1, unit: "kg" },
        { id: 3, name: "Cenoura", quantity: 2, unit: "un" },
      ];

      expect(toLeftoverIngredients(items, [1, 3])).toEqual([
        { name: "Frango", quantity: 300, unit: "g" },
        { name: "Cenoura", quantity: 2, unit: "un" },
      ]);
    });

    it("devolve array vazio quando não há seleção ou items inválidos", () => {
      expect(toLeftoverIngredients(null, [1])).toEqual([]);
      expect(toLeftoverIngredients([{ id: 1, name: "Sal" }], [])).toEqual([]);
    });
  });
});