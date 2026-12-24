import { buildSiteGeometry, shadeForOption, SunBelowHorizonError } from './geometry';
import { midpointSample, sunAt } from './sun';
import type {
  ComparisonResult,
  ComputeOutcome,
  MeanComparison,
  OptionKey,
  OptionStats,
  SampleResult,
  SiteInputs,
} from './types';

export const TIE_TOLERANCE = 0.01;
export const NO_EXTRA_SHADE_MESSAGE = 'No extra shade within 0.01 m²';
export const PANEL_TIE_MESSAGE =
  'Close mean — Panel at A and Panel at B are within 0.01 m².';

const EPSILON = 1e-9;

export function compareMeans(roof: number, a: number, b: number): MeanComparison {
  const entries: Array<{ key: OptionKey; mean: number }> = [
    { key: 'roof', mean: roof },
    { key: 'A', mean: a },
    { key: 'B', mean: b },
  ];
  const bestRaw = Math.max(roof, a, b);
  const tiedBest = entries
    .filter((entry) => bestRaw - entry.mean <= TIE_TOLERANCE + EPSILON)
    .map((entry) => entry.key);
  const roofTiesBest = tiedBest.includes('roof');
  const panelTies = tiedBest.filter((key): key is 'A' | 'B' => key === 'A' || key === 'B');

  if (roofTiesBest) {
    return {
      bestRaw,
      tiedBest,
      roofTiesBest: true,
      noExtraShade: true,
      defaultOption: 'roof',
      bestPanel: null,
      message: NO_EXTRA_SHADE_MESSAGE,
    };
  }

  const bestPanel: 'A' | 'B' | null =
    panelTies.length === 1 ? panelTies[0] : panelTies.length === 2 ? null : null;
  const defaultOption: OptionKey = panelTies[0] ?? 'roof';
  return {
    bestRaw,
    tiedBest,
    roofTiesBest: false,
    noExtraShade: false,
    defaultOption,
    bestPanel,
    message: panelTies.length === 2 ? PANEL_TIE_MESSAGE : null,
  };
}

function makeStats(means: Record<OptionKey, number>, areasByOption: Record<OptionKey, number[]>, samples: SampleResult[]): Record<OptionKey, OptionStats> {
  const keys: OptionKey[] = ['roof', 'A', 'B'];
  const stats = {} as Record<OptionKey, OptionStats>;
  for (const key of keys) {
    const areas = areasByOption[key];
    let min = areas[0];
    let minIndex = 0;
    for (let i = 1; i < areas.length; i += 1) {
      if (areas[i] < min) {
        min = areas[i];
        minIndex = i;
      }
    }
    stats[key] = {
      mean: means[key],
      min,
      minIndex,
      minTimeLabel: samples[minIndex].timeLabel,
    };
  }
  return stats;
}

export function computeComparison(inputs: SiteInputs): ComputeOutcome {
  const sampleCount = Math.round(inputs.duration / 5);
  const geom = buildSiteGeometry(inputs);
  const samples: SampleResult[] = [];
  const areasByOption: Record<OptionKey, number[]> = { roof: [], A: [], B: [] };

  for (let index = 0; index < sampleCount; index += 1) {
    const sample = midpointSample(inputs.date, inputs.start, index);
    const sun = sunAt(sample.instantMs, inputs.lat, inputs.lon);
    if (!(sun.altitudeDeg > 0) || !(sun.up > 0)) {
      return {
        status: 'blocked',
        reason: 'daylight',
        sampleIndex: index,
        timeLabel: sample.timeLabel,
        altitudeDeg: sun.altitudeDeg,
      };
    }
    let roofArea: number;
    let aArea: number;
    let bArea: number;
    try {
      roofArea = shadeForOption(geom, inputs, 'roof', sun).area;
      aArea = shadeForOption(geom, inputs, 'A', sun).area;
      bArea = shadeForOption(geom, inputs, 'B', sun).area;
    } catch (error) {
      if (error instanceof SunBelowHorizonError) {
        return {
          status: 'blocked',
          reason: 'daylight',
          sampleIndex: index,
          timeLabel: sample.timeLabel,
          altitudeDeg: sun.altitudeDeg,
        };
      }
      throw error;
    }
    areasByOption.roof.push(roofArea);
    areasByOption.A.push(aArea);
    areasByOption.B.push(bArea);
    samples.push({
      index,
      timeLabel: sample.timeLabel,
      instantMs: sample.instantMs,
      offsetMinutes: sample.offsetMinutes,
      sun,
      areas: { roof: roofArea, A: aArea, B: bArea },
    });
  }

  const meanOf = (areas: number[]) => areas.reduce((sum, value) => sum + value, 0) / areas.length;
  const means: Record<OptionKey, number> = {
    roof: meanOf(areasByOption.roof),
    A: meanOf(areasByOption.A),
    B: meanOf(areasByOption.B),
  };
  const stats = makeStats(means, areasByOption, samples);
  const result: ComparisonResult = {
    inputs,
    samples,
    stats,
    footprintArea: inputs.length * inputs.depth,
    comparison: compareMeans(means.roof, means.A, means.B),
  };
  return { status: 'ok', result };
}
