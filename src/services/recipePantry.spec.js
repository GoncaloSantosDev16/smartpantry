import { describe, it, expect } from "vitest";
import { toPantryItem } from "./recipePantry";
import { validateItem } from "./pantryHelpers";
import { toEnglishIngredient } from "./ingredientTranslation";

describe("SCRUM-128: toPantryItem", () => {
  it("cria o item da despensa em português, com 1 unidade e sem validade", () => {
    expect(toPantryItem("onion")).toEqual({
      name: "Cebola",
      quantity: 1,
      unit: "un",
      category: "Outro",
      expirationDate: null,
    });
  });

  // SCRUM-178: a validade é obrigatória no formulário; o "+" cria o item sem validade
  // e o utilizador acerta-a depois. Tirando a validade, o item já é válido.
  it("é um item válido para a despensa (falta só a validade)", () => {
    const item = toPantryItem("heavy cream");
    expect(Object.keys(validateItem({ ...item, expiresOn: item.expirationDate }))).toEqual(["expiresOn"]);
    const amanha = new Date();
    amanha.setDate(amanha.getDate() + 1);
    const data = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, "0")}-${String(amanha.getDate()).padStart(2, "0")}`;
    expect(validateItem({ ...item, expiresOn: data })).toEqual({});
  });

  it("o nome guardado volta a corresponder ao ingrediente da receita", () => {
    expect(toEnglishIngredient(toPantryItem("eggs").name)).toBe("egg");
    expect(toEnglishIngredient(toPantryItem("garam masala").name)).toBe(
      "garam masala",
    );
  });

  it("devolve null sem nome", () => {
    expect(toPantryItem("")).toBeNull();
    expect(toPantryItem(undefined)).toBeNull();
  });
});
