import * as pcNamespace from 'polygon-clipping';
import type { MultiPoly, Poly, Polygon, Ring } from './types';

interface Clipper {
  union: (...geoms: Array<Polygon | MultiPoly>) => MultiPoly;
  intersection: (...geoms: Array<Polygon | MultiPoly>) => MultiPoly;
}

const namespace = pcNamespace as unknown as { default?: Clipper } & Partial<Clipper>;
const clipper = (namespace.default ?? namespace) as Clipper;

const SNAP = 1e9;

function snapCoord(value: number): number {
  const snapped = Math.round(value * SNAP) / SNAP;
  return Object.is(snapped, -0) ? 0 : snapped;
}

function snapRing(ring: Ring): Ring {
  return ring.map(([x, y]) => [snapCoord(x), snapCoord(y)]);
}

function snapMulti(mp: MultiPoly): MultiPoly {
  return mp.map((poly) => poly.map(snapRing));
}

export function toMulti(poly: Poly): MultiPoly {
  return [poly.map(snapRing)];
}

export function unionGeoms(...geoms: MultiPoly[]): MultiPoly {
  const nonEmpty = geoms.filter((g) => g.length > 0).map(snapMulti);
  if (nonEmpty.length === 0) return [];
  if (nonEmpty.length === 1) return nonEmpty[0];
  return snapMulti(clipper.union(...(nonEmpty as unknown as Poly[])));
}

export function intersectionGeoms(a: MultiPoly, b: MultiPoly): MultiPoly {
  if (a.length === 0 || b.length === 0) return [];
  return snapMulti(
    clipper.intersection(...(snapMulti(a) as unknown as Poly[]), ...(snapMulti(b) as unknown as Poly[])),
  );
}

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    sum += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(sum) / 2;
}

export function polygonArea(poly: Polygon): number {
  if (poly.length === 0) return 0;
  let area = ringArea(poly[0]);
  for (let i = 1; i < poly.length; i += 1) {
    area -= ringArea(poly[i]);
  }
  return Math.max(0, area);
}

export function multiPolygonArea(mp: MultiPoly): number {
  let area = 0;
  for (const poly of mp) area += polygonArea(poly);
  return area;
}

export function cleanArea(area: number): number {
  return area < 1e-9 ? 0 : area;
}
