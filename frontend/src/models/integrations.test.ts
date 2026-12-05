import { describe, expect, it } from "vitest";
import { CREATOR_WEBHOOK_EVENT_LABELS, overlayJsonUrl, overlayUrl } from "./integrations";

describe("integrações — regras puras (Fase 6, P2-5)", () => {
  it("rótulos dos eventos do webhook em pt-BR", () => {
    expect(CREATOR_WEBHOOK_EVENT_LABELS.support_confirmed).toBe("Apoio confirmado");
    expect(CREATOR_WEBHOOK_EVENT_LABELS.goal_reached).toBe("Meta batida");
    expect(CREATOR_WEBHOOK_EVENT_LABELS.subscription_created).toBe("Nova assinatura");
  });

  it("overlayUrl: endpoint público do criador", () => {
    expect(overlayUrl("https://cafezinho.dev", "kai-streamer")).toBe("https://cafezinho.dev/api/creators/kai-streamer/overlay");
    expect(overlayJsonUrl("https://cafezinho.dev", "kai-streamer")).toBe("https://cafezinho.dev/api/creators/kai-streamer/overlay?format=json");
  });
});
