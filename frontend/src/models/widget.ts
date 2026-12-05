/**
 * Widget insistente (Fase 4 — P1-1): modelo do configurador do painel.
 *
 * A lógica de decisão (URL + frequência) é a mesma do script embutido
 * (`backend/src/widget/widgetScript.ts`) — qualquer mudança de regra
 * precisa mudar nos dois lugares. A versão daqui é a testada em unidade
 * (`widget.test.ts`); a do script é a que roda no site do criador.
 *
 * O personagem é uma xícara simpática, com falas próprias em pt-BR.
 * `{nome}` vira o primeiro nome do criador. Nada aqui vem do site de
 * referência — nem personagem, nem frases, nem marca.
 */

export type WidgetFormat = "corner" | "banner" | "center";

export const WIDGET_FORMATS: { id: WidgetFormat; label: string; hint: string }[] = [
  { id: "corner", label: "Canto", hint: "Bolinha com a xícara no canto inferior, que abre o pedido" },
  { id: "banner", label: "Banner no topo", hint: "Faixa no topo da página com a frase e o botão" },
  { id: "center", label: "Centro", hint: "O pedido abre no meio da página" },
];

export interface WidgetFrequency {
  firstDelaySeconds: number;
  intervalSeconds: number;
  maxPerVisit: number;
  remindAfterDays: number;
  maxTotal: number;
}

export interface WidgetConfig extends WidgetFrequency {
  enabled: boolean;
  phrases: string[];
  format: WidgetFormat;
  showBadge: boolean;
  showUrls: string[];
  hideUrls: string[];
}

/** A voz do widget: as mesmas 8 frases padrão do backend
 * (`WidgetConfigModel.DEFAULT_WIDGET_PHRASES`) — manter sincronizado. */
export const DEFAULT_WIDGET_PHRASES: string[] = [
  "Oi! Eu sou a xícara daqui. Que tal pagar um café para {nome}?",
  "Um cafezinho agora faz o dia de {nome} melhor — e o meu também.",
  "Ainda estou aqui, quentinha, esperando. Um café de R$ 5 já ajuda.",
  "Prometo que é rapidinho: um Pix e pronto, café pago.",
  "O café está esfriando... mas ainda dá tempo de apoiar {nome}.",
  "Tá bom, eu entendo. Mas se mudar de ideia, continuo por aqui.",
  "Última tentativa de hoje: um cafezinho para {nome}?",
  "Você voltou! Aproveita que estou aqui: que tal aquele café?",
];

/** Limites conservadores padrão (o teto do plano): 1ª aparição em 12s,
 * 45s entre pedidos, no máximo 2x por visita, pedir de novo em 3 dias,
 * no máximo 10x no total. Sem som, sem bloquear a página. */
export const DEFAULT_WIDGET_CONFIG: WidgetConfig = {
  enabled: false,
  phrases: [...DEFAULT_WIDGET_PHRASES],
  firstDelaySeconds: 12,
  intervalSeconds: 45,
  maxPerVisit: 2,
  remindAfterDays: 3,
  maxTotal: 10,
  format: "corner",
  showBadge: true,
  showUrls: [],
  hideUrls: [],
};

export const WIDGET_PHRASE_MAX = 8;
export const WIDGET_PHRASE_MAX_LENGTH = 140;

/** Estado de frequência guardado no site do criador (localStorage):
 * total de exibições, quando mostrou/fechou pela última vez e se o
 * visitante pediu para não ver mais. A contagem por visita vive em
 * sessionStorage e é passada separadamente (`shownThisVisit`). */
export interface WidgetVisitorState {
  total: number;
  lastShownAt: number;
  lastClosedAt: number;
  never: boolean;
}

export const EMPTY_WIDGET_VISITOR_STATE: WidgetVisitorState = { total: 0, lastShownAt: 0, lastClosedAt: 0, never: false };

/**
 * Regras de URL: "nunca mostrar" sempre vence; "onde mostrar" vazio =
 * em toda parte; um padrão casa quando a URL contém o trecho (ex.:
 * "/blog" casa com "https://site.com/blog/post"). Mesma regra do script.
 */
export function urlAllowed(config: Pick<WidgetConfig, "showUrls" | "hideUrls">, url: string): boolean {
  for (const pattern of config.hideUrls) {
    if (pattern && url.includes(pattern)) return false;
  }
  if (config.showUrls.length === 0) return true;
  return config.showUrls.some((pattern) => pattern && url.includes(pattern));
}

/**
 * Teto de frequência: desligado, "nunca mais", máx total, voltar em N
 * dias, máx por visita e intervalo entre pedidos — tudo respeitado.
 * `now` é `Date.now()`; `shownThisVisit` é quantas vezes o widget já
 * apareceu nesta visita (sessionStorage no site do criador).
 * "Pedir de novo em N dias" vale entre visitas: um fechamento desta
 * visita não conta (senão o pedido nunca voltaria na mesma visita e o
 * "máx por visita" seria inalcançável). Dentro da visita, quem manda é
 * o intervalo entre pedidos. `visitStartedAt` é o início da visita
 * (sessionStorage no site do criador); sem ele, qualquer fechamento
 * anterior é tratado como de outra visita.
 */
export function canShowWidget(
  config: WidgetConfig,
  state: WidgetVisitorState,
  shownThisVisit: number,
  now: number,
  visitStartedAt: number = now,
): boolean {
  if (!config.enabled) return false;
  if (state.never) return false;
  if (state.total >= config.maxTotal) return false;
  if (state.lastClosedAt && state.lastClosedAt < visitStartedAt && now - state.lastClosedAt < config.remindAfterDays * 86_400_000) return false;
  if (shownThisVisit >= config.maxPerVisit) return false;
  if (state.lastShownAt && now - state.lastShownAt < config.intervalSeconds * 1000) return false;
  return true;
}

/** Qual frase mostrar: a tentativa N (0 = 1ª) escala até a última frase. */
export function phraseIndexFor(config: Pick<WidgetConfig, "phrases">, shownThisVisit: number): number {
  return Math.min(Math.max(0, shownThisVisit), config.phrases.length - 1);
}

export function phraseFor(config: Pick<WidgetConfig, "phrases">, shownThisVisit: number, creatorName: string): string {
  const firstName = (creatorName || "o criador").split(" ")[0];
  return config.phrases[phraseIndexFor(config, shownThisVisit)].split("{nome}").join(firstName);
}

/** O trecho que o criador cola no próprio site (antes de `</body>`). */
export function buildWidgetSnippet(siteOrigin: string, slug: string): string {
  return `<script src="${siteOrigin.replace(/\/$/, "")}/api/widget.js" data-slug="${slug}" async></script>`;
}

export interface WidgetUrlEvaluation {
  show: boolean;
  reason: string;
}

/**
 * Página de teste de URL (painel): diz se o widget apareceria naquela
 * URL, e por quê. Usa um visitante novo (nunca viu o widget) — o estado
 * real de quem visita o site pode segurar a exibição mesmo com tudo certo
 * aqui (limites de frequência).
 */
export function evaluateWidgetForUrl(
  config: WidgetConfig,
  url: string,
  state: WidgetVisitorState = EMPTY_WIDGET_VISITOR_STATE,
  shownThisVisit = 0,
  now: number = Date.now(),
  visitStartedAt: number = now,
): WidgetUrlEvaluation {
  if (!config.enabled) return { show: false, reason: "O widget está desligado — ative-o para aparecer." };
  if (!urlAllowed(config, url)) {
    const hidden = config.hideUrls.some((pattern) => pattern && url.includes(pattern));
    return {
      show: false,
      reason: hidden
        ? "Esta URL está em “nunca mostrar” — o widget nunca aparece nela."
        : "Esta URL não está em “onde mostrar” — o widget só aparece nas URLs listadas.",
    };
  }
  if (state.never) return { show: false, reason: "Este visitante pediu para não ver mais o widget." };
  if (state.total >= config.maxTotal) return { show: false, reason: `Limite total atingido (${config.maxTotal} exibições).` };
  if (state.lastClosedAt && state.lastClosedAt < visitStartedAt && now - state.lastClosedAt < config.remindAfterDays * 86_400_000) {
    return { show: false, reason: `O visitante fechou há menos de ${config.remindAfterDays} ${config.remindAfterDays === 1 ? "dia" : "dias"} — o widget só volta depois.` };
  }
  if (shownThisVisit >= config.maxPerVisit) return { show: false, reason: `Limite por visita atingido (${config.maxPerVisit}x nesta visita).` };
  if (state.lastShownAt && now - state.lastShownAt < config.intervalSeconds * 1000) {
    return { show: false, reason: `Ainda dentro do intervalo entre pedidos (${config.intervalSeconds}s).` };
  }
  return { show: true, reason: `O widget apareceria nesta URL, ${config.firstDelaySeconds}s depois de abrir a página.` };
}

export interface InstallGuide {
  id: string;
  title: string;
  intro: string;
  steps: string[];
}

/** Guias de instalação do script (o código é o mesmo para todos — muda
 * só onde colar). Textos próprios, escritos para o Cafezinho. */
export const INSTALL_GUIDES: InstallGuide[] = [
  {
    id: "direct",
    title: "Código direto",
    intro: "Para qualquer site com acesso ao HTML.",
    steps: [
      "Copie o código abaixo.",
      "Cole antes do fechamento da tag </body> em todas as páginas onde o widget pode aparecer.",
      "Pronto: o pedido aparece conforme a frequência configurada.",
    ],
  },
  {
    id: "gtm",
    title: "Google Tag Manager",
    intro: "Para sites que já usam o GTM.",
    steps: [
      "No GTM, crie uma tag do tipo “HTML personalizado”.",
      "Cole o código abaixo no campo de HTML.",
      "Em “Acionamento”, escolha “All Pages” (ou as páginas onde o widget pode aparecer).",
      "Salve, envie e publique o contêiner.",
    ],
  },
  {
    id: "wordpress",
    title: "WordPress",
    intro: "Sem plugin novo: use o campo de scripts do tema ou um plugin de cabeçalho/rodapé.",
    steps: [
      "Copie o código abaixo.",
      "No painel do WordPress, vá em Aparência → Personalizar → “Código” ou use um plugin de inserir scripts no rodapé.",
      "Cole o código no campo de rodapé (antes de </body>) e salve.",
    ],
  },
  {
    id: "webflow",
    title: "Webflow",
    intro: "O código vai nas configurações do site.",
    steps: [
      "Copie o código abaixo.",
      "No Webflow, abra Configurações do site → “Custom Code”.",
      "Cole o código no campo “Footer Code” e salve.",
      "Publique o site.",
    ],
  },
  {
    id: "wix",
    title: "Wix",
    intro: "O Wix aceita HTML incorporado por página ou no site inteiro.",
    steps: [
      "Copie o código abaixo.",
      "No editor do Wix, vá em Configurações → “Código personalizado” → “Adicionar código personalizado”.",
      "Cole o código, marque “Todas as páginas” e “Colocar o código no corpo — fim”.",
      "Aplique e publique o site.",
    ],
  },
  {
    id: "shopify",
    title: "Shopify",
    intro: "O código vai no tema da loja.",
    steps: [
      "Copie o código abaixo.",
      "No admin da Shopify, vá em Loja virtual → Temas → “Editar código”.",
      "Abra o arquivo theme.liquid e cole o código antes do fechamento de </body>.",
      "Salve.",
    ],
  },
];
