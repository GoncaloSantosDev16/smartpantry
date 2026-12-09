import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import TagInput from "./TagInput.vue";

function montar(initialTags = []) {
  return mount(TagInput, {
    props: {
      label: "Alergias",
      testid: "allergies",
      modelValue: initialTags,
      "onUpdate:modelValue": (val) => wrapper.setProps({ modelValue: val }),
    },
  });
}

let wrapper;

describe("TagInput", () => {
  it("mostra a etiqueta e as tags iniciais", () => {
    wrapper = montar(["amendoim", "lactose"]);

    expect(wrapper.text()).toContain("Alergias");
    const itens = wrapper.findAll("li");
    expect(itens.map((li) => li.text())).toEqual([
      expect.stringContaining("amendoim"),
      expect.stringContaining("lactose"),
    ]);
  });

  it("adiciona tag ao clicar no botão, limpa espaços, passa a minúsculas e limpa o input", async () => {
    wrapper = montar([]);
    const input = wrapper.find('[data-testid="allergies-input"]');

    await input.setValue("  Glúten  ");
    await wrapper.find('[data-testid="allergies-add"]').trigger("click");

    expect(wrapper.props("modelValue")).toEqual(["glúten"]);
    expect(input.element.value).toBe("");
  });

  it("adiciona tag ao carregar em Enter no input", async () => {
    wrapper = montar([]);
    const input = wrapper.find('[data-testid="allergies-input"]');

    await input.setValue("Marisco");
    await input.trigger("keydown.enter");

    expect(wrapper.props("modelValue")).toEqual(["marisco"]);
    expect(input.element.value).toBe("");
  });

  it("ignora entradas vazias ou apenas com espaços", async () => {
    wrapper = montar(["ovo"]);
    const input = wrapper.find('[data-testid="allergies-input"]');

    await input.setValue("   ");
    await wrapper.find('[data-testid="allergies-add"]').trigger("click");

    expect(wrapper.props("modelValue")).toEqual(["ovo"]);
    expect(input.element.value).toBe("");
  });

  it("ignora tags duplicadas independentemente de maiúsculas/minúsculas", async () => {
    wrapper = montar(["soja"]);
    const input = wrapper.find('[data-testid="allergies-input"]');

    await input.setValue("SOJA");
    await wrapper.find('[data-testid="allergies-add"]').trigger("click");

    expect(wrapper.props("modelValue")).toEqual(["soja"]);
  });

  it("remove a tag correspondente ao clicar no botão de remover", async () => {
    wrapper = montar(["amendoim", "lactose"]);

    await wrapper.find('button[aria-label="Remover amendoim"]').trigger("click");

    expect(wrapper.props("modelValue")).toEqual(["lactose"]);
  });
});