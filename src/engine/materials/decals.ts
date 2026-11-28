/**
 * Canvas2D procedural decals, shipping container logos, safety plates, stencil labels, and number badges.
 * Canvas2D 程序化贴花：危化标识、航运公司标志、安全铭牌、喷漆模板标签与数字标号。
 */

import * as THREE from 'three';

const FONT_STENCIL = '"Big Shoulders Display", "Barlow Condensed", "Arial Narrow", Impact, "Helvetica Neue", Arial, sans-serif';
const FONT_SANS = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
const FONT_MONO = '"IBM Plex Mono", "DejaVu Sans Mono", Menlo, Consolas, monospace';

const PALETTE: Record<string, [number, number, number]> = {
  white: [226, 223, 213],
  black: [24, 24, 26],
  yellow: [222, 172, 30],
  red: [168, 36, 28],
  navy: [24, 38, 58],
  orange: [206, 100, 30],
};

const rgba = (rgb: [number, number, number], alpha = 1): string =>
  `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha})`;

const SKIP_STENCIL_BRIDGES = new Set(['I', '1', ' ', '-', '.', '/', ':', ',', "'", '!', '·']);

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return (): number => {
    s |= 0;
    s = (s + 1831565813) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function fnv1a(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function jaggedPoly(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rnd: () => number,
  jitter = 0.35,
  steps = 9,
): void {
  ctx.beginPath();
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const r = radius * (1 - jitter + rnd() * jitter * 2);
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i) ctx.lineTo(px, py);
    else ctx.moveTo(px, py);
  }
  ctx.closePath();
}

function applyPaintDistress(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  amount: number,
  rnd: () => number,
): void {
  if (amount <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';

  const chipCount = Math.floor((amount * w * h) / 700);
  for (let i = 0; i < chipCount; i++) {
    const r = Math.pow(rnd(), 3) * h * 0.09 + 0.6;
    ctx.globalAlpha = 0.45 + rnd() * 0.55;
    jaggedPoly(ctx, rnd() * w, rnd() * h, r, rnd, 0.5, 7);
    ctx.fill();
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < amount * 16; i++) {
    const x0 = rnd() * w;
    const y0 = rnd() * h;
    const ang = (rnd() - 0.5) * 0.7;
    const len = (0.1 + rnd() * 0.5) * w;
    ctx.globalAlpha = 0.5 + rnd() * 0.5;
    ctx.lineWidth = 0.5 + rnd() * rnd() * 3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len);
    ctx.stroke();
  }

  ctx.globalAlpha = 0.8;
  for (let i = 0; i < (amount * w * h) / 60; i++) {
    ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd(), 1 + rnd());
  }

  for (let i = 0; i < amount * 6; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const r = (0.1 + rnd() * 0.25) * h;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${0.25 + rnd() * 0.4})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  ctx.restore();
}

function measureTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  font: string,
  weight: string | number,
  spacing: number,
): number {
  ctx.font = `${weight} ${size}px ${font}`;
  let w = 0;
  for (const ch of text) w += ctx.measureText(ch).width + spacing;
  return w - spacing;
}

interface DrawTextOpts {
  font?: 'sans' | 'mono' | 'stencil';
  weight?: number | string;
  spacing?: number;
  bridges?: boolean;
  maxW?: number;
  fitW?: number;
  align?: 'left' | 'center' | 'right';
}

function drawStencilText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  color: string,
  opts: DrawTextOpts = {},
): number {
  const font = opts.font === 'sans' ? FONT_SANS : opts.font === 'mono' ? FONT_MONO : FONT_STENCIL;
  const weight = opts.weight || 700;
  const spacing = opts.spacing !== undefined ? opts.spacing : size * 0.06;
  const cutBridges = opts.font !== 'sans' && opts.font !== 'mono' && opts.bridges !== false;

  const rawWidth = measureTracked(ctx, text, size, font, weight, spacing);
  const scaleX = opts.maxW && rawWidth > opts.maxW ? opts.maxW / rawWidth : opts.fitW ? opts.fitW / rawWidth : 1;

  const tmp = makeCanvas(Math.ceil(rawWidth * scaleX) + 8, Math.ceil(size * 1.4));
  const tctx = tmp.getContext('2d')!;
  tctx.font = `${weight} ${size}px ${font}`;
  tctx.textBaseline = 'alphabetic';
  tctx.fillStyle = color;
  tctx.scale(scaleX, 1);

  let cursor = 4 / scaleX;
  const baseline = size * 1.08;
  for (const ch of text) {
    const adv = tctx.measureText(ch).width;
    tctx.fillText(ch, cursor, baseline);
    if (cutBridges && !SKIP_STENCIL_BRIDGES.has(ch)) {
      tctx.save();
      tctx.globalCompositeOperation = 'destination-out';
      tctx.fillRect(cursor + adv * 0.5 - size * 0.032, 0, size * 0.064, size * 1.4);
      tctx.restore();
    }
    cursor += adv + spacing;
  }

  const drawX =
    opts.align === 'center' ? x - (rawWidth * scaleX) / 2 : opts.align === 'right' ? x - rawWidth * scaleX : x;
  ctx.drawImage(tmp, drawX - 4, y - baseline);
  return rawWidth * scaleX;
}

export interface DecalEntry {
  material: THREE.MeshStandardMaterial;
  aspect: number;
}

interface InternalDecalEntry extends DecalEntry {
  texture: THREE.CanvasTexture;
}

export interface LabelRequest {
  color?: string;
  font?: 'sans' | 'stencil';
  distress?: number;
}

export interface DecalFactory {
  decal: (name: string) => DecalEntry;
  label: (text: string, opts?: LabelRequest) => DecalEntry;
  number: (digit: number) => DecalEntry;
  names: string[];
  bytes: () => number;
}

interface DecalBuildOpts {
  rough?: number;
  metal?: number;
  opacity?: number;
  doubleSide?: boolean;
  bleed?: [number, number, number];
  text?: boolean;
}

/** Create cached procedural Canvas2D decals, shipping logos, plates, and stencil text badges. */
export function createDecalFactory(anisotropy = 4): DecalFactory {
  const cache = new Map<string, DecalEntry>();
  const fontReloadCallbacks: Array<() => void> = [];
  let totalBytes = 0;

  function wrapCanvas(canvas: HTMLCanvasElement, opts: DecalBuildOpts = {}): InternalDecalEntry {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = anisotropy;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    totalBytes += canvas.width * canvas.height * 4 * 1.34;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      roughness: opts.rough !== undefined ? opts.rough : 0.7,
      metalness: opts.metal || 0,
      opacity: opts.opacity !== undefined ? opts.opacity : 1,
    });
    mat.name = 'decal';
    if (opts.doubleSide) mat.side = THREE.DoubleSide;
    return { material: mat, aspect: canvas.width / canvas.height, texture: tex };
  }

  function buildDecal(
    key: string,
    w: number,
    h: number,
    paint: (ctx: CanvasRenderingContext2D, w: number, h: number, rnd: () => number) => void,
    opts: DecalBuildOpts = {},
  ): InternalDecalEntry {
    const canvas = makeCanvas(w, h);
    const ctx2d = canvas.getContext('2d')!;
    const render = (): void => {
      ctx2d.setTransform(1, 0, 0, 1, 0, 0);
      ctx2d.clearRect(0, 0, w, h);
      ctx2d.globalAlpha = 1;
      ctx2d.globalCompositeOperation = 'source-over';
      if (opts.bleed) {
        ctx2d.fillStyle = rgba(opts.bleed, 0.012);
        ctx2d.fillRect(0, 0, w, h);
      }
      paint(ctx2d, w, h, mulberry32(fnv1a(key) + 17));
    };
    render();
    const built = wrapCanvas(canvas, opts);
    if (opts.text) {
      fontReloadCallbacks.push(() => {
        render();
        built.texture.needsUpdate = true;
      });
    }
    return built;
  }

  function drawHazardTriangle(ctx2d: CanvasRenderingContext2D, w: number, h: number, fill: string): void {
    ctx2d.lineJoin = 'round';
    ctx2d.beginPath();
    ctx2d.moveTo(w / 2, h * 0.12);
    ctx2d.lineTo(w * 0.9, h * 0.84);
    ctx2d.lineTo(w * 0.1, h * 0.84);
    ctx2d.closePath();
    ctx2d.lineWidth = w * 0.11;
    ctx2d.strokeStyle = rgba(PALETTE.black);
    ctx2d.stroke();
    ctx2d.fillStyle = fill;
    ctx2d.fill();
    ctx2d.lineWidth = w * 0.035;
    ctx2d.strokeStyle = rgba(PALETTE.black);
    ctx2d.stroke();
  }

  function drawShippingLogo(
    ctx2d: CanvasRenderingContext2D,
    w: number,
    h: number,
    ink: [number, number, number],
    drawMark: (c: CanvasRenderingContext2D, r: number, accent: string) => void,
    title: string,
    subtitle: string,
    accent?: [number, number, number],
  ): void {
    ctx2d.fillStyle = ctx2d.strokeStyle = rgba(ink);
    const markBox = h;
    ctx2d.save();
    ctx2d.translate(markBox * 0.5, markBox * 0.5);
    drawMark(ctx2d, markBox * 0.38, rgba(accent || ink));
    ctx2d.restore();
    drawStencilText(ctx2d, title, markBox * 1, h * 0.6, h * 0.42, rgba(ink), {
      weight: 900,
      bridges: false,
      maxW: w - markBox * 1.05,
      spacing: h * 0.012,
    });
    ctx2d.fillStyle = rgba(accent || ink);
    ctx2d.fillRect(markBox * 1, h * 0.67, w - markBox * 1.12, h * 0.022);
    drawStencilText(ctx2d, subtitle, markBox * 1, h * 0.84, h * 0.115, rgba(ink), {
      font: 'sans',
      weight: 600,
      spacing: h * 0.035,
      maxW: w - markBox * 1.1,
    });
  }

  const builders: Record<string, () => InternalDecalEntry> = {
    hazard_flammable: () =>
      buildDecal(
        'hazard_flammable',
        256,
        256,
        (c, w, h, rnd) => {
          c.save();
          c.translate(w / 2, h / 2);
          c.rotate(Math.PI / 4);
          c.fillStyle = rgba(PALETTE.red);
          c.fillRect(-86, -86, 172, 172);
          c.strokeStyle = rgba(PALETTE.white);
          c.lineWidth = 5;
          c.strokeRect(-76, -76, 152, 152);
          c.restore();

          c.save();
          c.translate(w / 2, h / 2 - 8);
          c.fillStyle = rgba(PALETTE.white);
          c.beginPath();
          c.moveTo(2, -64);
          c.bezierCurveTo(34, -28, 40, 6, 24, 28);
          c.bezierCurveTo(12, 44, -12, 44, -24, 28);
          c.bezierCurveTo(-40, 6, -20, -12, -15, -34);
          c.bezierCurveTo(-6, -28, 0, -44, 2, -64);
          c.fill();
          c.fillStyle = rgba(PALETTE.red);
          c.beginPath();
          c.moveTo(1, -10);
          c.bezierCurveTo(15, 6, 15, 24, 0, 31);
          c.bezierCurveTo(-15, 24, -13, 8, 1, -10);
          c.fill();
          c.fillStyle = rgba(PALETTE.white);
          c.fillRect(-34, 50, 68, 6);
          c.restore();

          drawStencilText(c, '3', w / 2, h * 0.9, 34, rgba(PALETTE.white), {
            align: 'center',
            weight: 900,
            bridges: false,
          });
          applyPaintDistress(c, w, h, 0.3, rnd);
        },
        { bleed: PALETTE.red, text: true },
      ),

    hazard_voltage: () =>
      buildDecal(
        'hazard_voltage',
        256,
        256,
        (c, w, h, rnd) => {
          drawHazardTriangle(c, w, h, rgba(PALETTE.yellow));
          c.fillStyle = rgba(PALETTE.black);
          c.save();
          c.translate(w / 2, h * 0.56);
          c.beginPath();
          [
            [12, -58],
            [-24, 4],
            [-3, 4],
            [-16, 50],
            [26, -14],
            [5, -14],
            [22, -58],
          ].forEach((pt, idx) => (idx ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
          c.closePath();
          c.fill();
          c.restore();
          applyPaintDistress(c, w, h, 0.3, rnd);
        },
        { bleed: PALETTE.yellow },
      ),

    hazard_general: () =>
      buildDecal(
        'hazard_general',
        256,
        256,
        (c, w, h, rnd) => {
          drawHazardTriangle(c, w, h, rgba(PALETTE.yellow));
          c.fillStyle = rgba(PALETTE.black);
          c.beginPath();
          c.moveTo(w / 2 - 13, h * 0.34);
          c.lineTo(w / 2 + 13, h * 0.34);
          c.lineTo(w / 2 + 7, h * 0.62);
          c.lineTo(w / 2 - 7, h * 0.62);
          c.closePath();
          c.fill();
          c.beginPath();
          c.arc(w / 2, h * 0.715, 11, 0, 7);
          c.fill();
          applyPaintDistress(c, w, h, 0.3, rnd);
        },
        { bleed: PALETTE.yellow },
      ),

    arrow: () =>
      buildDecal(
        'arrow',
        384,
        192,
        (c, w, h, rnd) => {
          c.fillStyle = rgba(PALETTE.white);
          c.beginPath();
          [
            [20, 68],
            [226, 68],
            [226, 22],
            [364, 96],
            [226, 170],
            [226, 124],
            [20, 124],
          ].forEach((pt, idx) => (idx ? c.lineTo(pt[0], pt[1]) : c.moveTo(pt[0], pt[1])));
          c.closePath();
          c.fill();
          c.globalCompositeOperation = 'destination-out';
          c.fillRect(118, 0, 9, h);
          c.fillRect(232, 0, 7, h);
          c.globalCompositeOperation = 'source-over';
          applyPaintDistress(c, w, h, 0.5, rnd);
        },
        { bleed: PALETTE.white },
      ),

    no_entry: () =>
      buildDecal(
        'no_entry',
        256,
        256,
        (c, w, h, rnd) => {
          c.fillStyle = rgba(PALETTE.white);
          c.beginPath();
          c.arc(128, 128, 112, 0, 7);
          c.fill();
          c.fillStyle = rgba(PALETTE.red);
          c.beginPath();
          c.arc(128, 128, 102, 0, 7);
          c.fill();
          c.fillStyle = rgba(PALETTE.white);
          c.fillRect(52, 106, 152, 44);
          applyPaintDistress(c, w, h, 0.3, rnd);
        },
        { bleed: PALETTE.red },
      ),

    logo_a: () =>
      buildDecal(
        'logo_a',
        640,
        192,
        (c, w, h, rnd) => {
          drawShippingLogo(
            c,
            w,
            h,
            PALETTE.white,
            (ctx2d, r) => {
              ctx2d.lineWidth = r * 0.13;
              ctx2d.beginPath();
              ctx2d.arc(0, 0, r * 0.92, 0.25 * Math.PI, 1.75 * Math.PI);
              ctx2d.stroke();
              ctx2d.beginPath();
              ctx2d.moveTo(0, -r * 1.08);
              ctx2d.lineTo(r * 0.26, 0);
              ctx2d.lineTo(0, r * 0.62);
              ctx2d.lineTo(-r * 0.26, 0);
              ctx2d.closePath();
              ctx2d.fill();
              ctx2d.beginPath();
              ctx2d.moveTo(r * 0.5, 0);
              ctx2d.lineTo(r * 1.12, -r * 0.1);
              ctx2d.lineTo(r * 1.12, r * 0.1);
              ctx2d.closePath();
              ctx2d.fill();
            },
            'NORDKAP LINE',
            'ARCTIC  ·  ATLANTIC  ·  FEEDER',
          );
          applyPaintDistress(c, w, h, 0.35, rnd);
        },
        { bleed: PALETTE.white, text: true },
      ),

    logo_b: () =>
      buildDecal(
        'logo_b',
        640,
        192,
        (c, w, h, rnd) => {
          drawShippingLogo(
            c,
            w,
            h,
            PALETTE.white,
            (ctx2d, r, accent) => {
              ctx2d.fillStyle = accent;
              for (let i = 0; i < 2; i++) {
                const y = -r * 0.35 + i * r * 0.55;
                const thick = r * (0.3 - i * 0.06);
                ctx2d.beginPath();
                ctx2d.moveTo(-r * 1.05, y - r * 0.25);
                ctx2d.quadraticCurveTo(-r * 0.3, y - r * 0.2, 0, y + r * 0.35);
                ctx2d.quadraticCurveTo(r * 0.3, y - r * 0.2, r * 1.05, y - r * 0.25);
                ctx2d.quadraticCurveTo(r * 0.35, y + thick * 0.2, 0, y + r * 0.35 + thick);
                ctx2d.quadraticCurveTo(-r * 0.35, y + thick * 0.2, -r * 1.05, y - r * 0.25);
                ctx2d.fill();
              }
            },
            'TERN OCEANIC',
            'CONTAINER SERVICES',
            PALETTE.orange,
          );
          applyPaintDistress(c, w, h, 0.35, rnd);
        },
        { bleed: PALETTE.white, text: true },
      ),

    logo_c: () =>
      buildDecal(
        'logo_c',
        640,
        192,
        (c, w, h, rnd) => {
          drawShippingLogo(
            c,
            w,
            h,
            PALETTE.navy,
            (ctx2d, r) => {
              ctx2d.beginPath();
              ctx2d.arc(0, r * 0.25, r * 0.55, Math.PI, 0);
              ctx2d.closePath();
              ctx2d.fill();
              ctx2d.lineWidth = r * 0.1;
              ctx2d.lineCap = 'butt';
              for (let i = 0; i < 7; i++) {
                const ang = Math.PI + ((i + 0.5) / 7) * Math.PI;
                ctx2d.beginPath();
                ctx2d.moveTo(Math.cos(ang) * r * 0.7, r * 0.25 + Math.sin(ang) * r * 0.7);
                ctx2d.lineTo(Math.cos(ang) * r * 1.05, r * 0.25 + Math.sin(ang) * r * 1.05);
                ctx2d.stroke();
              }
              ctx2d.fillRect(-r * 1.05, r * 0.42, r * 2.1, r * 0.13);
              ctx2d.fillRect(-r * 0.8, r * 0.68, r * 1.6, r * 0.1);
            },
            'AUREL PACIFIC',
            'DEEP SEA  ·  REEFER  ·  BULK',
          );
          applyPaintDistress(c, w, h, 0.35, rnd);
        },
        { bleed: PALETTE.navy, text: true },
      ),

    logo_d: () =>
      buildDecal(
        'logo_d',
        640,
        192,
        (c, w, h, rnd) => {
          drawShippingLogo(
            c,
            w,
            h,
            PALETTE.white,
            (ctx2d, r, accent) => {
              ctx2d.fillRect(-r, -r, r * 0.5, r * 2);
              ctx2d.fillRect(r * 0.5, -r, r * 0.5, r * 2);
              ctx2d.fillRect(-r, -r * 0.2, r * 2, r * 0.4);
              ctx2d.fillStyle = accent;
              ctx2d.fillRect(-r * 0.32, -r, r * 0.64, r * 0.5);
              ctx2d.fillRect(-r * 0.32, r * 0.5, r * 0.64, r * 0.5);
            },
            'HOLMGARD',
            'INTERMODAL  FREIGHT',
            PALETTE.yellow,
          );
          applyPaintDistress(c, w, h, 0.35, rnd);
        },
        { bleed: PALETTE.white, text: true },
      ),

    berth4: () =>
      buildDecal(
        'berth4',
        640,
        224,
        (c, w, h, rnd) => {
          c.strokeStyle = rgba(PALETTE.yellow);
          c.lineWidth = 12;
          c.strokeRect(14, 14, w - 28, h - 28);
          c.globalCompositeOperation = 'destination-out';
          for (const bx of [w * 0.25, w * 0.75]) c.fillRect(bx - 6, 0, 12, h);
          c.globalCompositeOperation = 'source-over';
          drawStencilText(c, 'BERTH 4', w / 2, h * 0.76, h * 0.66, rgba(PALETTE.yellow), {
            align: 'center',
            weight: 900,
            maxW: w - 80,
          });
          applyPaintDistress(c, w, h, 0.55, rnd);
        },
        { bleed: PALETTE.yellow, text: true },
      ),

    caution_stripes: () =>
      buildDecal(
        'caution_stripes',
        512,
        128,
        (c, w, h, rnd) => {
          c.fillStyle = rgba(PALETTE.black);
          c.fillRect(0, 8, w, h - 16);
          c.save();
          c.beginPath();
          c.rect(0, 8, w, h - 16);
          c.clip();
          c.fillStyle = rgba(PALETTE.yellow);
          for (let sx = -h; sx < w + h; sx += 64) {
            c.beginPath();
            c.moveTo(sx, h);
            c.lineTo(sx + 32, h);
            c.lineTo(sx + 32 + h, 0);
            c.lineTo(sx + h, 0);
            c.closePath();
            c.fill();
          }
          c.restore();
          applyPaintDistress(c, w, h, 0.5, rnd);
        },
        { bleed: PALETTE.black },
      ),

    grime_streak: () =>
      buildDecal(
        'grime_streak',
        128,
        256,
        (c, w, h, rnd) => {
          for (let i = 0; i < 46; i++) {
            const x = w * (0.12 + 0.76 * (rnd() * 0.5 + rnd() * 0.5));
            const len = h * (0.25 + rnd() * 0.7);
            const sw = 1.5 + rnd() * rnd() * 12;
            const alpha = 0.05 + rnd() * 0.16;
            const grad = c.createLinearGradient(0, 0, 0, len);
            grad.addColorStop(0, `rgba(26,23,19,${alpha})`);
            grad.addColorStop(0.15, `rgba(26,23,19,${alpha * 1.3})`);
            grad.addColorStop(1, 'rgba(26,23,19,0)');
            c.fillStyle = grad;
            c.fillRect(x - sw / 2 + (rnd() - 0.5) * 2, 0, sw, len);
          }
        },
        { rough: 0.85, bleed: [26, 23, 19] },
      ),

    rust_run: () =>
      buildDecal(
        'rust_run',
        128,
        256,
        (c, w, h, rnd) => {
          for (let i = 0; i < 40; i++) {
            const x = w * (0.2 + 0.6 * (rnd() * 0.5 + rnd() * 0.5));
            const len = h * (0.2 + rnd() * 0.75);
            const sw = 1.2 + rnd() * rnd() * 9;
            const alpha = 0.08 + rnd() * 0.22;
            const rgb = rnd() < 0.5 ? '118,52,18' : '150,78,26';
            const grad = c.createLinearGradient(0, 8, 0, len);
            grad.addColorStop(0, `rgba(${rgb},${alpha * 1.4})`);
            grad.addColorStop(0.3, `rgba(${rgb},${alpha})`);
            grad.addColorStop(1, `rgba(${rgb},0)`);
            c.fillStyle = grad;
            c.fillRect(x - sw / 2, 8, sw, len);
          }
          for (let i = 0; i < 9; i++) {
            c.fillStyle = `rgba(${rnd() < 0.5 ? '70,30,14' : '104,44,16'},${0.5 + rnd() * 0.4})`;
            jaggedPoly(c, w * (0.3 + rnd() * 0.4), 6 + rnd() * 12, 3 + rnd() * 8, rnd, 0.5, 7);
            c.fill();
          }
        },
        { rough: 0.9, bleed: [118, 52, 18] },
      ),

    oil_stain: () =>
      buildDecal(
        'oil_stain',
        256,
        256,
        (c, w, h, rnd) => {
          for (let i = 0; i < 26; i++) {
            const ang = rnd() * 7;
            const dist = Math.pow(rnd(), 1.5) * w * 0.26;
            const cx = w / 2 + Math.cos(ang) * dist;
            const cy = h / 2 + Math.sin(ang) * dist * 0.8;
            const rad = w * (0.06 + rnd() * 0.16);
            const grad = c.createRadialGradient(cx, cy, rad * 0.2, cx, cy, rad);
            grad.addColorStop(0, `rgba(10,10,11,${0.35 + rnd() * 0.3})`);
            grad.addColorStop(0.75, 'rgba(12,11,10,0.22)');
            grad.addColorStop(1, 'rgba(12,11,10,0)');
            c.fillStyle = grad;
            c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          }
          for (let i = 0; i < 30; i++) {
            c.fillStyle = `rgba(10,10,11,${0.3 + rnd() * 0.4})`;
            const ang = rnd() * 7;
            const dist = w * (0.25 + rnd() * 0.2);
            c.beginPath();
            c.arc(w / 2 + Math.cos(ang) * dist, h / 2 + Math.sin(ang) * dist, 1 + rnd() * 4, 0, 7);
            c.fill();
          }
        },
        { rough: 0.12, bleed: [10, 10, 11] },
      ),

    leak_stain: () =>
      buildDecal(
        'leak_stain',
        192,
        256,
        (c, w, h, rnd) => {
          for (let i = 0; i < 18; i++) {
            const cx = w * (0.3 + rnd() * 0.4);
            const cy = h * (0.12 + rnd() * 0.2);
            const rad = w * (0.1 + rnd() * 0.2);
            const grad = c.createRadialGradient(cx, cy, rad * 0.5, cx, cy, rad);
            grad.addColorStop(0, 'rgba(150,146,130,0.0)');
            grad.addColorStop(0.8, `rgba(168,162,140,${0.18 + rnd() * 0.2})`);
            grad.addColorStop(1, 'rgba(168,162,140,0)');
            c.fillStyle = grad;
            c.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
          }
          for (let i = 0; i < 22; i++) {
            const x = w * (0.25 + 0.5 * rnd());
            const len = h * (0.3 + rnd() * 0.6);
            const sw = 2 + rnd() * 9;
            const alpha = 0.08 + rnd() * 0.16;
            const rgb = rnd() < 0.6 ? '160,154,132' : '60,66,52';
            const grad = c.createLinearGradient(0, h * 0.2, 0, h * 0.2 + len);
            grad.addColorStop(0, `rgba(${rgb},${alpha})`);
            grad.addColorStop(1, `rgba(${rgb},0)`);
            c.fillStyle = grad;
            c.fillRect(x, h * 0.2, sw, len);
          }
        },
        { rough: 0.8, bleed: [160, 154, 132] },
      ),

    bullet_metal: () =>
      buildDecal(
        'bullet_metal',
        128,
        128,
        (c, _w, _h, rnd) => {
          c.fillStyle = 'rgba(96,52,40,0.9)';
          jaggedPoly(c, 64, 64, 30, rnd, 0.4, 11);
          c.fill();
          c.fillStyle = 'rgba(150,152,156,0.95)';
          jaggedPoly(c, 64, 64, 22, rnd, 0.3, 12);
          c.fill();
          c.strokeStyle = 'rgba(205,207,210,0.9)';
          c.lineWidth = 1;
          for (let i = 0; i < 14; i++) {
            const ang = rnd() * 7;
            c.beginPath();
            c.moveTo(64 + Math.cos(ang) * 9, 64 + Math.sin(ang) * 9);
            c.lineTo(64 + Math.cos(ang) * (16 + rnd() * 10), 64 + Math.sin(ang) * (16 + rnd() * 10));
            c.stroke();
          }
          const grad = c.createRadialGradient(64, 64, 2, 64, 64, 12);
          grad.addColorStop(0, 'rgba(4,4,5,1)');
          grad.addColorStop(0.75, 'rgba(10,10,12,1)');
          grad.addColorStop(1, 'rgba(70,72,76,0.9)');
          c.fillStyle = grad;
          jaggedPoly(c, 64, 64, 12, rnd, 0.15, 12);
          c.fill();
          c.strokeStyle = 'rgba(230,232,235,0.85)';
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(64, 64, 12.5, 3.6, 5.6);
          c.stroke();
        },
        { rough: 0.4, metal: 0.8, bleed: [96, 52, 40] },
      ),

    bullet_concrete: () =>
      buildDecal(
        'bullet_concrete',
        128,
        128,
        (c, w, h, rnd) => {
          const dustGrad = c.createRadialGradient(64, 64, 20, 64, 64, 60);
          dustGrad.addColorStop(0, 'rgba(176,172,162,0.5)');
          dustGrad.addColorStop(1, 'rgba(176,172,162,0)');
          c.fillStyle = dustGrad;
          c.fillRect(0, 0, w, h);
          c.fillStyle = 'rgba(168,164,154,0.95)';
          jaggedPoly(c, 64, 64, 32, rnd, 0.35, 13);
          c.fill();
          c.fillStyle = 'rgba(120,116,108,0.95)';
          jaggedPoly(c, 65, 66, 20, rnd, 0.35, 11);
          c.fill();
          c.strokeStyle = 'rgba(40,38,36,0.8)';
          c.lineWidth = 1;
          for (let i = 0; i < 6; i++) {
            let ang = rnd() * 7;
            let px = 64 + Math.cos(ang) * 14;
            let py = 64 + Math.sin(ang) * 14;
            c.beginPath();
            c.moveTo(px, py);
            for (let s = 0; s < 5; s++) {
              ang += (rnd() - 0.5) * 0.9;
              px += Math.cos(ang) * 8;
              py += Math.sin(ang) * 8;
              c.lineTo(px, py);
            }
            c.stroke();
          }
          const holeGrad = c.createRadialGradient(64, 64, 1, 64, 64, 11);
          holeGrad.addColorStop(0, 'rgba(18,17,16,1)');
          holeGrad.addColorStop(1, 'rgba(60,58,54,0.95)');
          c.fillStyle = holeGrad;
          jaggedPoly(c, 64, 64, 10, rnd, 0.3, 9);
          c.fill();
          for (let i = 0; i < 40; i++) {
            c.fillStyle = `rgba(${rnd() < 0.5 ? '90,86,80' : '190,186,176'},0.8)`;
            const ang = rnd() * 7;
            const rad = 10 + rnd() * 24;
            c.fillRect(64 + Math.cos(ang) * rad, 64 + Math.sin(ang) * rad, 1 + rnd() * 2, 1 + rnd() * 2);
          }
        },
        { rough: 0.95, bleed: [168, 164, 154] },
      ),

    scorch: () =>
      buildDecal(
        'scorch',
        256,
        256,
        (c, w, h, rnd) => {
          for (let i = 0; i < 40; i++) {
            const ang = rnd() * 7;
            const dist = Math.pow(rnd(), 1.2) * w * 0.3;
            const cx = w / 2 + Math.cos(ang) * dist;
            const cy = h / 2 + Math.sin(ang) * dist;
            const rad = w * (0.07 + rnd() * 0.15) * (1.2 - dist / (w * 0.4));
            const grad = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(4, rad));
            grad.addColorStop(0, `rgba(8,7,6,${0.3 + rnd() * 0.3})`);
            grad.addColorStop(1, 'rgba(8,7,6,0)');
            c.fillStyle = grad;
            c.fillRect(0, 0, w, h);
          }
          c.strokeStyle = 'rgba(8,7,6,0.25)';
          for (let i = 0; i < 50; i++) {
            const ang = rnd() * 7;
            const r0 = w * 0.1;
            const r1 = w * (0.25 + rnd() * 0.22);
            c.lineWidth = 1 + rnd() * 3;
            c.beginPath();
            c.moveTo(w / 2 + Math.cos(ang) * r0, h / 2 + Math.sin(ang) * r0);
            c.lineTo(w / 2 + Math.cos(ang) * r1, h / 2 + Math.sin(ang) * r1);
            c.stroke();
          }
        },
        { rough: 0.95, bleed: [8, 7, 6] },
      ),

    crack: () =>
      buildDecal(
        'crack',
        256,
        256,
        (c, w, h, rnd) => {
          c.lineCap = 'round';
          c.lineJoin = 'round';
          const branch = (x0: number, y0: number, ang: number, len: number, width: number, depth: number): void => {
            c.strokeStyle = `rgba(20,19,18,${0.6 + 0.35 * Math.min(1, width / 2.5)})`;
            c.lineWidth = width;
            c.beginPath();
            c.moveTo(x0, y0);
            let px = x0;
            let py = y0;
            let a = ang;
            const steps = Math.floor(len / 9);
            for (let i = 0; i < steps; i++) {
              a += (rnd() - 0.5) * 0.8;
              px += Math.cos(a) * 9;
              py += Math.sin(a) * 9;
              c.lineTo(px, py);
              if (depth > 0 && rnd() < 0.22) {
                c.stroke();
                branch(px, py, a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.7), len * (0.3 + rnd() * 0.3), width * 0.6, depth - 1);
                c.strokeStyle = `rgba(20,19,18,${0.6 + 0.35 * Math.min(1, width / 2.5)})`;
                c.lineWidth = width;
                c.beginPath();
                c.moveTo(px, py);
              }
            }
            c.stroke();
          };
          branch(w * 0.5, h * 0.5, rnd() * 7, w * 0.42, 2.6, 3);
          branch(w * 0.5, h * 0.5, rnd() * 7 + 2, w * 0.4, 2.2, 3);
          branch(w * 0.5, h * 0.5, rnd() * 7 + 4, w * 0.36, 1.8, 2);
        },
        { rough: 0.95, bleed: [20, 19, 18] },
      ),

    graffiti_tag: () =>
      buildDecal(
        'graffiti_tag',
        384,
        256,
        (c, w, h, rnd) => {
          c.lineCap = 'round';
          c.lineJoin = 'round';
          const strokeCurve = (pts: number[][], width: number, style: string): void => {
            c.strokeStyle = style;
            c.lineWidth = width;
            c.beginPath();
            c.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i < pts.length - 1; i += 2) {
              c.quadraticCurveTo(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
            }
            c.stroke();
          };
          const paint = 'rgba(206,214,208,0.92)';
          const glyphs = [
            [
              [40, 60],
              [36, 130],
              [48, 200],
              [70, 150],
              [44, 128],
              [80, 110],
              [104, 70],
            ],
            [
              [104, 70],
              [76, 140],
              [108, 190],
              [150, 200],
              [150, 110],
              [140, 60],
              [112, 84],
            ],
            [
              [168, 196],
              [172, 120],
              [186, 62],
              [200, 110],
              [226, 92],
              [214, 150],
              [236, 196],
            ],
            [
              [250, 76],
              [300, 60],
              [318, 66],
              [282, 110],
              [262, 178],
              [300, 200],
              [334, 176],
            ],
          ];
          for (const g of glyphs) {
            strokeCurve(g, 12, 'rgba(206,214,208,0.25)');
            strokeCurve(g, 7, paint);
          }
          strokeCurve(
            [
              [30, 222],
              [180, 236],
              [352, 206],
            ],
            5,
            paint,
          );
          strokeCurve(
            [
              [330, 40],
              [344, 30],
              [356, 44],
            ],
            5,
            paint,
          );
          for (let i = 0; i < 7; i++) {
            const dx = 50 + rnd() * 290;
            const dy = 150 + rnd() * 50;
            const len = 12 + rnd() * 46;
            const grad = c.createLinearGradient(0, dy, 0, dy + len);
            grad.addColorStop(0, paint);
            grad.addColorStop(1, 'rgba(206,214,208,0)');
            c.fillStyle = grad;
            c.fillRect(dx, dy, 2 + rnd() * 2, len);
          }
          for (let i = 0; i < 260; i++) {
            c.fillStyle = `rgba(206,214,208,${rnd() * 0.5})`;
            c.fillRect(30 + rnd() * 330, 40 + rnd() * 190, 1.2, 1.2);
          }
          applyPaintDistress(c, w, h, 0.25, rnd);
        },
        { rough: 0.6, bleed: [206, 214, 208] },
      ),

    csc_plate: () =>
      buildDecal(
        'csc_plate',
        288,
        200,
        (c, w, h, rnd) => {
          const grad = c.createLinearGradient(0, 0, w, h);
          grad.addColorStop(0, 'rgb(150,152,150)');
          grad.addColorStop(0.5, 'rgb(176,178,176)');
          grad.addColorStop(1, 'rgb(138,140,138)');
          c.fillStyle = grad;
          c.beginPath();
          if (c.roundRect) c.roundRect(3, 3, w - 6, h - 6, 8);
          else c.rect(3, 3, w - 6, h - 6);
          c.fill();
          c.strokeStyle = 'rgba(40,42,44,0.8)';
          c.lineWidth = 2;
          c.strokeRect(11, 11, w - 22, h - 22);
          for (const [rx, ry] of [
            [20, 20],
            [w - 20, 20],
            [20, h - 20],
            [w - 20, h - 20],
          ]) {
            c.fillStyle = 'rgb(96,98,98)';
            c.beginPath();
            c.arc(rx, ry, 5, 0, 7);
            c.fill();
            c.fillStyle = 'rgba(230,232,232,0.7)';
            c.beginPath();
            c.arc(rx - 1.2, ry - 1.2, 2, 0, 7);
            c.fill();
          }
          const ink = 'rgba(28,30,32,0.92)';
          drawStencilText(c, 'SAFETY APPROVAL PLATE', w / 2, 46, 19, ink, {
            font: 'sans',
            weight: 600,
            align: 'center',
            spacing: 1.5,
            maxW: w - 60,
          });
          [
            'APPROVAL REF   SL/PA-4207/19',
            'DATE MANUFACTURED   03/2019',
            'IDENT NO   SLTU 402719 6',
            'MAX GROSS   30 480 KG',
            'STACKING LOAD   192 000 KG',
            'RACKING TEST   150 KN',
            'NEXT EXAM   09/2027',
          ].forEach((rowText, idx) => {
            drawStencilText(c, rowText, 30, 70 + idx * 16.5, 11, ink, {
              font: 'mono',
              weight: 500,
              spacing: 0,
              maxW: w - 60,
            });
            c.fillStyle = 'rgba(28,30,32,0.35)';
            c.fillRect(30, 73 + idx * 16.5, w - 60, 1);
          });
          c.fillStyle = 'rgba(60,40,24,0.25)';
          for (let i = 0; i < 30; i++) {
            jaggedPoly(c, rnd() * w, rnd() * h, 2 + rnd() * 9, rnd, 0.5, 7);
            c.fill();
          }
        },
        { rough: 0.45, metal: 0.75, text: true },
      ),

    numbers_0_9: () =>
      buildDecal(
        'numbers_0_9',
        640,
        128,
        (c, w, h, rnd) => {
          for (let d = 0; d < 10; d++) {
            drawStencilText(c, String(d), d * 64 + 32, h * 0.86, h * 0.92, rgba(PALETTE.white), {
              align: 'center',
              weight: 900,
              maxW: 54,
            });
          }
          applyPaintDistress(c, w, h, 0.3, rnd);
        },
        { bleed: PALETTE.white, text: true },
      ),
  };

  const decalNames = Object.keys(builders);
  const warned = new Set<string>();

  function decal(name: string): DecalEntry {
    const cached = cache.get('d:' + name);
    if (cached) return cached;
    const fn = builders[name];
    let entry: DecalEntry;
    if (!fn) {
      if (!warned.has(name)) {
        warned.add(name);
        console.warn(`[mats] unknown decal "${name}"`);
      }
      entry = decal('grime_streak');
    } else {
      const built = fn();
      entry = { material: built.material, aspect: built.aspect };
      entry.material.name = 'decal_' + name;
    }
    cache.set('d:' + name, entry);
    return entry;
  }

  function number(digit: number): DecalEntry {
    const key = 'n:' + digit;
    const cached = cache.get(key);
    if (cached) return cached;
    const baseMat = decal('numbers_0_9').material;
    const tex = baseMat.map!.clone();
    tex.repeat.set(0.1, 1);
    tex.offset.set((Math.abs(digit | 0) % 10) / 10, 0);
    tex.needsUpdate = true;
    const mat = baseMat.clone();
    mat.map = tex;
    fontReloadCallbacks.push(() => {
      tex.needsUpdate = true;
    });
    const entry: DecalEntry = { material: mat, aspect: 0.5 };
    cache.set(key, entry);
    return entry;
  }

  function label(rawText: string, opts: LabelRequest = {}): DecalEntry {
    const text = String(rawText === undefined ? '' : rawText).toUpperCase() || ' ';
    const colorKey = opts.color && PALETTE[opts.color] ? opts.color : 'white';
    const fontKey = opts.font === 'sans' ? 'sans' : 'stencil';
    const distress = opts.distress !== undefined ? +opts.distress : 0.35;
    const cacheKey = `l:${text}|${colorKey}|${fontKey}|${distress}`;
    const existing = cache.get(cacheKey);
    if (existing) return existing;

    const lineH = 128;
    const fontPx = 100;
    const measCtx = makeCanvas(4, 4).getContext('2d')!;
    const fontFamily = fontKey === 'sans' ? FONT_SANS : FONT_STENCIL;
    const fontWeight = fontKey === 'sans' ? 600 : 700;
    const spacing = fontPx * 0.06;
    const textW = measureTracked(measCtx, text, fontPx, fontFamily, fontWeight, spacing);
    const scale = Math.min(1, 2000 / (textW + 32));
    const width = Math.max(48, Math.ceil((textW + 32) * scale));
    const height = Math.ceil(lineH * scale);

    const built = buildDecal(
      cacheKey,
      width,
      height,
      (c, cw, ch, rnd) => {
        c.save();
        c.scale(scale, scale);
        drawStencilText(c, text, 16, lineH * 0.84, fontPx, rgba(PALETTE[colorKey]), {
          font: fontKey,
          weight: fontWeight,
          spacing,
          fitW: textW,
        });
        c.restore();
        applyPaintDistress(c, cw, ch, distress, rnd);
      },
      { bleed: PALETTE[colorKey], text: true, rough: 0.65 },
    );
    const entry: DecalEntry = { material: built.material, aspect: built.aspect };
    entry.material.name = 'label';
    cache.set(cacheKey, entry);
    return entry;
  }

  try {
    if (typeof document !== 'undefined' && document.fonts?.load) {
      let timer: ReturnType<typeof setTimeout> | 0 = 0;
      const flush = (): void => {
        timer = 0;
        for (const cb of fontReloadCallbacks) {
          try {
            cb();
          } catch {
            // ignore disposed textures
          }
        }
      };
      for (const spec of [
        '700 20px "Big Shoulders Display"',
        '900 20px "Big Shoulders Display"',
        '600 20px "Barlow Condensed"',
        '500 20px "IBM Plex Mono"',
      ]) {
        document.fonts.load(spec).then(
          (faces) => {
            if (faces?.length && !timer) timer = setTimeout(flush, 120);
          },
          () => {},
        );
      }
    }
  } catch {
    // headless / non-DOM environments
  }

  return {
    decal,
    label,
    number,
    names: decalNames,
    bytes: () => totalBytes,
  };
}
