import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { DEMO_RECIPE } from "@/services/recipeModel";
import CookingCarousel from "./CookingCarousel.vue";

let wrapper;

function montar(recipe = DEMO_RECIPE) {
  wrapper = mount(CookingCarousel, { props: { recipe } });
  return wrapper;
}

const byId = (id) => wrapper.find(`[data-testid="${id}"]`);
const ingredientes = () =>
  wrapper
    .findAll('[data-testid="cooking-step-ingredient"]')
    .map((e) => e.attributes("data-name"));

// O jsdom não tem PointerEvent: cria-se um MouseEvent com o nome do evento de ponteiro.
async function deslizar(distancia) {
  const zona = byId("cooking-step").element;
  zona.dispatchEvent(
    new MouseEvent("pointerdown", { clientX: 200, bubbles: true }),
  );
  zona.dispatchEvent(
    new MouseEvent("pointerup", { clientX: 200 + distancia, bubbles: true }),
  );
  await wrapper.vm.$nextTick();
}

afterEach(() => {
  wrapper?.unmount();
  wrapper = null;
});

describe("SCRUM-145: mostrar um passo de cada vez", () => {
  it("começa no passo 1 com o texto e os ingredientes desse passo", () => {
    montar();
    expect(byId("cooking-step-counter").text()).toBe("Passo 1 de 4");
    expect(byId("cooking-carousel").attributes("data-step")).toBe("1");
    expect(byId("cooking-carousel").attributes("data-total")).toBe("4");
    expect(byId("cooking-step-text").text()).toBe(
      "Corta o frango e a cenoura em pedaços pequenos.",
    );
    expect(ingredientes()).toEqual(["Frango cozido", "Cenoura"]);
  });

  it("mostra a quantidade de cada ingrediente do passo", () => {
    montar();
    const [frango] = wrapper.findAll('[data-testid="cooking-step-ingredient"]');
    expect(frango.text()).toContain("300 g");
    expect(frango.text()).toContain("Frango cozido");
  });

  it("mostra o temporizador só nos passos que o têm", async () => {
    montar();
    expect(byId("cooking-step-timer").exists()).toBe(false);
    await byId("cooking-next").trigger("click");
    expect(byId("cooking-step-timer").text()).toContain("5 min");
  });

  it("avisa quando um passo não usa ingredientes da lista", () => {
    montar({
      ...DEMO_RECIPE,
      steps: [{ text: "Pré-aquece o forno a 180 graus.", timerSeconds: null }],
    });
    expect(byId("cooking-step-no-ingredients").exists()).toBe(true);
    expect(ingredientes()).toEqual([]);
  });

  it("não mostra nada se a receita não tiver passos", () => {
    montar({ ...DEMO_RECIPE, steps: [] });
    expect(byId("cooking-carousel").exists()).toBe(false);
  });
});

describe("SCRUM-145: navegação Anterior / Seguinte", () => {
  it('"Anterior" está desativado no primeiro passo', () => {
    montar();
    expect(byId("cooking-previous").attributes("disabled")).toBeDefined();
  });

  it('"Seguinte" avança e "Anterior" recua', async () => {
    montar();
    await byId("cooking-next").trigger("click");
    await byId("cooking-next").trigger("click");
    expect(byId("cooking-step-counter").text()).toBe("Passo 3 de 4");
    expect(ingredientes()).toEqual(["Arroz"]);

    await byId("cooking-previous").trigger("click");
    expect(byId("cooking-step-counter").text()).toBe("Passo 2 de 4");
    expect(ingredientes()).toEqual(["Cenoura", "Azeite"]);
    expect(byId("cooking-previous").attributes("disabled")).toBeUndefined();
  });

  it('no último passo "Seguinte" dá lugar a "Concluir" (finish-recipe)', async () => {
    montar();
    for (let i = 0; i < 3; i++) await byId("cooking-next").trigger("click");

    expect(byId("cooking-step-counter").text()).toBe("Passo 4 de 4");
    expect(byId("cooking-next").exists()).toBe(false);
    expect(byId("finish-recipe").text()).toContain("Concluir");
  });

  it('"Concluir" emite finish e "Sair" emite close', async () => {
    montar();
    for (let i = 0; i < 3; i++) await byId("cooking-next").trigger("click");
    await byId("finish-recipe").trigger("click");
    await byId("cooking-close").trigger("click");

    expect(wrapper.emitted("finish")).toHaveLength(1);
    expect(wrapper.emitted("close")).toHaveLength(1);
  });
});

describe("SCRUM-145: deslizar com o dedo", () => {
  it("deslizar para a esquerda avança e para a direita recua", async () => {
    montar();
    await deslizar(-120);
    expect(byId("cooking-step-counter").text()).toBe("Passo 2 de 4");
    await deslizar(120);
    expect(byId("cooking-step-counter").text()).toBe("Passo 1 de 4");
  });

  it("um toque curto não muda de passo", async () => {
    montar();
    await deslizar(-20);
    expect(byId("cooking-step-counter").text()).toBe("Passo 1 de 4");
  });

  it("não passa do primeiro nem do último passo", async () => {
    montar();
    await deslizar(120);
    expect(byId("cooking-step-counter").text()).toBe("Passo 1 de 4");
    for (let i = 0; i < 5; i++) await deslizar(-120);
    expect(byId("cooking-step-counter").text()).toBe("Passo 4 de 4");
  });
});

describe("US-20: temporizadores no carrossel", () => {
  const RECEITA = {
    ...DEMO_RECIPE,
    title: "Ovo cozido",
    steps: [
      { text: "Põe a água a ferver.", timerSeconds: null },
      { text: "Coze o ovo.", timerSeconds: 3 },
      { text: "Arrefece o ovo em água fria.", timerSeconds: 60 },
    ],
  };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-03T12:00:00Z"));
    vi.stubGlobal("AudioContext", undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const irParaPasso = async (n) => {
    for (let i = 1; i < n; i++) await byId("cooking-next").trigger("click");
  };
  const avancar = async (ms) => {
    vi.advanceTimersByTime(ms);
    await wrapper.vm.$nextTick();
  };

  it("um passo sem tempo não tem temporizador", () => {
    montar(RECEITA);
    expect(byId("step-timer").exists()).toBe(false);
  });

  it("iniciar, pausar e repor", async () => {
    montar(RECEITA);
    await irParaPasso(3);
    expect(byId("step-timer-clock").text()).toBe("01:00");

    await byId("step-timer-start").trigger("click");
    await avancar(5_000);
    expect(byId("step-timer-clock").text()).toBe("00:55");
    expect(byId("step-timer").attributes("data-status")).toBe("running");

    await byId("step-timer-pause").trigger("click");
    await avancar(10_000);
    expect(byId("step-timer-clock").text()).toBe("00:55");
    expect(byId("step-timer").attributes("data-status")).toBe("paused");

    await byId("step-timer-reset").trigger("click");
    expect(byId("step-timer-clock").text()).toBe("01:00");
    expect(byId("step-timer").attributes("data-status")).toBe("idle");
  });

  it("no fim mostra o alerta e OK fecha-o", async () => {
    montar(RECEITA);
    await irParaPasso(2);
    await byId("step-timer-start").trigger("click");
    await avancar(3_500);

    expect(byId("timer-alert").text()).toContain("Passo 2 terminou!");
    expect(byId("step-timer").attributes("data-status")).toBe("done");
    expect(byId("step-timer-clock").text()).toBe("00:00");

    await byId("timer-alert-ok").trigger("click");
    expect(byId("timer-alert").exists()).toBe(false);
  });

  it("o temporizador continua a contar noutro passo e aparece na barra", async () => {
    montar(RECEITA);
    await irParaPasso(3);
    await byId("step-timer-start").trigger("click");
    await byId("cooking-previous").trigger("click");
    await avancar(10_000);

    const barra = wrapper.find('[data-testid="running-timer"][data-step="3"]');
    expect(barra.attributes("data-status")).toBe("running");
    expect(barra.text()).toContain("00:50");
  });

  it("a barra deixa pausar e voltar ao passo do temporizador", async () => {
    montar(RECEITA);
    await irParaPasso(3);
    await byId("step-timer-start").trigger("click");
    await byId("cooking-previous").trigger("click");

    await byId("running-timer-toggle").trigger("click");
    expect(
      wrapper.find('[data-testid="running-timer"][data-step="3"]').attributes("data-status"),
    ).toBe("paused");

    await byId("running-timer-go").trigger("click");
    expect(byId("cooking-step-counter").text()).toBe("Passo 3 de 3");
  });

  it("o alerta de um passo aparece mesmo estando noutro passo", async () => {
    montar(RECEITA);
    await irParaPasso(2);
    await byId("step-timer-start").trigger("click");
    await byId("cooking-next").trigger("click");
    await avancar(4_000);

    expect(byId("timer-alert").attributes("data-step")).toBe("2");
    expect(byId("running-timer-reset").exists()).toBe(true);
  });
});
