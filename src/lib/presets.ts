import type { FormStrings, SiteInputs } from './types';

export const EXAMPLE_STOP = {
  name: 'Sunset / Marion',
  route: 'Route 4',
  stopId: '8024',
  lat: 34.068285,
  lon: -118.250364,
  sourceNote: 'Location from LA Metro GTFS stop 8024. Roof and site dimensions are illustrative, not measured.',
};

export const EXAMPLE_INPUTS: SiteInputs = {
  lat: EXAMPLE_STOP.lat,
  lon: EXAMPLE_STOP.lon,
  length: 3,
  depth: 2,
  height: 2.5,
  gap: 0.5,
  bearing: 90,
  date: '2026-06-21',
  start: '16:00',
  duration: 20,
};

export function inputsToForm(inputs: SiteInputs): FormStrings {
  return {
    lat: String(inputs.lat),
    lon: String(inputs.lon),
    length: String(inputs.length),
    depth: String(inputs.depth),
    height: String(inputs.height),
    gap: String(inputs.gap),
    bearing: String(inputs.bearing),
    date: inputs.date,
    start: inputs.start,
    duration: String(inputs.duration),
  };
}

export function exampleForm(): FormStrings {
  return inputsToForm(EXAMPLE_INPUTS);
}

export function isExampleForm(form: FormStrings): boolean {
  const preset = exampleForm();
  return (Object.keys(preset) as Array<keyof FormStrings>).every((key) => {
    if (form[key].trim() !== preset[key]) return false;
    return true;
  });
}

export function isExampleInputs(inputs: SiteInputs): boolean {
  const preset = EXAMPLE_INPUTS;
  return (
    inputs.lat === preset.lat &&
    inputs.lon === preset.lon &&
    inputs.length === preset.length &&
    inputs.depth === preset.depth &&
    inputs.height === preset.height &&
    inputs.gap === preset.gap &&
    inputs.bearing === preset.bearing &&
    inputs.date === preset.date &&
    inputs.start === preset.start &&
    inputs.duration === preset.duration
  );
}

export const BLANK_FORM: FormStrings = {
  lat: '',
  lon: '',
  length: '',
  depth: '',
  height: '',
  gap: '',
  bearing: '',
  date: '',
  start: '',
  duration: '',
};
