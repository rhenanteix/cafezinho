/**
 * Gera os ícones PNG do PWA (192 e 512) sem dependências externas:
 * um codificador PNG mínimo (zlib + CRC32) que desenha a xícara do
 * Cafezinho sobre o gradiente roxo da marca. Rode com:
 *   node scripts/generate-icons.mjs
 * Saída: public/icons/icon-192.png, icon-512.png e icon-maskable-512.png.
 */
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "public", "icons");
mkdirSync(outDir, { recursive: true });

// CRC32 (tabela gerada na hora, polinômio 0xEDB88320).
const crcTable = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filtro: nenhum
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---- Desenho (coordenadas em 512, escaladas para o tamanho final) ----
function draw(size, maskable) {
  const scale = size / 512;
  const px = Buffer.alloc(size * size * 4);
  const set = (x, y, r, g, b, a = 255) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = r;
    px[i + 1] = g;
    px[i + 2] = b;
    px[i + 3] = a;
  };
  const blend = (x, y, r, g, b, alpha) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    px[i] = Math.round(px[i] * (1 - alpha) + r * alpha);
    px[i + 1] = Math.round(px[i + 1] * (1 - alpha) + g * alpha);
    px[i + 2] = Math.round(px[i + 2] * (1 - alpha) + b * alpha);
    px[i + 3] = 255;
  };
  // Fundo: gradiente vertical roxo da marca (#7c3aed → #a855f7). No
  // maskable, a arte vai com margem (safe zone) para o recorte do SO.
  const pad = maskable ? 56 * scale : 0;
  for (let y = 0; y < size; y++) {
    const t = y / size;
    const r = Math.round(124 + (168 - 124) * t);
    const g = Math.round(58 + (85 - 58) * t);
    const b = Math.round(237 + (247 - 237) * t);
    for (let x = 0; x < size; x++) set(x, y, r, g, b);
  }
  const rect = (x0, y0, x1, y1, r, g, b) => {
    for (let y = Math.round(y0 * scale + pad); y < Math.round(y1 * scale + pad); y++)
      for (let x = Math.round(x0 * scale + pad); x < Math.round(x1 * scale + pad); x++) set(x, y, r, g, b);
  };
  const circle = (cx, cy, rad, r, g, b) => {
    const R = rad * scale;
    for (let y = Math.round((cy - rad) * scale + pad); y < Math.round((cy + rad) * scale + pad); y++)
      for (let x = Math.round((cx - rad) * scale + pad); x < Math.round((cx + rad) * scale + pad); x++) {
        const dx = x - (cx * scale + pad);
        const dy = y - (cy * scale + pad);
        if (dx * dx + dy * dy <= R * R) set(x, y, r, g, b);
      }
  };
  const ring = (cx, cy, rad, thick, r, g, b) => {
    const R = rad * scale;
    const T = thick * scale;
    for (let y = Math.round((cy - rad) * scale + pad); y < Math.round((cy + rad) * scale + pad); y++)
      for (let x = Math.round((cx - rad) * scale + pad); x < Math.round((cx + rad) * scale + pad); x++) {
        const dx = x - (cx * scale + pad);
        const dy = y - (cy * scale + pad);
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= R && d >= R - T) set(x, y, r, g, b);
      }
  };
  // Vapor (dois traços brancos semi-transparentes).
  const steam = (x0, y0, x1, y1) => {
    for (let y = Math.round(y0 * scale + pad); y < Math.round(y1 * scale + pad); y++)
      for (let x = Math.round(x0 * scale + pad); x < Math.round(x1 * scale + pad); x++) blend(x, y, 255, 255, 255, 0.85);
  };
  steam(205, 108, 225, 168);
  steam(287, 96, 307, 168);
  // Xícara branca: corpo, alça (anel) e pires.
  rect(150, 190, 330, 340, 255, 255, 255);
  ring(348, 265, 52, 22, 255, 255, 255);
  rect(118, 358, 362, 378, 255, 255, 255);
  circle(240, 265, 52, 124, 58, 237); // café dentro da xícara
  return encodePng(size, size, px);
}

for (const [name, size, maskable] of [
  ["icon-192.png", 192, false],
  ["icon-512.png", 512, false],
  ["icon-maskable-512.png", 512, true],
]) {
  writeFileSync(join(outDir, name), draw(size, maskable));
  console.log(`gerado: public/icons/${name} (${size}x${size})`);
}
