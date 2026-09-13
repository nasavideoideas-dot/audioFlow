#!/usr/bin/env node
/**
 * Generates the raster favicon set from public/favicon.svg.
 *
 *   node scripts/generate-icons.mjs
 *
 * Why this exists: there is no SVG rasterizer available in this project (no
 * sharp/resvg/canvas, and `sips` cannot read SVG), so this script does the job
 * itself. It deliberately implements only the small slice of SVG that
 * public/favicon.svg uses — <linearGradient> with hex stops, <rect> with rx/ry,
 * and <path> with absolute M/L/C/Z. It is NOT a general SVG renderer; if the
 * favicon ever grows a feature beyond that subset, this script will need to
 * grow with it (it throws instead of silently dropping unsupported bits).
 *
 * favicon.svg stays the single source of truth: every PNG here is derived from
 * it, so edit the SVG and re-run rather than touching the PNGs by hand.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const SVG_PATH = path.join(ROOT, 'public', 'favicon.svg');
const OUT_DIR = path.join(ROOT, 'public');

/* -------------------------------------------------------------------------- */
/* SVG parsing (narrow subset)                                                */
/* -------------------------------------------------------------------------- */

function parseAttrs(source) {
  const attrs = {};
  const re = /([\w:-]+)\s*=\s*"([^"]*)"/g;
  let m;
  while ((m = re.exec(source))) attrs[m[1]] = m[2];
  return attrs;
}

function hexToRgb(hex) {
  const h = hex.trim().replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function num(value, fallback) {
  const n = parseFloat(value);
  return Number.isFinite(n) ? n : fallback;
}

function parseGradients(svg) {
  const gradients = {};
  const re = /<linearGradient\b([^>]*)>([\s\S]*?)<\/linearGradient>/g;
  let m;
  while ((m = re.exec(svg))) {
    const attrs = parseAttrs(m[1]);
    const stops = [];
    const stopRe = /<stop\b([^>]*?)\/>/g;
    let s;
    while ((s = stopRe.exec(m[2]))) {
      const sa = parseAttrs(s[1]);
      stops.push({ offset: num(sa.offset, 0), color: hexToRgb(sa['stop-color']) });
    }
    if (!stops.length) throw new Error(`gradient #${attrs.id} has no stops`);
    stops.sort((a, b) => a.offset - b.offset);
    gradients[attrs.id] = {
      x1: num(attrs.x1, 0),
      y1: num(attrs.y1, 0),
      x2: num(attrs.x2, 1),
      y2: num(attrs.y2, 0),
      stops,
    };
  }
  return gradients;
}

function fillRef(fill) {
  const m = /^url\(#([\w-]+)\)$/.exec((fill || '').trim());
  if (!m) throw new Error(`unsupported fill "${fill}" — only url(#gradient) is handled`);
  return m[1];
}

/** Shapes in document order, taken from the markup after </defs>. */
function parseShapes(svg) {
  const defsEnd = svg.indexOf('</defs>');
  const body = defsEnd >= 0 ? svg.slice(defsEnd) : svg;
  const shapes = [];
  const re = /<(rect|path)\b([\s\S]*?)\/>/g;
  let m;
  while ((m = re.exec(body))) {
    const attrs = parseAttrs(m[2]);
    if (m[1] === 'rect') {
      shapes.push({
        kind: 'rect',
        x: num(attrs.x, 0),
        y: num(attrs.y, 0),
        w: num(attrs.width, 0),
        h: num(attrs.height, 0),
        rx: num(attrs.rx, 0),
        ry: num(attrs.ry, num(attrs.rx, 0)),
        gradient: fillRef(attrs.fill),
      });
    } else {
      shapes.push({ kind: 'path', d: attrs.d, gradient: fillRef(attrs.fill) });
    }
  }
  if (!shapes.length) throw new Error('no shapes found in favicon.svg');
  return shapes;
}

/* -------------------------------------------------------------------------- */
/* Path flattening                                                            */
/* -------------------------------------------------------------------------- */

const KAPPA = 0.5522847498307936;

/** Turns curves into polylines. `detail` scales segment count with output size. */
class Flattener {
  constructor(detail) {
    this.detail = detail;
    this.subpaths = [];
    this.current = null;
    this.pos = [0, 0];
    this.startPos = [0, 0];
  }

  moveTo(x, y) {
    this.current = [[x, y]];
    this.subpaths.push(this.current);
    this.pos = [x, y];
    this.startPos = [x, y];
  }

  lineTo(x, y) {
    if (!this.current) this.moveTo(x, y);
    else {
      this.current.push([x, y]);
      this.pos = [x, y];
    }
  }

  curveTo(x1, y1, x2, y2, x, y) {
    const [x0, y0] = this.pos;
    const hull =
      Math.hypot(x1 - x0, y1 - y0) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x - x2, y - y2);
    const steps = Math.max(6, Math.min(240, Math.ceil((hull * this.detail) / 1.2)));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      const px = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x;
      const py = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y;
      this.current.push([px, py]);
    }
    this.pos = [x, y];
  }

  close() {
    if (this.current) this.current.push([this.startPos[0], this.startPos[1]]);
    this.pos = [this.startPos[0], this.startPos[1]];
  }
}

function flattenRect(shape, detail, squareCorners) {
  const f = new Flattener(detail);
  const { x, y, w, h } = shape;
  const rx = squareCorners ? 0 : Math.min(shape.rx, w / 2);
  const ry = squareCorners ? 0 : Math.min(shape.ry, h / 2);

  if (rx <= 0 || ry <= 0) {
    f.moveTo(x, y);
    f.lineTo(x + w, y);
    f.lineTo(x + w, y + h);
    f.lineTo(x, y + h);
    f.close();
    return f.subpaths;
  }

  const cx = rx * KAPPA;
  const cy = ry * KAPPA;
  f.moveTo(x + rx, y);
  f.lineTo(x + w - rx, y);
  f.curveTo(x + w - rx + cx, y, x + w, y + ry - cy, x + w, y + ry);
  f.lineTo(x + w, y + h - ry);
  f.curveTo(x + w, y + h - ry + cy, x + w - rx + cx, y + h, x + w - rx, y + h);
  f.lineTo(x + rx, y + h);
  f.curveTo(x + rx - cx, y + h, x, y + h - ry + cy, x, y + h - ry);
  f.lineTo(x, y + ry);
  f.curveTo(x, y + ry - cy, x + rx - cx, y, x + rx, y);
  f.close();
  return f.subpaths;
}

function flattenPath(d, detail) {
  const f = new Flattener(detail);
  const tokens = d.match(/[MLCZmlcz]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
  let i = 0;
  let command = null;
  const next = () => {
    const v = parseFloat(tokens[i++]);
    if (!Number.isFinite(v)) throw new Error(`bad number in path data near token ${i}`);
    return v;
  };

  while (i < tokens.length) {
    const token = tokens[i];
    if (/^[MLCZmlcz]$/.test(token)) {
      command = token;
      i++;
      if (command === 'Z' || command === 'z') {
        f.close();
        continue;
      }
    }
    if (!command) throw new Error('path data does not start with a command');
    switch (command) {
      case 'M':
        f.moveTo(next(), next());
        command = 'L'; // implicit repeats after M are lineto
        break;
      case 'L':
        f.lineTo(next(), next());
        break;
      case 'C':
        f.curveTo(next(), next(), next(), next(), next(), next());
        break;
      default:
        throw new Error(`unsupported path command "${command}" — use absolute M/L/C/Z`);
    }
  }
  return f.subpaths;
}

/* -------------------------------------------------------------------------- */
/* Rasterizer                                                                 */
/* -------------------------------------------------------------------------- */

function boundsOf(subpaths) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const sp of subpaths) {
    for (const [x, y] of sp) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

function addSpan(cov, rowOffset, width, xa, xb, weight) {
  let a = Math.max(0, xa);
  let b = Math.min(width, xb);
  if (b <= a) return;
  const first = Math.floor(a);
  const last = Math.ceil(b);
  for (let i = first; i < last; i++) {
    const overlap = Math.min(b, i + 1) - Math.max(a, i);
    if (overlap > 0) cov[rowOffset + i] += overlap * weight;
  }
}

/** Anti-aliased nonzero-winding fill. Returns per-pixel coverage in 0..1. */
function coverageOf(subpaths, size, scale, subsamples) {
  const edges = [];
  for (const sp of subpaths) {
    for (let i = 0; i < sp.length; i++) {
      const a = sp[i];
      const b = sp[(i + 1) % sp.length];
      const ay = a[1] * scale;
      const by = b[1] * scale;
      if (ay === by) continue;
      edges.push({
        ax: a[0] * scale,
        ay,
        bx: b[0] * scale,
        by,
        dir: by > ay ? 1 : -1,
      });
    }
  }

  const cov = new Float32Array(size * size);
  const weight = 1 / subsamples;
  const crossings = [];

  for (let py = 0; py < size; py++) {
    const rowOffset = py * size;
    for (let s = 0; s < subsamples; s++) {
      const y = py + (s + 0.5) / subsamples;
      crossings.length = 0;
      for (const e of edges) {
        const lo = Math.min(e.ay, e.by);
        const hi = Math.max(e.ay, e.by);
        if (y < lo || y >= hi) continue;
        const t = (y - e.ay) / (e.by - e.ay);
        crossings.push({ x: e.ax + t * (e.bx - e.ax), dir: e.dir });
      }
      if (crossings.length < 2) continue;
      crossings.sort((p, q) => p.x - q.x);
      let winding = 0;
      for (let i = 0; i < crossings.length - 1; i++) {
        winding += crossings[i].dir;
        if (winding !== 0) {
          addSpan(cov, rowOffset, size, crossings[i].x, crossings[i + 1].x, weight);
        }
      }
    }
  }
  return cov;
}

/**
 * Samples a linear gradient in objectBoundingBox units — the SVG default. The
 * point is normalised into the shape's own bounding box first, which is why a
 * diagonal gradient on a non-square shape comes out skewed, exactly as a
 * browser renders it.
 */
function sampleGradient(gradient, bbox, x, y) {
  const u = bbox.w > 0 ? (x - bbox.x) / bbox.w : 0;
  const v = bbox.h > 0 ? (y - bbox.y) / bbox.h : 0;
  const dx = gradient.x2 - gradient.x1;
  const dy = gradient.y2 - gradient.y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((u - gradient.x1) * dx + (v - gradient.y1) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));

  const stops = gradient.stops;
  if (t <= stops[0].offset) return stops[0].color;
  const lastStop = stops[stops.length - 1];
  if (t >= lastStop.offset) return lastStop.color;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.offset && t <= b.offset) {
      const span = b.offset - a.offset;
      const k = span > 0 ? (t - a.offset) / span : 0;
      return [
        a.color[0] + (b.color[0] - a.color[0]) * k,
        a.color[1] + (b.color[1] - a.color[1]) * k,
        a.color[2] + (b.color[2] - a.color[2]) * k,
      ];
    }
  }
  return lastStop.color;
}

function render(shapes, gradients, viewBox, size, { squareBackground = false, contentScale = 1 } = {}) {
  const scale = size / viewBox;
  const detail = Math.max(1, scale * 3);
  const subsamples = size <= 64 ? 16 : size <= 256 ? 8 : 5;
  const center = viewBox / 2;

  // Straight (non-premultiplied) RGBA accumulator.
  const dst = new Float32Array(size * size * 4);

  shapes.forEach((shape, index) => {
    const isBackground = index === 0;
    let subpaths =
      shape.kind === 'rect'
        ? flattenRect(shape, detail, squareBackground && isBackground)
        : flattenPath(shape.d, detail);

    // Maskable icons get cropped to the platform's shape, so the artwork is
    // pulled into the safe zone while the background still bleeds to the edge.
    if (contentScale !== 1 && !isBackground) {
      subpaths = subpaths.map((sp) =>
        sp.map(([x, y]) => [
          center + (x - center) * contentScale,
          center + (y - center) * contentScale,
        ])
      );
    }

    const bbox = boundsOf(subpaths);
    const gradient = gradients[shape.gradient];
    if (!gradient) throw new Error(`missing gradient #${shape.gradient}`);

    const cov = coverageOf(subpaths, size, scale, subsamples);

    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        const srcA = Math.min(1, cov[py * size + px]);
        if (srcA <= 0.0001) continue;

        const ux = (px + 0.5) / scale;
        const uy = (py + 0.5) / scale;
        const [sr, sg, sb] = sampleGradient(gradient, bbox, ux, uy);

        const o = (py * size + px) * 4;
        const dstA = dst[o + 3];
        const outA = srcA + dstA * (1 - srcA);
        if (outA <= 0) continue;
        const inv = 1 - srcA;
        dst[o] = (sr * srcA + dst[o] * dstA * inv) / outA;
        dst[o + 1] = (sg * srcA + dst[o + 1] * dstA * inv) / outA;
        dst[o + 2] = (sb * srcA + dst[o + 2] * dstA * inv) / outA;
        dst[o + 3] = outA;
      }
    }
  });

  const out = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    out[i * 4] = Math.round(Math.max(0, Math.min(255, dst[i * 4])));
    out[i * 4 + 1] = Math.round(Math.max(0, Math.min(255, dst[i * 4 + 1])));
    out[i * 4 + 2] = Math.round(Math.max(0, Math.min(255, dst[i * 4 + 2])));
    out[i * 4 + 3] = Math.round(Math.max(0, Math.min(255, dst[i * 4 + 3] * 255)));
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* PNG + ICO encoding                                                         */
/* -------------------------------------------------------------------------- */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, rgba) {
  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (stride + 1)] = 0; // filter: none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

/** PNG-in-ICO container. Supported by every browser that still reads .ico. */
function encodeIco(entries) {
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);

  let offset = header.length;
  entries.forEach((entry, i) => {
    const o = 6 + 16 * i;
    header[o] = entry.size >= 256 ? 0 : entry.size;
    header[o + 1] = entry.size >= 256 ? 0 : entry.size;
    header[o + 2] = 0; // palette size
    header[o + 3] = 0; // reserved
    header.writeUInt16LE(1, o + 4); // colour planes
    header.writeUInt16LE(32, o + 6); // bits per pixel
    header.writeUInt32LE(entry.png.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += entry.png.length;
  });

  return Buffer.concat([header, ...entries.map((e) => e.png)]);
}

/* -------------------------------------------------------------------------- */
/* Main                                                                       */
/* -------------------------------------------------------------------------- */

const svg = fs.readFileSync(SVG_PATH, 'utf8');
const viewBoxAttr = /viewBox\s*=\s*"([^"]+)"/.exec(svg);
if (!viewBoxAttr) throw new Error('favicon.svg has no viewBox');
const vb = viewBoxAttr[1].trim().split(/[\s,]+/).map(Number);
if (vb[0] !== 0 || vb[1] !== 0 || vb[2] !== vb[3]) {
  throw new Error(`expected a square viewBox starting at 0 0, got "${viewBoxAttr[1]}"`);
}

const gradients = parseGradients(svg);
const shapes = parseShapes(svg);

const TARGETS = [
  { file: 'favicon-32.png', size: 32 },
  { file: 'favicon-96.png', size: 96 },
  // iOS masks this itself, so it ships with square corners and no transparency.
  { file: 'apple-touch-icon.png', size: 180, squareBackground: true },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
  // Maskable: full-bleed background, artwork inside the 80% safe zone.
  { file: 'icon-maskable-512.png', size: 512, squareBackground: true, contentScale: 0.76 },
];

for (const target of TARGETS) {
  const rgba = render(shapes, gradients, vb[2], target.size, {
    squareBackground: target.squareBackground,
    contentScale: target.contentScale,
  });
  const png = encodePng(target.size, rgba);
  fs.writeFileSync(path.join(OUT_DIR, target.file), png);
  console.log(`${target.file.padEnd(24)} ${target.size}x${target.size}  ${png.length} bytes`);
}

const icoEntries = [16, 32, 48].map((size) => ({
  size,
  png: encodePng(size, render(shapes, gradients, vb[2], size)),
}));
const ico = encodeIco(icoEntries);
fs.writeFileSync(path.join(OUT_DIR, 'favicon.ico'), ico);
console.log(`${'favicon.ico'.padEnd(24)} 16/32/48     ${ico.length} bytes`);
