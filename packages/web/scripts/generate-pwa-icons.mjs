/**
 * Generates minimal solid-color PNG icons for the PWA manifest.
 * Run: node scripts/generate-pwa-icons.mjs
 */
import { createWriteStream } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = join(__dirname, "..", "public", "icons");

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

/** RGB 0x0f0f0f with a subtle lighter "T" for visibility at large sizes */
function createPng(width, height) {
  const r = 0x0f,
    g = 0x0f,
    b = 0x0f;
  const tr = 0x3a,
    tg = 0x8b,
    tb = 0xff; // accent-ish blue for the letter

  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);

  const thick = Math.max(1, Math.floor(width * 0.08));
  const barW = Math.floor(width * 0.55);
  const barH = thick * 3;
  const topY = Math.floor(height * 0.22);
  const stemX = Math.floor((width - thick) / 2);

  for (let y = 0; y < height; y++) {
    const off = y * rowSize;
    raw[off] = 0; // filter: None
    for (let x = 0; x < width; x++) {
      const i = off + 1 + x * 4;
      let rr = r,
        gg = g,
        bb = b;
      const inTopBar =
        y >= topY &&
        y < topY + barH &&
        x >= Math.floor((width - barW) / 2) &&
        x < Math.floor((width + barW) / 2);
      const inStem =
        x >= stemX &&
        x < stemX + thick &&
        y >= topY + barH &&
        y < Math.floor(height * 0.82);
      if (inTopBar || inStem) {
        rr = tr;
        gg = tg;
        bb = tb;
      }
      raw[i] = rr;
      raw[i + 1] = gg;
      raw[i + 2] = bb;
      raw[i + 3] = 255;
    }
  }

  const idat = deflateSync(raw, { level: 9 });

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", idat),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

await mkdir(publicDir, { recursive: true });
for (const size of [192, 512]) {
  const png = createPng(size, size);
  const path = join(publicDir, `icon-${size}.png`);
  await new Promise((resolve, reject) => {
    const ws = createWriteStream(path);
    ws.on("finish", resolve);
    ws.on("error", reject);
    ws.end(png);
  });
  console.log("Wrote", path);
}
