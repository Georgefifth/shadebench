import { describe, expect, it } from 'vitest';
import { buildSiteGeometry, shadeForOption, unionArea, SunBelowHorizonError } from './geometry';
import type { SiteInputs, SunVector } from './types';

function sunAtElevationCompass(elevationDeg: number, compassDeg: number): SunVector {
  const alt = (elevationDeg * Math.PI) / 180;
  const az = (compassDeg * Math.PI) / 180;
  return {
    east: Math.cos(alt) * Math.sin(az),
    north: Math.cos(alt) * Math.cos(az),
    up: Math.sin(alt),
    altitudeDeg: elevationDeg,
    azimuthDeg: compassDeg,
  };
}

const fixtureInputs: SiteInputs = {
  lat: 34.068285,
  lon: -118.250364,
  length: 2,
  depth: 2,
  height: 2,
  gap: 0.5,
  bearing: 90,
  date: '2026-06-21',
  start: '16:00',
  duration: 20,
};

describe('worked geometry fixture', () => {
  const geom = buildSiteGeometry(fixtureInputs);

  it('returns roof 0 and west panel 3 m² for a 45° sun due west', () => {
    const sun = sunAtElevationCompass(45, 270);
    const roof = shadeForOption(geom, fixtureInputs, 'roof', sun);
    const panel = shadeForOption(geom, fixtureInputs, 'A', sun);
    const east = shadeForOption(geom, fixtureInputs, 'B', sun);
    expect(roof.area).toBeCloseTo(0, 6);
    expect(panel.area).toBeCloseTo(3, 6);
    expect(east.area).toBeCloseTo(0, 6);
  });

  it('returns roof 0 and west panel 0 for a 45° sun due east', () => {
    const sun = sunAtElevationCompass(45, 90);
    expect(shadeForOption(geom, fixtureInputs, 'roof', sun).area).toBeCloseTo(0, 6);
    expect(shadeForOption(geom, fixtureInputs, 'A', sun).area).toBeCloseTo(0, 6);
  });

  it('returns full overlap 4 m² for an overhead sun', () => {
    const sun = sunAtElevationCompass(90, 180);
    expect(shadeForOption(geom, fixtureInputs, 'roof', sun).area).toBeCloseTo(4, 6);
    expect(shadeForOption(geom, fixtureInputs, 'A', sun).area).toBeCloseTo(4, 6);
    expect(shadeForOption(geom, fixtureInputs, 'B', sun).area).toBeCloseTo(4, 6);
  });

  it('keeps the union of duplicated shadows at one area', () => {
    const ring: [number, number][] = [
      [0, 0],
      [1.5, 0],
      [1.5, 2],
      [0, 2],
    ];
    expect(unionArea([ring, ring])).toBeCloseTo(3, 6);
  });

  it('rejects a sun at or below the horizon', () => {
    const horizon = sunAtElevationCompass(0, 270);
    const below = sunAtElevationCompass(-5, 270);
    expect(() => shadeForOption(geom, fixtureInputs, 'roof', horizon)).toThrow(SunBelowHorizonError);
    expect(() => shadeForOption(geom, fixtureInputs, 'A', below)).toThrow(SunBelowHorizonError);
  });
});
