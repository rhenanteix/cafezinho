import { describe, expect, it } from "vitest";
import { isLayoutId, isThemeId, LAYOUTS, resolveTheme, THEMES } from "./themes";

const HEX = /^#[0-9a-f]{6}$/;

describe("temas da página", () => {
  it("tem 6 temas com nome e cores hex válidas", () => {
    expect(THEMES).toHaveLength(6);
    expect(THEMES.map((t) => t.id)).toEqual(["uva", "cafe", "menta", "oceano", "rosa", "grafite"]);
    for (const theme of THEMES) {
      expect(theme.name.length).toBeGreaterThan(1);
      expect(theme.primary).toMatch(HEX);
      expect(theme.primaryDark).toMatch(HEX);
      expect(theme.background).toMatch(HEX);
      expect(theme.soft).toMatch(HEX);
    }
  });

  it("resolve o tema pelo id e cai no padrão quando o id é desconhecido", () => {
    expect(resolveTheme("oceano").name).toBe("Oceano");
    expect(resolveTheme("uva").primary).toBe("#7c5cff");
    expect(resolveTheme("neon").id).toBe("uva");
    expect(resolveTheme(null).id).toBe("uva");
    expect(resolveTheme(undefined).id).toBe("uva");
  });

  it("valida ids de tema e layout", () => {
    expect(isThemeId("menta")).toBe(true);
    expect(isThemeId("neon")).toBe(false);
    expect(isLayoutId("card")).toBe(true);
    expect(isLayoutId("list")).toBe(true);
    expect(isLayoutId("grade")).toBe(false);
    expect(LAYOUTS.map((l) => l.id)).toEqual(["card", "list"]);
  });
});
