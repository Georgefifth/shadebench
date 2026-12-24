export type OptionKey = 'roof' | 'A' | 'B';

export const OPTION_KEYS: OptionKey[] = ['roof', 'A', 'B'];

export type Vec2 = [number, number];
export type Ring = Vec2[];
export type Poly = Ring[];
export type Polygon = Poly;
export type MultiPoly = Poly[];

export interface SiteInputs {
  lat: number;
  lon: number;
  length: number;
  depth: number;
  height: number;
  gap: number;
  bearing: number;
  date: string;
  start: string;
  duration: number;
}

export interface FormStrings {
  lat: string;
  lon: string;
  length: string;
  depth: string;
  height: string;
  gap: string;
  bearing: string;
  date: string;
  start: string;
  duration: string;
}

export type FieldKey = keyof FormStrings;

export const FIELD_ORDER: FieldKey[] = [
  'lat',
  'lon',
  'length',
  'depth',
  'height',
  'gap',
  'bearing',
  'date',
  'start',
  'duration',
];

export interface SunVector {
  /** Unit vector toward the sun, east-positive. */
  east: number;
  /** Unit vector toward the sun, north-positive. */
  north: number;
  /** Unit vector toward the sun, up-positive. */
  up: number;
  altitudeDeg: number;
  /** Clockwise from true north, 0-360. */
  azimuthDeg: number;
}

export interface SampleResult {
  index: number;
  timeLabel: string;
  instantMs: number;
  offsetMinutes: number;
  sun: SunVector;
  areas: Record<OptionKey, number>;
}

export interface OptionStats {
  mean: number;
  min: number;
  minIndex: number;
  minTimeLabel: string;
}

export interface MeanComparison {
  bestRaw: number;
  tiedBest: OptionKey[];
  roofTiesBest: boolean;
  noExtraShade: boolean;
  defaultOption: OptionKey;
  bestPanel: 'A' | 'B' | null;
  message: string | null;
}

export interface ComparisonResult {
  inputs: SiteInputs;
  samples: SampleResult[];
  stats: Record<OptionKey, OptionStats>;
  footprintArea: number;
  comparison: MeanComparison;
}

export type ComputeOutcome =
  | { status: 'ok'; result: ComparisonResult }
  | { status: 'blocked'; reason: 'daylight'; sampleIndex: number; timeLabel: string; altitudeDeg: number };

export interface Selection {
  option: OptionKey;
  sampleIndex: number;
}
