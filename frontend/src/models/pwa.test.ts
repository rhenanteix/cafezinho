import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * PWA (Fase 6 — P2-6): o manifest precisa ser válido e instalável
 * (nome, início, exibição, ícones 192/512 + maskable) e o service
 * worker precisa existir com o cache do app shell. Os ícones são
 * gerados por frontend/scripts/generate-icons.mjs.
 */
const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "..", "..", "public");
const srcDir = join(here, "..");

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
}

describe("PWA — manifest, ícones e service worker (Fase 6, P2-6)", () => {
  it("manifest.json válido e instalável", () => {
    const raw = readFileSync(join(publicDir, "manifest.json"), "utf8");
    const manifest = JSON.parse(raw) as Manifest;
    expect(manifest.name).toContain("Cafezinho");
    expect(manifest.short_name).toBe("Cafezinho");
    expect(manifest.start_url).toBe("/");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#7c3aed");
    expect(manifest.background_color).toBeTruthy();
    const sizes = manifest.icons.map((i) => `${i.sizes}:${i.purpose ?? "any"}`);
    expect(sizes).toContain("192x192:any");
    expect(sizes).toContain("512x512:any");
    expect(sizes).toContain("512x512:maskable");
    for (const icon of manifest.icons) {
      expect(icon.type).toBe("image/png");
      expect(existsSync(join(publicDir, icon.src.replace(/^\//, "")))).toBe(true);
    }
  });

  it("ícones PNG com as dimensões declaradas", () => {
    for (const [file, width] of [
      ["icons/icon-192.png", 192],
      ["icons/icon-512.png", 512],
      ["icons/icon-maskable-512.png", 512],
    ] as const) {
      const buf = readFileSync(join(publicDir, file));
      expect(buf.slice(1, 4).toString()).toBe("PNG");
      expect(buf.readUInt32BE(16)).toBe(width);
      expect(buf.readUInt32BE(20)).toBe(width);
    }
  });

  it("service worker com cache do app shell (install + fetch + activate)", () => {
    const sw = readFileSync(join(publicDir, "sw.js"), "utf8");
    expect(sw).toContain("cafezinho-shell-v1");
    expect(sw).toContain('"/"');
    expect(sw).toContain('"/explorar"');
    expect(sw).toContain('"/manifest.json"');
    expect(sw).toContain("addEventListener(\"install\"");
    expect(sw).toContain("addEventListener(\"activate\"");
    expect(sw).toContain("addEventListener(\"fetch\"");
    // Nada de cache de API: apoios e painel são sempre rede.
    expect(sw).toContain('/api/');
  });

  it("layout registra o service worker e declara o manifest", () => {
    const layout = readFileSync(join(srcDir, "app", "layout.tsx"), "utf8");
    expect(layout).toContain('manifest: "/manifest.json"');
    expect(layout).toContain("ServiceWorkerRegister");
    expect(layout).toContain('themeColor: "#7c3aed"');
    expect(layout).toContain("appleWebApp");
    const register = readFileSync(join(srcDir, "views", "components", "ServiceWorkerRegister.tsx"), "utf8");
    expect(register).toContain('navigator.serviceWorker.register("/sw.js")');
  });
});
