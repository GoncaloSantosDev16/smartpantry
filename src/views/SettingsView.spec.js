import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { db } from "@/db";
import { useProfilesStore } from "@/stores/profiles";
import * as dataExport from "@/services/dataExport";
import SettingsView from "./SettingsView.vue";

function criarRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "home", component: { template: "<div>Home</div>" } },
      { path: "/definicoes", name: "settings", component: SettingsView },
    ],
  });
}

function selecionarFicheiro(wrapper, file) {
  const input = wrapper.find('[data-testid="import-json-input"]');
  Object.defineProperty(input.element, "files", {
    value: [file],
    configurable: true,
  });
  return input.trigger("change");
}

describe("SettingsView (SCRUM-141, SCRUM-148 & SCRUM-172 a SCRUM-174)", () => {
  beforeEach(async () => {
    setActivePinia(createPinia());
    await db.profiles.clear();
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("lista os perfis e desativa o botão eliminar quando existe apenas um perfil", async () => {
    const store = useProfilesStore();
    await store.createProfile({
      name: "Casa",
      servings: 2,
      diets: [],
      allergies: [],
      excludedIngredients: [],
    });

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    expect(
      wrapper.find('[data-testid="profile-card"]').attributes("data-profile-name"),
    ).toBe("Casa");
    expect(
      wrapper.find('[data-testid="delete-profile-btn"]').attributes("disabled"),
    ).toBeDefined();
  });

  it("permite criar e editar um perfil pelo formulário", async () => {
    const store = useProfilesStore();
    await store.createProfile({
      name: "Casa",
      servings: 2,
      diets: [],
      allergies: [],
      excludedIngredients: [],
    });

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    // Criar novo perfil
    await wrapper.find('[data-testid="new-profile-btn"]').trigger("click");
    await wrapper.find('[data-testid="profile-name"]').setValue("Ana");
    await wrapper.find('[data-testid="servings-minus"]').trigger("click");
    await wrapper.find('[data-testid="diet-vegetarian"]').setValue(true);
    await wrapper.find('[data-testid="profile-form"]').trigger("submit");

    await vi.waitFor(() => {
      expect(store.profiles).toHaveLength(2);
    });
    await flushPromises();
    expect(wrapper.findAll('[data-testid="profile-card"]')).toHaveLength(2);

    // Editar o primeiro perfil
    await wrapper.findAll('[data-testid="edit-profile-btn"]')[0].trigger("click");
    await wrapper.find('[data-testid="profile-name"]').setValue("Família");
    await wrapper.find('[data-testid="profile-form"]').trigger("submit");

    await vi.waitFor(() => {
      expect(store.profiles[0].name).toBe("Família");
    });
  });

  it("exporta os dados para JSON e apresenta confirmação visual (SCRUM-148)", async () => {
    const exportSpy = vi
      .spyOn(dataExport, "exportAllDataToJson")
      .mockResolvedValueOnce({
        filename: "smartpantry-backup-2026-11-26.json",
        data: { app: "SmartPantry" },
      });

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    await wrapper.find('[data-testid="export-json-btn"]').trigger("click");
    await flushPromises();

    expect(exportSpy).toHaveBeenCalledTimes(1);
    const status = wrapper.find('[data-testid="export-status"]');
    expect(status.exists()).toBe(true);
    expect(status.text()).toContain("smartpantry-backup-2026-11-26.json");
  });

  it("apresenta mensagem de erro se a exportação JSON falhar (SCRUM-148)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(dataExport, "exportAllDataToJson").mockRejectedValueOnce(
      new Error("erro de escrita"),
    );

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    await wrapper.find('[data-testid="export-json-btn"]').trigger("click");
    await flushPromises();

    const status = wrapper.find('[data-testid="export-status"]');
    expect(status.exists()).toBe(true);
    expect(status.text()).toContain("Não foi possível exportar");
  });

  it("apresenta erro de validação ao selecionar um ficheiro JSON inválido (SCRUM-172)", async () => {
    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    const invalidFile = new File(["{ invalido"], "corrompido.json", {
      type: "application/json",
    });
    await selecionarFicheiro(wrapper, invalidFile);
    await flushPromises();

    const errorBanner = wrapper.find('[data-testid="import-error"]');
    expect(errorBanner.exists()).toBe(true);
    expect(errorBanner.text()).toContain("JSON inválido");
    expect(wrapper.find('[data-testid="import-options-panel"]').exists()).toBe(
      false,
    );
  });

  it("valida um ficheiro JSON correto e mostra o painel de opções de importação (SCRUM-172)", async () => {
    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    const validPayload = {
      app: "SmartPantry",
      version: 1,
      exportedAt: "2026-12-02T10:00:00.000Z",
      indexedDB: {
        profiles: [{ id: 1, name: "BackupFamilia", servings: 4 }],
        pantry: [{ id: 1, name: "Massa", quantity: 2 }],
      },
      localStorage: {},
    };
    const validFile = new File(
      [JSON.stringify(validPayload)],
      "backup-valido.json",
      { type: "application/json" },
    );

    await selecionarFicheiro(wrapper, validFile);
    await flushPromises();

    expect(wrapper.find('[data-testid="import-error"]').exists()).toBe(false);
    const panel = wrapper.find('[data-testid="import-options-panel"]');
    expect(panel.exists()).toBe(true);
    expect(wrapper.find('[data-testid="import-summary"]').text()).toContain(
      "backup-valido.json",
    );
    expect(wrapper.find('[data-testid="import-mode-overwrite"]').exists()).toBe(
      true,
    );
    expect(wrapper.find('[data-testid="import-mode-merge"]').exists()).toBe(
      true,
    );

    await wrapper.find('[data-testid="cancel-import-btn"]').trigger("click");
    expect(wrapper.find('[data-testid="import-options-panel"]').exists()).toBe(
      false,
    );
  });

  it("importa em modo overwrite e atualiza a lista de perfis na vista (SCRUM-173)", async () => {
    const store = useProfilesStore();
    await store.createProfile({
      name: "Casa",
      servings: 2,
      diets: [],
      allergies: [],
      excludedIngredients: [],
    });

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    const backupFile = new File(
      [
        JSON.stringify({
          app: "SmartPantry",
          version: 1,
          exportedAt: "2026-12-02T12:00:00.000Z",
          indexedDB: {
            profiles: [{ id: 10, name: "BackupFamilia", servings: 4 }],
            pantryItems: [],
            categories: [],
            shoppingItems: [],
            recipes: [{ id: 5, title: "Sopa" }],
            collections: [{ id: 1, name: "Jantares", recipeIds: [5] }],
          },
          localStorage: {
            "smartpantry.activeProfileId": "10",
          },
        }),
      ],
      "backup-overwrite.json",
      { type: "application/json" },
    );

    await selecionarFicheiro(wrapper, backupFile);
    await flushPromises();

    await wrapper.find('[data-testid="import-mode-overwrite"]').setValue(true);
    await wrapper.find('[data-testid="confirm-import-btn"]').trigger("click");

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="import-error"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="import-status"]').exists()).toBe(true);
    });
    await flushPromises();

    const cards = wrapper.findAll('[data-testid="profile-card"]');
    expect(cards).toHaveLength(1);
    expect(cards[0].attributes("data-profile-name")).toBe("BackupFamilia");
    expect(wrapper.find('[data-testid="import-status"]').text()).toContain(
      "substituídos",
    );
  });

  it("importa em modo merge mantendo perfis existentes sem duplicar (SCRUM-174)", async () => {
    const store = useProfilesStore();
    await store.createProfile({
      name: "Casa",
      servings: 2,
      diets: [],
      allergies: [],
      excludedIngredients: [],
    });

    const router = criarRouter();
    await router.push("/definicoes");
    await router.isReady();

    const wrapper = mount(SettingsView, { global: { plugins: [router] } });
    await flushPromises();

    const backupFile = new File(
      [
        JSON.stringify({
          app: "SmartPantry",
          version: 1,
          exportedAt: "2026-12-03T12:00:00.000Z",
          indexedDB: {
            profiles: [
              { id: 1, name: "Casa", servings: 4 },
              { id: 2, name: "Convidados", servings: 6 },
            ],
            pantryItems: [],
            categories: [],
            shoppingItems: [],
            recipes: [],
            collections: [],
          },
          localStorage: {},
        }),
      ],
      "backup-merge.json",
      { type: "application/json" },
    );

    await selecionarFicheiro(wrapper, backupFile);
    await flushPromises();

    await wrapper.find('[data-testid="import-mode-merge"]').setValue(true);
    await wrapper.find('[data-testid="confirm-import-btn"]').trigger("click");

    await vi.waitFor(() => {
      expect(wrapper.find('[data-testid="import-error"]').exists()).toBe(false);
      expect(wrapper.find('[data-testid="import-status"]').exists()).toBe(true);
    });
    await flushPromises();

    const cards = wrapper.findAll('[data-testid="profile-card"]');
    const names = cards.map((c) => c.attributes("data-profile-name"));
    expect(names).toHaveLength(2);
    expect(names).toEqual(expect.arrayContaining(["Casa", "Convidados"]));
    expect(wrapper.find('[data-testid="import-status"]').text()).toContain(
      "combinados",
    );
  });
});