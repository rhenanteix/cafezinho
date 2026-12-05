import { describe, expect, it } from "vitest";
import { categoryLabel } from "./categories";
import {
  DEFAULT_WIDGET_CONFIG,
  DEFAULT_WIDGET_PHRASES,
  EMPTY_WIDGET_VISITOR_STATE,
  INSTALL_GUIDES,
  buildWidgetSnippet,
  canShowWidget,
  evaluateWidgetForUrl,
  phraseFor,
  phraseIndexFor,
  urlAllowed,
  type WidgetConfig,
  type WidgetVisitorState,
} from "./widget";

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

function config(overrides: Partial<WidgetConfig> = {}): WidgetConfig {
  return { ...DEFAULT_WIDGET_CONFIG, enabled: true, ...overrides };
}

function state(overrides: Partial<WidgetVisitorState> = {}): WidgetVisitorState {
  return { ...EMPTY_WIDGET_VISITOR_STATE, ...overrides };
}

describe("urlAllowed — onde mostrar / nunca mostrar", () => {
  it("mostra em toda parte quando as duas listas estão vazias", () => {
    expect(urlAllowed(config(), "https://site.com/blog/post")).toBe(true);
  });

  it("'nunca mostrar' sempre vence, mesmo com a URL em 'onde mostrar'", () => {
    const cfg = config({ showUrls: ["/blog"], hideUrls: ["/blog/privado"] });
    expect(urlAllowed(cfg, "https://site.com/blog/privado")).toBe(false);
    expect(urlAllowed(cfg, "https://site.com/blog/outro")).toBe(true);
  });

  it("'onde mostrar' restringe: fora da lista não mostra", () => {
    const cfg = config({ showUrls: ["/blog"] });
    expect(urlAllowed(cfg, "https://site.com/blog/post")).toBe(true);
    expect(urlAllowed(cfg, "https://site.com/contato")).toBe(false);
  });

  it("o padrão casa por trecho da URL", () => {
    const cfg = config({ hideUrls: ["checkout"] });
    expect(urlAllowed(cfg, "https://loja.com/checkout/pagar")).toBe(false);
    expect(urlAllowed(cfg, "https://loja.com/produtos")).toBe(true);
  });
});

describe("canShowWidget — o teto de frequência", () => {
  it("não mostra quando o widget está desligado", () => {
    expect(canShowWidget(config({ enabled: false }), state(), 0, NOW)).toBe(false);
  });

  it("mostra na primeira visita, depois do atraso inicial", () => {
    expect(canShowWidget(config(), state(), 0, NOW)).toBe(true);
  });

  it("nunca mostra depois de 'não mostrar mais'", () => {
    expect(canShowWidget(config(), state({ never: true }), 0, NOW)).toBe(false);
  });

  it("não mostra além do máximo total", () => {
    expect(canShowWidget(config({ maxTotal: 10 }), state({ total: 10 }), 0, NOW)).toBe(false);
    expect(canShowWidget(config({ maxTotal: 10 }), state({ total: 9 }), 0, NOW)).toBe(true);
  });

  it("não mostra dentro do 'pedir de novo em N dias' entre visitas, e mostra depois", () => {
    const closedYesterday = state({ total: 1, lastClosedAt: NOW - DAY });
    // Visita nova (começou agora): o fechamento de ontem foi noutra visita.
    expect(canShowWidget(config({ remindAfterDays: 3 }), closedYesterday, 0, NOW, NOW)).toBe(false);
    const closedFourDaysAgo = state({ total: 1, lastClosedAt: NOW - 4 * DAY });
    expect(canShowWidget(config({ remindAfterDays: 3 }), closedFourDaysAgo, 0, NOW, NOW)).toBe(true);
  });

  it("o 'pedir de novo em N dias' não bloqueia o segundo pedido da mesma visita", () => {
    // Visita começou há 1h; o visitante fechou há 1 min e o intervalo já passou.
    const closedThisVisit = state({ total: 1, lastShownAt: NOW - 60_000, lastClosedAt: NOW - 60_000 });
    expect(canShowWidget(config({ remindAfterDays: 3, intervalSeconds: 45 }), closedThisVisit, 1, NOW, NOW - 3_600_000)).toBe(true);
  });

  it("não mostra além do máximo por visita", () => {
    expect(canShowWidget(config({ maxPerVisit: 2 }), state(), 2, NOW)).toBe(false);
    expect(canShowWidget(config({ maxPerVisit: 2 }), state(), 1, NOW)).toBe(true);
  });

  it("respeita o intervalo entre pedidos", () => {
    const shownRecently = state({ total: 1, lastShownAt: NOW - 20_000 });
    expect(canShowWidget(config({ intervalSeconds: 45 }), shownRecently, 0, NOW)).toBe(false);
    const shownAWhileAgo = state({ total: 1, lastShownAt: NOW - 60_000 });
    expect(canShowWidget(config({ intervalSeconds: 45 }), shownAWhileAgo, 0, NOW)).toBe(true);
  });

  it("os padrões são conservadores (12s, 45s, 2x/visita, 3 dias, 10x)", () => {
    expect(DEFAULT_WIDGET_CONFIG).toMatchObject({
      enabled: false,
      firstDelaySeconds: 12,
      intervalSeconds: 45,
      maxPerVisit: 2,
      remindAfterDays: 3,
      maxTotal: 10,
    });
  });
});

describe("frases — escalonamento com textos próprios", () => {
  it("são 8 frases, de até 140 caracteres, sem nada do site de referência", () => {
    expect(DEFAULT_WIDGET_PHRASES).toHaveLength(8);
    for (const phrase of DEFAULT_WIDGET_PHRASES) {
      expect(phrase.length).toBeLessThanOrEqual(140);
      expect(phrase).not.toMatch(/mandolate|pirralho/i);
    }
  });

  it("a tentativa escala até a última frase e fica nela", () => {
    expect(phraseIndexFor(config(), 0)).toBe(0);
    expect(phraseIndexFor(config(), 3)).toBe(3);
    expect(phraseIndexFor(config(), 50)).toBe(7);
  });

  it("troca {nome} pelo primeiro nome do criador", () => {
    expect(phraseFor(config(), 0, "Marina Lopes")).toBe(
      "Oi! Eu sou a xícara daqui. Que tal pagar um café para Marina?",
    );
    expect(phraseFor(config(), 1, "João")).toContain("João");
  });
});

describe("evaluateWidgetForUrl — a página de teste de URL", () => {
  it("diz que aparece quando está tudo certo", () => {
    const result = evaluateWidgetForUrl(config(), "https://site.com/blog/post");
    expect(result.show).toBe(true);
    expect(result.reason).toContain("12s");
  });

  it("explica quando está desligado ou a URL está fora das regras", () => {
    expect(evaluateWidgetForUrl(config({ enabled: false }), "https://site.com/").show).toBe(false);
    expect(evaluateWidgetForUrl(config({ hideUrls: ["/privado"] }), "https://site.com/privado").reason).toContain("nunca mostrar");
    expect(evaluateWidgetForUrl(config({ showUrls: ["/blog"] }), "https://site.com/contato").reason).toContain("onde mostrar");
  });

  it("explica quando o limite por visita já foi atingido", () => {
    const result = evaluateWidgetForUrl(config({ maxPerVisit: 2 }), "https://site.com/", state(), 2);
    expect(result.show).toBe(false);
    expect(result.reason).toContain("por visita");
  });
});

describe("instalação do widget", () => {
  it("o snippet aponta para /api/widget.js com o slug do criador", () => {
    const snippet = buildWidgetSnippet("https://paguemeucafezinho.com", "marina");
    expect(snippet).toBe('<script src="https://paguemeucafezinho.com/api/widget.js" data-slug="marina" async></script>');
  });

  it("tem guia para código direto, GTM, WordPress, Webflow, Wix e Shopify", () => {
    expect(INSTALL_GUIDES.map((g) => g.id)).toEqual(["direct", "gtm", "wordpress", "webflow", "wix", "shopify"]);
    for (const guide of INSTALL_GUIDES) {
      expect(guide.title.length).toBeGreaterThan(0);
      expect(guide.steps.length).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("categorias do Explorar", () => {
  it("rótulo em pt-BR e null para categoria ausente ou desconhecida", () => {
    expect(categoryLabel("ilustracao")).toBe("Ilustração");
    expect(categoryLabel("podcast")).toBe("Podcast");
    expect(categoryLabel(null)).toBeNull();
    expect(categoryLabel("esporte")).toBeNull();
  });
});
