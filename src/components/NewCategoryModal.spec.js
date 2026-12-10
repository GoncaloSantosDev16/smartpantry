import { describe, it, expect, afterEach } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import NewCategoryModal from "./NewCategoryModal.vue";

let wrapper;

function montar(props = {}) {
  wrapper = mount(NewCategoryModal, {
    props: {
      open: true,
      existing: ["Laticínios", "Frutas"],
      ...props,
    },
    attachTo: document.body,
  });
  return wrapper;
}

describe("NewCategoryModal", () => {
  afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
  });

  it("não renderiza o modal quando open é false", () => {
    montar({ open: false });
    expect(wrapper.find('[data-testid="modal-new-category"]').exists()).toBe(
      false,
    );
  });

  it("limpa o campo e foca o input ao abrir o modal", async () => {
    montar({ open: false });

    await wrapper.setProps({ open: true });
    await nextTick();

    const input = wrapper.find('[data-testid="input-new-category"]');
    expect(input.exists()).toBe(true);
    expect(input.element.value).toBe("");
    expect(document.activeElement).toBe(input.element);
  });

  it("mostra erro e não emite created quando o nome está vazio ou só com espaços", async () => {
    montar();
    const input = wrapper.find('[data-testid="input-new-category"]');

    await input.setValue("   ");
    await wrapper.find("form").trigger("submit");

    const erro = wrapper.find('[data-testid="error-new-category"]');
    expect(erro.exists()).toBe(true);
    expect(erro.text()).toBe("Escreve o nome da categoria.");
    expect(wrapper.emitted("created")).toBeUndefined();
    expect(wrapper.emitted("update:open")).toBeUndefined();
  });

  it("mostra erro quando a categoria já existe (ignorando maiúsculas/minúsculas)", async () => {
    montar({ existing: ["Laticínios", "Frutas"] });
    const input = wrapper.find('[data-testid="input-new-category"]');

    await input.setValue("  LATICÍNIOS  ");
    await wrapper.find("form").trigger("submit");

    const erro = wrapper.find('[data-testid="error-new-category"]');
    expect(erro.exists()).toBe(true);
    expect(erro.text()).toBe("Essa categoria já existe.");
    expect(wrapper.emitted("created")).toBeUndefined();
  });

  it("emite created com o nome limpo e fecha o modal quando é válido", async () => {
    montar();
    const input = wrapper.find('[data-testid="input-new-category"]');

    await input.setValue("  Temperos  ");
    await wrapper.find("form").trigger("submit");

    expect(wrapper.emitted("created")).toEqual([["Temperos"]]);
    expect(wrapper.emitted("update:open")).toEqual([[false]]);
  });

  it("fecha ao clicar em Cancelar, no fundo ou ao carregar em Escape", async () => {
    montar();

    await wrapper.find('[data-testid="btn-cancel-category"]').trigger("click");
    await wrapper.find('[data-testid="modal-new-category"]').trigger("click");
    await wrapper
      .find('[data-testid="modal-new-category"]')
      .trigger("keydown.esc");

    expect(wrapper.emitted("update:open")).toEqual([[false], [false], [false]]);
  });
});