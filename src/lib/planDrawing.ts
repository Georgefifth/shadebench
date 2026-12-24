import { buildSiteGeometry, rectPoint } from './geometry';
import type { ShadeGeometry, SiteGeometry } from './geometry';
import type { Ring, SiteInputs, Vec2 } from './types';

export const CURB_Y = -2.42;
export const CURB_DEPTH = 0.18;
export const GUTTER_WIDTH = 0.24;
export const LENGTH_DIM_OFFSET = 0.85;
export const DEPTH_DIM_OFFSET = 1.25;

export interface PlanAnnotations {
  lengthDimStart: Vec2;
  lengthDimEnd: Vec2;
  lengthWitnessA: [Vec2, Vec2];
  lengthWitnessB: [Vec2, Vec2];
  depthDimStart: Vec2;
  depthDimEnd: Vec2;
  depthWitnessA: [Vec2, Vec2];
  depthWitnessB: [Vec2, Vec2];
  aTag: Vec2;
  bTag: Vec2;
  lengthValue: Vec2;
  depthValue: Vec2;
}

export function computeAnnotations(inputs: SiteInputs, geom: SiteGeometry): PlanAnnotations {
  const halfLength = inputs.length / 2;
  const halfDepth = inputs.depth / 2;
  const lengthOff = halfDepth + LENGTH_DIM_OFFSET;
  const depthOff = halfLength + DEPTH_DIM_OFFSET;

  const lengthDimStart = rectPoint(geom, -halfLength, -lengthOff);
  const lengthDimEnd = rectPoint(geom, halfLength, -lengthOff);
  const lengthWitnessA: [Vec2, Vec2] = [
    rectPoint(geom, -halfLength, -halfDepth),
    rectPoint(geom, -halfLength, -(lengthOff + 0.14)),
  ];
  const lengthWitnessB: [Vec2, Vec2] = [
    rectPoint(geom, halfLength, -halfDepth),
    rectPoint(geom, halfLength, -(lengthOff + 0.14)),
  ];
  const depthDimStart = rectPoint(geom, -depthOff, -halfDepth);
  const depthDimEnd = rectPoint(geom, -depthOff, halfDepth);
  const depthWitnessA: [Vec2, Vec2] = [
    rectPoint(geom, -halfLength, -halfDepth),
    rectPoint(geom, -(depthOff + 0.14), -halfDepth),
  ];
  const depthWitnessB: [Vec2, Vec2] = [
    rectPoint(geom, -halfLength, halfDepth),
    rectPoint(geom, -(depthOff + 0.14), halfDepth),
  ];
  return {
    lengthDimStart,
    lengthDimEnd,
    lengthWitnessA,
    lengthWitnessB,
    depthDimStart,
    depthDimEnd,
    depthWitnessA,
    depthWitnessB,
    aTag: rectPoint(geom, -halfLength, 0),
    bTag: rectPoint(geom, halfLength, 0),
    lengthValue: rectPoint(geom, 0, -lengthOff),
    depthValue: rectPoint(geom, -depthOff, 0),
  };
}

export interface PlanTransform {
  scale: number;
  cx: number;
  cy: number;
  wcx: number;
  wcy: number;
  worldToScreen: (p: Vec2) => Vec2;
  screenToWorld: (x: number, y: number) => Vec2;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function multiPoints(mp: ShadeGeometry['unionShadow']): Vec2[] {
  const out: Vec2[] = [];
  for (const poly of mp) for (const ring of poly) for (const point of ring) out.push(point);
  return out;
}

export function computePlanTransform(
  width: number,
  height: number,
  inputs: SiteInputs,
  geom: SiteGeometry,
  shade: ShadeGeometry | null,
): PlanTransform {
  const annotations = computeAnnotations(inputs, geom);
  const points: Vec2[] = [...geom.waitingRing, annotations.lengthDimStart, annotations.lengthDimEnd, annotations.depthDimStart, annotations.depthDimEnd];
  const tagPad = 0.36;
  points.push(
    [annotations.aTag[0] - tagPad, annotations.aTag[1] - tagPad],
    [annotations.aTag[0] + tagPad, annotations.aTag[1] + tagPad],
    [annotations.bTag[0] - tagPad, annotations.bTag[1] - tagPad],
    [annotations.bTag[0] + tagPad, annotations.bTag[1] + tagPad],
  );
  if (shade) {
    for (const [x, y] of multiPoints(shade.unionShadow)) {
      points.push([clamp(x, -4.85, 4.85), clamp(y, -3.05, 3.05)]);
    }
  }
  let minX = -4.2;
  let maxX = 4.2;
  let maxY = 2.4;
  const minY = -2.65;
  for (const [x, y] of points) {
    minX = Math.min(minX, x - 0.58);
    maxX = Math.max(maxX, x + 0.58);
    maxY = Math.max(maxY, y + 0.58);
  }
  const bw = maxX - minX;
  const bh = maxY - minY;
  const sidePad = width < 520 ? 14 : 22;
  const topPad = width < 520 ? 34 : 36;
  const bottomPad = width < 520 ? 14 : 18;
  const availW = Math.max(40, width - sidePad * 2);
  const availH = Math.max(40, height - topPad - bottomPad);
  const scale = Math.min(availW / bw, availH / bh);
  const wcx = (minX + maxX) / 2;
  const wcy = (minY + maxY) / 2;
  const cx = width / 2;
  const cy = topPad + availH / 2;
  return {
    scale,
    cx,
    cy,
    wcx,
    wcy,
    worldToScreen: ([x, y]) => [cx + (x - wcx) * scale, cy - (y - wcy) * scale],
    screenToWorld: (x, y) => [wcx + (x - cx) / scale, wcy - (y - cy) / scale],
  };
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function traceRing(ctx: CanvasRenderingContext2D, ring: Ring, tr: PlanTransform): void {
  ring.forEach((point, index) => {
    const [sx, sy] = tr.worldToScreen(point);
    if (index === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  });
  ctx.closePath();
}

function traceMulti(ctx: CanvasRenderingContext2D, mp: ShadeGeometry['unionShadow'], tr: PlanTransform): void {
  for (const poly of mp) {
    for (const ring of poly) {
      traceRing(ctx, ring, tr);
    }
  }
}

export interface CanvasSceneParams {
  inputs: SiteInputs;
  geom: SiteGeometry;
  shade: ShadeGeometry | null;
  option: 'roof' | 'A' | 'B';
}

export function drawPlanCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
  dpr: number,
  params: CanvasSceneParams,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx || width <= 0 || height <= 0) return;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#eaf1f8';
  ctx.fillRect(0, 0, width, height);

  const { inputs, geom, shade, option } = params;
  const tr = computePlanTransform(width, height, inputs, geom, shade);
  const [worldLeft, worldTop] = tr.screenToWorld(0, 0);
  const [worldRight, worldBottom] = tr.screenToWorld(width, height);
  const yStreet = tr.worldToScreen([0, CURB_Y])[1];
  const yCurbTop = tr.worldToScreen([0, CURB_Y + CURB_DEPTH])[1];
  const yGutter = tr.worldToScreen([0, CURB_Y - GUTTER_WIDTH])[1];
  const roadWidth = worldRight - worldLeft;

  // Street asphalt
  ctx.fillStyle = '#dbe5f0';
  ctx.fillRect(0, yStreet, width, Math.max(0, height - yStreet));

  // Gutter strip
  ctx.fillStyle = '#cdd9e6';
  ctx.fillRect(0, yStreet, width, Math.max(0, yGutter - yStreet));
  ctx.strokeStyle = 'rgba(70, 93, 118, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, yGutter + 0.5);
  ctx.lineTo(width, yGutter + 0.5);
  ctx.stroke();

  // Sidewalk slab
  ctx.fillStyle = '#f4f8fc';
  ctx.fillRect(0, 0, width, Math.max(0, yCurbTop));

  // Concrete and asphalt aggregate texture, deterministic in world space
  const rand = seeded(8024);
  ctx.save();
  for (let i = 0; i < 110; i += 1) {
    const wx = worldLeft + rand() * roadWidth;
    const wy = CURB_Y + CURB_DEPTH + rand() * Math.max(0.4, worldTop - (CURB_Y + CURB_DEPTH));
    const [sx, sy] = tr.worldToScreen([wx, wy]);
    const radius = 0.5 + rand() * 0.9;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(23, 45, 73, 0.045)' : 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 70; i += 1) {
    const wx = worldLeft + rand() * roadWidth;
    const wy = worldBottom + rand() * Math.max(0.2, CURB_Y - GUTTER_WIDTH - worldBottom);
    const [sx, sy] = tr.worldToScreen([wx, wy]);
    ctx.fillStyle = rand() > 0.5 ? 'rgba(23, 45, 73, 0.05)' : 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(sx, sy, 0.5 + rand() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sidewalk scoring joints perpendicular to the curb
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, width, yCurbTop);
  ctx.clip();
  const firstJoint = Math.floor(worldLeft / 1.5) * 1.5;
  for (let x = firstJoint; x <= worldRight + 1.5; x += 1.5) {
    const [sx] = tr.worldToScreen([x, 0]);
    ctx.strokeStyle = 'rgba(70, 93, 118, 0.20)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 0.5, 0);
    ctx.lineTo(sx + 0.5, yCurbTop);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.moveTo(sx + 1.5, 0);
    ctx.lineTo(sx + 1.5, yCurbTop);
    ctx.stroke();
  }
  // Sidewalk joints parallel to the curb
  for (const jointY of [CURB_Y + CURB_DEPTH + 1.45, CURB_Y + CURB_DEPTH + 2.9]) {
    const sy = tr.worldToScreen([0, jointY])[1];
    if (sy < 0 || sy > yCurbTop) continue;
    ctx.strokeStyle = 'rgba(70, 93, 118, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, sy + 0.5);
    ctx.lineTo(width, sy + 0.5);
    ctx.stroke();
  }
  // Expansion joints
  for (const x of [-2.25, 2.25]) {
    const [sx] = tr.worldToScreen([x, 0]);
    ctx.strokeStyle = 'rgba(70, 93, 118, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, yCurbTop);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx + 1.8, 0);
    ctx.lineTo(sx + 1.8, yCurbTop);
    ctx.stroke();
  }
  ctx.restore();

  // Curb face and joints
  ctx.fillStyle = '#e7eff6';
  ctx.fillRect(0, yCurbTop, width, Math.max(0, yStreet - yCurbTop));
  ctx.strokeStyle = 'rgba(23, 45, 73, 0.68)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, yStreet);
  ctx.lineTo(width, yStreet);
  ctx.moveTo(0, yCurbTop);
  ctx.lineTo(width, yCurbTop);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 93, 118, 0.42)';
  ctx.lineWidth = 1.1;
  for (let x = firstJoint; x <= worldRight + 1.5; x += 1.5) {
    const [sx] = tr.worldToScreen([x, 0]);
    ctx.beginPath();
    ctx.moveTo(sx, yStreet);
    ctx.lineTo(sx, yCurbTop);
    ctx.stroke();
  }

  // Waiting area base
  ctx.save();
  ctx.beginPath();
  traceRing(ctx, geom.waitingRing, tr);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.restore();

  if (shade) {
    // Union shadow beyond the waiting area
    ctx.save();
    ctx.beginPath();
    traceMulti(ctx, shade.unionShadow, tr);
    ctx.fillStyle = 'rgba(135, 177, 215, 0.42)';
    ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(70, 93, 118, 0.58)';
    ctx.lineWidth = 1.25;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Clipped diagonal hatching exactly to the useful overlap
    if (shade.overlap.length > 0) {
      let minSX = Infinity;
      let maxSX = -Infinity;
      let minSY = Infinity;
      let maxSY = -Infinity;
      for (const poly of shade.overlap) {
        for (const ring of poly) {
          for (const point of ring) {
            const [sx, sy] = tr.worldToScreen(point);
            minSX = Math.min(minSX, sx);
            maxSX = Math.max(maxSX, sx);
            minSY = Math.min(minSY, sy);
            maxSY = Math.max(maxSY, sy);
          }
        }
      }
      ctx.save();
      ctx.beginPath();
      traceMulti(ctx, shade.overlap, tr);
      ctx.clip('evenodd');
      ctx.strokeStyle = 'rgba(23, 45, 73, 0.72)';
      ctx.lineWidth = 1.15;
      const cStart = minSX + minSY;
      const cEnd = maxSX + maxSY;
      const step = 7.2 * Math.SQRT2;
      ctx.beginPath();
      for (let c = cStart; c <= cEnd + step; c += step) {
        ctx.moveTo(c - minSY, minSY);
        ctx.lineTo(c - maxSY, maxSY);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  // Roof outline
  ctx.save();
  ctx.beginPath();
  traceRing(ctx, geom.waitingRing, tr);
  ctx.strokeStyle = '#172d49';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  // Selected panel edge
  if (option === 'A' || option === 'B') {
    const edge = option === 'A' ? geom.aEnd : geom.bEnd;
    const [p1x, p1y] = tr.worldToScreen(edge[0]);
    const [p2x, p2y] = tr.worldToScreen(edge[1]);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.stroke();
    ctx.strokeStyle = '#af3818';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.stroke();
    ctx.restore();
  }
}

export function sceneGeometry(inputs: SiteInputs): SiteGeometry {
  return buildSiteGeometry(inputs);
}
