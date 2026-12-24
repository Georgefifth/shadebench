import {
  cleanArea,
  intersectionGeoms,
  multiPolygonArea,
  toMulti,
  unionGeoms,
} from './clipping';
import type { MultiPoly, OptionKey, Ring, SiteInputs, SunVector, Vec2 } from './types';

export class SunBelowHorizonError extends Error {
  constructor() {
    super('Sun is at or below the horizon');
    this.name = 'SunBelowHorizonError';
  }
}

export interface SiteGeometry {
  /** Waiting rectangle and roof footprint, counter-clockwise in east/north meters. */
  waitingRing: Ring;
  panelARing: Ring;
  panelBRing: Ring;
  /** Unit along A to B. */
  u: Vec2;
  /** Unit across the roof depth. */
  v: Vec2;
  aEnd: [Vec2, Vec2];
  bEnd: [Vec2, Vec2];
  center: Vec2;
}

export interface ShadeGeometry {
  unionShadow: MultiPoly;
  overlap: MultiPoly;
  area: number;
}

export function rectPoint(geom: Pick<SiteGeometry, 'u' | 'v'>, s: number, d: number): Vec2 {
  return [s * geom.u[0] + d * geom.v[0], s * geom.u[1] + d * geom.v[1]];
}

function axisComponent(value: number): number {
  return Math.abs(value) < 1e-12 ? 0 : Math.round(value * 1e12) / 1e12;
}

export function buildSiteGeometry(inputs: SiteInputs): SiteGeometry {
  const theta = (inputs.bearing * Math.PI) / 180;
  const u: Vec2 = [axisComponent(Math.sin(theta)), axisComponent(Math.cos(theta))];
  const v: Vec2 = [axisComponent(Math.cos(theta)), axisComponent(-Math.sin(theta))];
  const halfLength = inputs.length / 2;
  const halfDepth = inputs.depth / 2;
  const base = { u, v, center: [0, 0] as Vec2 };
  const pt = (s: number, d: number) => rectPoint(base, s, d);
  const aStart = pt(-halfLength, -halfDepth);
  const aFinish = pt(-halfLength, halfDepth);
  const bStart = pt(halfLength, -halfDepth);
  const bFinish = pt(halfLength, halfDepth);
  const waitingRing: Ring = [aStart, aFinish, bFinish, bStart];
  const panelARing: Ring = [aStart, aFinish];
  const panelBRing: Ring = [bStart, bFinish];
  return {
    waitingRing,
    panelARing,
    panelBRing,
    u,
    v,
    aEnd: [aStart, aFinish],
    bEnd: [bStart, bFinish],
    center: [0, 0],
  };
}

function shadowShift(height: number, sun: SunVector): Vec2 {
  if (!(sun.up > 0) || !(sun.altitudeDeg > 0)) throw new SunBelowHorizonError();
  return [(-height * sun.east) / sun.up, (-height * sun.north) / sun.up];
}

export function shiftPoint(point: Vec2, height: number, sun: SunVector): Vec2 {
  const shift = shadowShift(height, sun);
  return [point[0] + shift[0], point[1] + shift[1]];
}

export function projectRoof(ring: Ring, height: number, sun: SunVector): Ring {
  const shift = shadowShift(height, sun);
  return ring.map(([x, y]) => [x + shift[0], y + shift[1]]);
}

export function projectPanel(
  edge: [Vec2, Vec2],
  gap: number,
  height: number,
  sun: SunVector,
): Ring {
  const lowA = shiftPoint(edge[0], gap, sun);
  const lowB = shiftPoint(edge[1], gap, sun);
  const highB = shiftPoint(edge[1], height, sun);
  const highA = shiftPoint(edge[0], height, sun);
  return [lowA, lowB, highB, highA];
}

function projectPanelIfVisible(
  edge: [Vec2, Vec2],
  gap: number,
  height: number,
  sun: SunVector,
): Ring | null {
  const ring = projectPanel(edge, gap, height, sun);
  const horizontalShift = Math.hypot(sun.east, sun.north) / sun.up;
  if (horizontalShift * (height - gap) < 1e-10) return null;
  return ring;
}

export function shadeForOption(
  geom: SiteGeometry,
  inputs: SiteInputs,
  option: OptionKey,
  sun: SunVector,
): ShadeGeometry {
  if (!(sun.up > 0) || !(sun.altitudeDeg > 0)) throw new SunBelowHorizonError();
  const roofShadow = projectRoof(geom.waitingRing, inputs.height, sun);
  const roofMulti: MultiPoly = [[roofShadow]];
  let unionShadow: MultiPoly = roofMulti;
  if (option === 'A' || option === 'B') {
    const edge = option === 'A' ? geom.aEnd : geom.bEnd;
    const panelRing = projectPanelIfVisible(edge, inputs.gap, inputs.height, sun);
    if (panelRing) {
      unionShadow = unionGeoms(roofMulti, [[panelRing]]);
    }
  }
  const waitingMulti = toMulti([geom.waitingRing]);
  const overlap = intersectionGeoms(unionShadow, waitingMulti);
  const area = cleanArea(multiPolygonArea(overlap));
  return { unionShadow, overlap, area };
}

export function unionArea(polygons: Ring[]): number {
  const multi: MultiPoly[] = polygons.map((ring) => [[ring]]);
  return cleanArea(multiPolygonArea(unionGeoms(...multi)));
}

export function clippingAreaForRings(subject: Ring[], clip: Ring): number {
  const a: MultiPoly = subject.map((ring) => [ring]);
  const b: MultiPoly = [[clip]];
  return cleanArea(multiPolygonArea(intersectionGeoms(a, b)));
}
