// 应用图标的像素画：紫色渐变圆角方块 + 白色四角星，纯 Node（不依赖 Electron），可以离线生成 .ico。
import zlib from 'node:zlib';

const CRC_TABLE = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});

function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

export function encodePng(width, height, rgba) {
  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const lerp = (a, b, t) => a + (b - a) * t;

/** 归一化坐标 (px, py) 处的颜色；size 只用来算抗锯齿宽度 */
function sample(px, py, size) {
  const inset = 0.06;
  const radius = 0.26;
  const half = 0.5 - inset;
  const dx = Math.max(Math.abs(px - 0.5) - (half - radius), 0);
  const dy = Math.max(Math.abs(py - 0.5) - (half - radius), 0);
  const dist = Math.hypot(dx, dy) - radius; // <0 在圆角方块内
  const bg = clamp01(0.5 - dist * size);
  const t = (px + py) / 2;
  const cr = lerp(143, 176, t);
  const cg = lerp(128, 108, t);
  // 四角星：|u|^p + |v|^p <= 1
  const u = (px - 0.5) / 0.34;
  const v = (py - 0.5) / 0.34;
  const d = Math.abs(u) ** 0.55 + Math.abs(v) ** 0.55;
  const star = clamp01((1 - d) * size * 0.9) * bg;
  return [lerp(cr, 255, star), lerp(cg, 255, star), 255, bg];
}

export function renderIconPng(size) {
  const S = 3; // 3x3 超采样抗锯齿
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const c = sample((x + (sx + 0.5) / S) / size, (y + (sy + 0.5) / S) / size, size);
          r += c[0];
          g += c[1];
          b += c[2];
          a += c[3];
        }
      }
      const n = S * S;
      const i = (y * size + x) * 4;
      rgba[i] = r / n;
      rgba[i + 1] = g / n;
      rgba[i + 2] = b / n;
      rgba[i + 3] = a / n;
    }
  }
  return encodePng(size, size, rgba);
}

/** 多尺寸 .ico（每层都是 PNG，Vista 起支持） */
export function buildIco(sizes = [16, 24, 32, 48, 64, 128, 256]) {
  const images = sizes.map((s) => renderIconPng(s));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);
  let offset = 6 + images.length * 16;
  const entries = images.map((img, i) => {
    const e = Buffer.alloc(16);
    e[0] = sizes[i] >= 256 ? 0 : sizes[i]; // 宽
    e[1] = sizes[i] >= 256 ? 0 : sizes[i]; // 高
    e[2] = 0; // 调色板
    e[3] = 0; // reserved
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(img.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += img.length;
    return e;
  });
  return Buffer.concat([header, ...entries, ...images]);
}
