import { Shelter } from './components/Shelter';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Circle,
  Clock,
  Copy,
  MapPin,
  Pencil,
  RotateCcw,
  Sun,
} from 'lucide-react';
import { PlanView } from './components/PlanView';
import { SiteEditor } from './components/SiteEditor';
import { ModelAssumptions } from './components/ModelAssumptions';
import { computeComparison } from './lib/comparison';
import {
  buildShareUrl,
  decodeShareFragment,
  encodeShareFragment,
} from './lib/share';
import {
  BLANK_FORM,
  EXAMPLE_INPUTS,
  exampleForm,
  inputsToForm,
  isExampleForm,
  isExampleInputs,
} from './lib/presets';
import {
  formatArea,
  formatBearing,
  formatCoordinate,
  formatNumber2,
  formatSignedArea,
  optionLabel,
  compassLabel,
} from './lib/format';
import { buildSiteGeometry, shadeForOption } from './lib/geometry';
import type { ShadeGeometry } from './lib/geometry';
import { validateForm } from './lib/validation';
import { formatDateLong, formatPacificWindow } from './lib/sun';
import type {
  ComparisonResult,
  FieldKey,
  FormStrings,
  OptionKey,
  Selection,
  SiteInputs,
} from './lib/types';

interface AppliedState {
  inputs: SiteInputs;
  result: ComparisonResult;
  selection: Selection;
}

interface Notice {
  kind: 'daylight' | 'error' | 'share';
  message: string;
  detail?: string;
}

interface CopyState {
  status: 'idle' | 'copied' | 'fallback';
  url?: string;
}

interface InitialState {
  form: FormStrings;
  savedInputs: SiteInputs;
  applied: AppliedState | null;
  notice: Notice | null;
  shareError: string | null;
  mode: 'site' | 'edit';
}

const DAYLIGHT_DETAIL =
  'At least one five-minute sample in this wait is at or below the horizon. No shade is ranked for this window.';
const CALC_ERROR_MESSAGE = 'Could not finish the comparison. Your entries are kept.';

function daylightNotice(): Notice {
  return { kind: 'daylight', message: 'Choose a wait in daylight.', detail: DAYLIGHT_DETAIL };
}

function calculationNotice(error: unknown): Notice {
  return {
    kind: 'error',
    message: CALC_ERROR_MESSAGE,
    detail: error instanceof Error ? error.message : 'The calculation stopped unexpectedly.',
  };
}

function readInitialState(): InitialState {
  const fallback: InitialState = {
    form: exampleForm(),
    savedInputs: EXAMPLE_INPUTS,
    applied: null,
    notice: null,
    shareError: null,
    mode: 'site',
  };
  if (typeof window === 'undefined' || !window.location.hash) return fallback;
  const decoded = decodeShareFragment(window.location.hash);
  if (!decoded.ok) return { ...fallback, shareError: decoded.message };
  const { inputs, selection } = decoded.payload;
  const form = inputsToForm(inputs);
  try {
    const outcome = computeComparison(inputs);
    if (outcome.status === 'blocked') {
      return { form, savedInputs: inputs, applied: null, notice: daylightNotice(), shareError: null, mode: 'site' };
    }
    return {
      form,
      savedInputs: inputs,
      applied: { inputs, result: outcome.result, selection },
      notice: null,
      shareError: null,
      mode: 'site',
    };
  } catch (error) {
    return { form, savedInputs: inputs, applied: null, notice: calculationNotice(error), shareError: null, mode: 'site' };
  }
}

export default function App() {
  const [initial] = useState<InitialState>(() => readInitialState());
  const [form, setForm] = useState<FormStrings>(initial.form);
  const [savedInputs, setSavedInputs] = useState<SiteInputs>(initial.savedInputs);
  const [applied, setApplied] = useState<AppliedState | null>(initial.applied);
  const [notice, setNotice] = useState<Notice | null>(initial.notice);
  const [shareError, setShareError] = useState<string | null>(initial.shareError);
  const [mode, setMode] = useState<'site' | 'edit'>(initial.mode);
  const [errors, setErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [copyState, setCopyState] = useState<CopyState>({ status: 'idle' });
  const [pendingFocus, setPendingFocus] = useState<string | null>(null);
  const [pendingCompareFocus, setPendingCompareFocus] = useState(false);

  const compareRef = useRef<HTMLButtonElement | null>(null);
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const syncHash = useCallback((inputs: SiteInputs, selection: Selection) => {
    if (typeof window === 'undefined') return;
    const fragment = encodeShareFragment({ inputs, selection });
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${window.location.search}#${fragment}`,
    );
  }, []);

  const clearHash = useCallback(() => {
    if (typeof window === 'undefined') return;
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const fragment = window.location.hash;
      if (!fragment) return;
      const decoded = decodeShareFragment(fragment);
      setCopyState({ status: 'idle' });
      setErrors({});
      setMode('site');
      if (!decoded.ok) {
        setShareError(decoded.message);
        setApplied(null);
        setNotice(null);
        setForm(exampleForm());
        setSavedInputs(EXAMPLE_INPUTS);
        return;
      }
      const { inputs, selection } = decoded.payload;
      setShareError(null);
      setForm(inputsToForm(inputs));
      setSavedInputs(inputs);
      try {
        const outcome = computeComparison(inputs);
        if (outcome.status === 'blocked') {
          setApplied(null);
          setNotice(daylightNotice());
        } else {
          setApplied({ inputs, result: outcome.result, selection });
          setNotice(null);
        }
      } catch (error) {
        setApplied(null);
        setNotice(calculationNotice(error));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!pendingFocus) return;
    const elementId = pendingFocus === 'editor-heading' ? 'editor-heading' : `field-${pendingFocus}`;
    const element = document.getElementById(elementId);
    if (element) {
      element.focus();
      if (pendingFocus !== 'editor-heading') {
        element.scrollIntoView({ block: 'center' });
      }
    }
    setPendingFocus(null);
  }, [pendingFocus, mode]);

  useEffect(() => {
    if (pendingCompareFocus && mode === 'site' && !shareError && !applied && !notice && compareRef.current) {
      compareRef.current.focus();
      setPendingCompareFocus(false);
    }
  }, [pendingCompareFocus, mode, shareError, applied, notice]);

  useEffect(() => {
    if (copyState.status === 'fallback' && fallbackInputRef.current) {
      fallbackInputRef.current.focus();
      fallbackInputRef.current.select();
    }
  }, [copyState]);

  const resultVisible = mode === 'site' && !shareError && !notice && applied !== null;
  const inspectorRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (resultVisible) {
      inspectorRef.current?.scrollTo(0, 0);
      window.scrollTo(0, 0);
    }
  }, [resultVisible, savedInputs]);

  const selectedSample =
    resultVisible && applied ? applied.result.samples[applied.selection.sampleIndex] : null;
  const planGeom = useMemo(() => buildSiteGeometry(savedInputs), [savedInputs]);
  const planShade: ShadeGeometry | null = useMemo(() => {
    if (!resultVisible || !applied || !selectedSample) return null;
    try {
      return shadeForOption(
        planGeom,
        applied.inputs,
        applied.selection.option,
        selectedSample.sun,
      );
    } catch {
      return null;
    }
  }, [resultVisible, applied, selectedSample, planGeom]);

  const liveMessage = resultVisible && applied && selectedSample
    ? `${optionLabel(applied.selection.option)} averages ${formatArea(
        applied.result.stats[applied.selection.option].mean,
      )} of ${formatArea(applied.result.footprintArea)}. At ${selectedSample.timeLabel}, shade is ${formatArea(
        selectedSample.areas[applied.selection.option],
      )}.`
    : notice
      ? notice.message
      : '';

  const dateLong = formatDateLong(savedInputs.date);
  const windowLabel = formatPacificWindow(savedInputs.start, savedInputs.duration);
  const exampleSaved = isExampleInputs(savedInputs);
  const headerName = exampleSaved ? 'Sunset / Marion' : 'Custom site';
  const headerMeta = exampleSaved
    ? 'Route 4 · Stop 8024'
    : `${formatCoordinate(savedInputs.lat)}°, ${formatCoordinate(savedInputs.lon)}°`;
  const badgeExample = mode === 'edit' ? isExampleForm(form) : exampleSaved;
  const badgeText = badgeExample ? 'Example dimensions' : 'Custom site';

  const openEditor = (focusTarget?: string) => {
    setForm(inputsToForm(savedInputs));
    setErrors({});
    setNotice(null);
    setShareError(null);
    setMode('edit');
    setCopyState({ status: 'idle' });
    setPendingFocus(focusTarget ?? 'editor-heading');
  };

  const loadExample = useCallback(() => {
    clearHash();
    setForm(exampleForm());
    setSavedInputs(EXAMPLE_INPUTS);
    setApplied(null);
    setNotice(null);
    setShareError(null);
    setErrors({});
    setMode('site');
    setCopyState({ status: 'idle' });
    setPendingCompareFocus(true);
  }, [clearHash]);

  const handleChange = (field: FieldKey, value: string) => {
    setForm((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
    if (notice) setNotice(null);
    setCopyState({ status: 'idle' });
  };

  const handleNewSite = () => {
    setMode('edit');
    setShareError(null);
    setForm(BLANK_FORM);
    setErrors({});
    setNotice(null);
    setCopyState({ status: 'idle' });
    setPendingFocus('lat');
  };

  const handleCancel = () => {
    setForm(inputsToForm(savedInputs));
    setErrors({});
    setNotice(null);
    setMode('site');
    setCopyState({ status: 'idle' });
  };

  const handleCompare = () => compareForm(form);

  const compareForm = (values: FormStrings) => {
    const validation = validateForm(values);
    if (!validation.valid || !validation.inputs) {
      setErrors(validation.errors);
      setNotice(null);
      if (validation.firstError) setPendingFocus(validation.firstError);
      return;
    }
    const inputs = validation.inputs;
    setErrors({});
    try {
      const outcome = computeComparison(inputs);
      if (outcome.status === 'blocked') {
        setSavedInputs(inputs);
        setApplied(null);
        setNotice(daylightNotice());
        setCopyState({ status: 'idle' });
        return;
      }
      const selection: Selection = {
        option: outcome.result.comparison.defaultOption,
        sampleIndex: 0,
      };
      setSavedInputs(inputs);
      setApplied({ inputs, result: outcome.result, selection });
      setNotice(null);
      setShareError(null);
      setMode('site');
      setCopyState({ status: 'idle' });
      syncHash(inputs, selection);
    } catch (error) {
      setSavedInputs(inputs);
      setApplied(null);
      setNotice(calculationNotice(error));
      setCopyState({ status: 'idle' });
    }
  };

  const selectOption = (option: OptionKey) => {
    if (!applied) return;
    const nextSelection = { ...applied.selection, option };
    const nextApplied = { ...applied, selection: nextSelection };
    setApplied(nextApplied);
    setCopyState({ status: 'idle' });
    syncHash(applied.inputs, nextSelection);
  };

  const selectSample = (sampleIndex: number) => {
    if (!applied) return;
    const nextSelection = { ...applied.selection, sampleIndex };
    const nextApplied = { ...applied, selection: nextSelection };
    setApplied(nextApplied);
    setCopyState({ status: 'idle' });
    syncHash(applied.inputs, nextSelection);
  };

  const handleCopy = async () => {
    if (!applied) return;
    const payload = { inputs: applied.inputs, selection: applied.selection };
    const url = buildShareUrl(window.location.origin, window.location.pathname, payload);
    syncHash(applied.inputs, applied.selection);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        setCopyState({ status: 'copied', url });
      } else {
        throw new Error('Clipboard unavailable');
      }
    } catch {
      setCopyState({ status: 'fallback', url });
    }
  };

  const planOption: OptionKey = resultVisible && applied ? applied.selection.option : 'roof';
  const selectedOption = resultVisible && applied ? applied.selection.option : null;
  const selectedArea =
    resultVisible && applied && selectedSample ? selectedSample.areas[applied.selection.option] : null;
  const footprint = resultVisible && applied ? applied.result.footprintArea : savedInputs.length * savedInputs.depth;

  const [showPlan, setShowPlan] = useState(false);
  const canPreview = exampleSaved && !resultVisible && mode === "site" && !notice && !shareError;
  const preview = canPreview && !showPlan;
  const caption = preview ? "Roof only at 16:02:30 Pacific. The hatching marks shaded waiting space. Compare end panels A and B for the full 20-minute wait." :
    resultVisible && applied && selectedSample && selectedArea !== null
      ? `Ground plan, north up. Waiting area ${savedInputs.length.toFixed(2)} × ${savedInputs.depth.toFixed(
          2,
        )} m, A at ${compassLabel(savedInputs.bearing + 180)}, B at ${compassLabel(
          savedInputs.bearing,
        )} of a ${formatBearing(savedInputs.bearing)} direction from north. At ${
          selectedSample.timeLabel
        }, ${optionLabel(applied.selection.option)} shades ${formatArea(selectedArea)} of the ${formatArea(
          applied.result.footprintArea,
        )} waiting area.`
      : `Ground plan, north up. Dimensioned waiting rectangle ${savedInputs.length.toFixed(
          2,
        )} × ${savedInputs.depth.toFixed(2)} m, A at ${compassLabel(
          savedInputs.bearing + 180,
        )}, B at ${compassLabel(savedInputs.bearing)} of a ${formatBearing(
          savedInputs.bearing,
        )} direction from north. Choose Compare shelters to draw shade.`;

  const renderInitial = () => (
    <div className="view view-initial">
      <div className="view-top">
        <span className={`source-badge ${badgeExample ? 'is-example' : ''}`}>
          <MapPin size={14} aria-hidden="true" />
          {badgeText}
        </span>
        <div className="top-actions">
          {!badgeExample && (
            <button type="button" className="text-btn" data-testid="load-example" onClick={loadExample}>
              <RotateCcw size={15} aria-hidden="true" />
              Load example
            </button>
          )}
          <button type="button" className="text-btn" data-testid="edit" onClick={() => openEditor()}>
            <Pencil size={15} aria-hidden="true" />
            Edit site
          </button>
        </div>
      </div>
      <h1 className="inspector-title">How much of the waiting area gets shade?</h1>
      <p className="lede">See how much shade a panel adds at either end of the shelter.</p>
      <dl className="facts">
        <div>
          <dt>Proposal</dt>
          <dd>
            Roof {savedInputs.length.toFixed(2)} × {savedInputs.depth.toFixed(2)} m · height{' '}
            {savedInputs.height.toFixed(2)} m · gap {savedInputs.gap.toFixed(2)} m · A → B{' '}
            {formatBearing(savedInputs.bearing)}
          </dd>
        </div>
        <div>
          <dt>Source</dt>
          <dd>
            {exampleSaved
              ? 'Example dimensions, illustrative and not measured. Location from LA Metro GTFS stop 8024.'
              : 'Custom site. Coordinates and dimensions entered for this comparison.'}
          </dd>
        </div>
      </dl>
      <button
        type="button"
        className="btn-primary"
        data-testid="compare"
        ref={compareRef}
        onClick={handleCompare}
      >
        <Sun size={18} aria-hidden="true" />
        Compare shelters
      </button>
      <p className="model-note">
        Modeled ground shade. Surrounding buildings and trees excluded. Does not predict thermal comfort.
      </p>
      <ModelAssumptions inputs={savedInputs} isExample={exampleSaved} />
    </div>
  );

  const renderNotice = (currentNotice: Notice) => {
    if (currentNotice.kind === 'daylight') {
      return (
        <div className="view view-notice">
          <div className="view-top">
            <span className={`source-badge ${badgeExample ? 'is-example' : ''}`}>
              <MapPin size={14} aria-hidden="true" />
              {badgeText}
            </span>
          </div>
          <div className="alert-card is-daylight" role="alert">
            <AlertCircle size={22} aria-hidden="true" />
            <h1 className="inspector-title">{currentNotice.message}</h1>
            <p>{currentNotice.detail}</p>
            <button type="button" className="btn-primary" data-testid="edit" onClick={() => openEditor('start')}>
              <Pencil size={16} aria-hidden="true" />
              Edit site
            </button>
          </div>
          <p className="model-note">
            Modeled ground shade. Surrounding buildings and trees excluded. Does not predict thermal comfort.
          </p>
          <ModelAssumptions inputs={savedInputs} isExample={exampleSaved} />
        </div>
      );
    }
    return (
      <div className="view view-notice">
        <div className="view-top">
          <span className={`source-badge ${badgeExample ? 'is-example' : ''}`}>
            <MapPin size={14} aria-hidden="true" />
            {badgeText}
          </span>
        </div>
        <div className="alert-card is-error" role="alert">
          <AlertCircle size={22} aria-hidden="true" />
          <h1 className="inspector-title">{currentNotice.message}</h1>
          {currentNotice.detail && <p>{currentNotice.detail}</p>}
          <div className="notice-actions">
            <button type="button" className="btn-primary" data-testid="retry" onClick={handleCompare}>
              <RotateCcw size={16} aria-hidden="true" />
              Retry
            </button>
            <button type="button" className="text-btn" data-testid="edit" onClick={() => openEditor()}>
              <Pencil size={15} aria-hidden="true" />
              Edit site
            </button>
          </div>
        </div>
        <ModelAssumptions inputs={savedInputs} isExample={exampleSaved} />
      </div>
    );
  };

  const renderResult = (state: AppliedState) => {
    const { result, selection } = state;
    const stats = result.stats;
    const selected = stats[selection.option];
    const comparison = result.comparison;
    const gain = selected.mean - stats.roof.mean;
    const gainIsPositive = gain > 0.004;
    const gainIsNegative = gain < -0.004;
    const tieNote = comparison.message && !comparison.noExtraShade ? comparison.message : null;

    const tagFor = (key: OptionKey): string | null => {
      if (comparison.noExtraShade) {
        return comparison.tiedBest.includes(key) ? 'Close mean' : null;
      }
      if (comparison.tiedBest.length > 1) {
        return comparison.tiedBest.includes(key) ? 'Close mean' : null;
      }
      return comparison.bestPanel === key ? 'Best' : null;
    };

    return (
      <div className="view view-result">
        <div className="view-top">
          <span className={`source-badge ${badgeExample ? 'is-example' : ''}`}>
            <MapPin size={14} aria-hidden="true" />
            {badgeText}
          </span>
          <div className="top-actions">
            {!badgeExample && (
              <button type="button" className="text-btn" data-testid="load-example" onClick={loadExample}>
                <RotateCcw size={15} aria-hidden="true" />
                Load example
              </button>
            )}
            <button type="button" className="text-btn" data-testid="edit" onClick={() => openEditor()}>
              <Pencil size={15} aria-hidden="true" />
              Edit site
            </button>
          </div>
        </div>

        <div className="selected-block">
          <span className="eyebrow result-eyebrow">Comparison result</span>
          <div className="selected-option">
            {optionLabel(selection.option)} <span className="muted">· average shaded area</span>
          </div>
          <div className="selected-figure">
            <span data-testid="selected-mean">{formatNumber2(selected.mean)}</span>
            <span className="figure-unit"> m²</span>
          </div>
          <div className="selected-sub">out of {formatArea(result.footprintArea)} waiting area</div>
        </div>

        <div className="result-stats">
          <div className="stat">
            <span className="stat-label">Roof alone</span>
            <strong className="stat-value">{formatArea(stats.roof.mean)}</strong>
          </div>
          <div className="stat">
            <span className="stat-label">Change over roof</span>
            {comparison.noExtraShade ? (
              <>
                <strong className="stat-value tie-text">{comparison.message}</strong>
                <span className="stat-sub">Shown option: {formatSignedArea(gain)}</span>
              </>
            ) : (
              <strong
                className={`stat-value ${gainIsPositive ? 'is-gain' : gainIsNegative ? 'is-loss' : ''}`}
              >
                {formatSignedArea(gain)}
              </strong>
            )}
          </div>
        </div>

        <button type="button" className="btn-primary" data-testid="copy" onClick={handleCopy}>
          <Copy size={18} aria-hidden="true" />
          Copy comparison
        </button>

        <div className="copy-region" aria-live="polite">
          {copyState.status === 'copied' && (
            <p className="copy-status">
              <Check size={16} aria-hidden="true" />
              Link copied.
            </p>
          )}
          {copyState.status === 'fallback' && copyState.url && (
            <div className="copy-fallback">
              <p>Clipboard access was blocked. Select and copy this link:</p>
              <input
                ref={fallbackInputRef}
                readOnly
                value={copyState.url}
                aria-label="Comparison link"
                onFocus={(event) => event.currentTarget.select()}
              />
            </div>
          )}
        </div>

        <div className="weakest-line">
          <span className="weakest-dot" aria-hidden="true" />
          Least shade {formatArea(selected.min)} at {selected.minTimeLabel}
        </div>

        {tieNote && <p className="tie-note">{tieNote}</p>}

        <div className="options" role="group" aria-label="Choose the option to draw">
          {(['roof', 'A', 'B'] as OptionKey[]).map((key) => {
            const active = selection.option === key;
            const tag = tagFor(key);
            const testId =
              key === 'roof' ? 'panel-roof' : key === 'A' ? 'panel-a' : 'panel-b';
            const meanTestId =
              key === 'roof' ? 'roof-mean' : key === 'A' ? 'a-mean' : 'b-mean';
            return (
              <button
                key={key}
                type="button"
                className={`option-row ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                data-testid={testId}
                onClick={() => selectOption(key)}
              >
                <span className="option-check" aria-hidden="true">
                  {active ? <Check size={15} /> : <Circle size={13} />}
                </span>
                <span className="option-name">
                  {optionLabel(key)}
                  {tag && <span className="option-tag">{tag}</span>}
                </span>
                <span className="option-mean" data-testid={meanTestId}>
                  {formatArea(stats[key].mean)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="wait-shortcuts" role="group" aria-label="Change wait start">
          <span>Start wait at</span>
          {['09:00', '12:00', '16:00'].map(start => (
            <button key={start} type="button" aria-pressed={state.inputs.start === start}
              onClick={() => {
                const next = { ...inputsToForm(state.inputs), start };
                setForm(next);
                compareForm(next);
              }}>{start}</button>
          ))}
        </div>
        <p className="model-note">
          Modeled ground shade. Surrounding buildings and trees excluded. Does not predict thermal comfort.
        </p>

        <ModelAssumptions inputs={state.inputs} isExample={isExampleInputs(state.inputs)} />
      </div>
    );
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <Sun size={17} strokeWidth={2.2} />
          </span>
          <span className="brand-name">ShadeBench</span>
        </div>
        <span className="topbar-divider" aria-hidden="true" />
        <div className="topbar-site">
          <span className="topbar-site-name">{headerName}</span>
          <span className="topbar-site-meta">{headerMeta}</span>
        </div>
        <div className="topbar-right">
          <button className="topbar-time wait-trigger" type="button" onClick={() => mode === 'edit' ? setPendingFocus('start') : openEditor('start')}>
            <Clock size={15} aria-hidden="true" />
            {dateLong} · {windowLabel} ▾
          </button>
          {mode === 'site' && <button type="button" className="text-btn new-location" onClick={handleNewSite}>New site</button>}
        </div>
      </header>

      <div className="mobile-site">
        <div>
          <div className="mobile-site-name">{headerName}</div>
          <div className="mobile-site-meta">{headerMeta}</div>
        </div>
        <button className="mobile-time wait-trigger" type="button" onClick={() => mode === 'edit' ? setPendingFocus('start') : openEditor('start')}>
          <strong>{dateLong} ▾</strong><br />{windowLabel}
        </button>
      </div>

      <main className="workspace">
        <section className="drawing-panel" aria-label="Ground plan">
          <div className="plan-header">
            <span className="plan-title">{preview ? 'Roof only · 16:02:30' : 'Ground plan · north up'}</span>
          {canPreview ? <button className="view-toggle" type="button" onClick={() => setShowPlan(!showPlan)}>{preview ? 'View plan' : 'View shelter'}</button> : (
            <div className="legend" aria-label="Drawing legend">
              <span className="legend-item">
                <span className="legend-swatch legend-shadow" aria-hidden="true" />
                <span className="legend-long">Projected shadow</span>
                <span className="legend-short">Shadow</span>
              </span>
              <span className="legend-item">
                <span className="legend-swatch legend-hatch" aria-hidden="true" />
                <span className="legend-long">Shaded waiting area</span>
                <span className="legend-short">Shaded overlap</span>
              </span>
            </div>)}
          </div>

          {preview ? <Shelter site={savedInputs} /> : <PlanView
            inputs={savedInputs}
            shade={planShade}
            option={planOption}
            sampleTimeLabel={selectedSample ? selectedSample.timeLabel : null}
            sampleArea={selectedArea}
            caption={caption}
          />}

          <footer className={`plan-footer ${resultVisible ? 'has-result' : 'is-initial'}`}>
            {resultVisible && applied && selectedSample && selectedArea !== null && (
              <div className="footer-row">
                <div className="instant-line">
                  <span className="instant-text">
                    Shade at {selectedSample.timeLabel} · {optionLabel(selectedOption ?? 'roof')}
                  </span>
                  <span className="instant-value">
                    <strong>{formatArea(selectedArea)}</strong>{' '}
                    <span className="muted">of {formatArea(footprint)}</span>
                  </span>
                </div>
                <div className="samples" role="group" aria-label="Sample times">
                  {applied.result.samples.map((sample) => {
                    const active = sample.index === applied.selection.sampleIndex;
                    return (
                      <button
                        key={sample.index}
                        type="button"
                        className={`sample-chip ${active ? 'is-active' : ''}`}
                        aria-pressed={active}
                        aria-label={`${sample.timeLabel}, ${formatArea(
                          sample.areas[applied.selection.option],
                        )} shade`}
                        data-testid={`sample-${sample.index}`}
                        onClick={() => selectSample(sample.index)}
                      >
                        {sample.timeLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="plan-caption" id="plan-caption">
              {caption}
            </p>
          </footer>
        </section>

        <aside ref={inspectorRef} className="inspector" aria-label="Comparison controls and results">
          {shareError ? (
            <div className="view view-notice">
              <div className="view-top">
                <span className="source-badge">Comparison link</span>
              </div>
              <div className="alert-card is-error" role="alert">
                <AlertCircle size={22} aria-hidden="true" />
                <h1 className="inspector-title">This comparison link could not be read.</h1>
                <p>{shareError}</p>
                <button
                  type="button"
                  className="btn-primary"
                  data-testid="load-example"
                  onClick={loadExample}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  Load example
                </button>
              </div>
            </div>
          ) : mode === 'edit' ? (
            <SiteEditor
              form={form}
              errors={errors}
              notice={notice}
              isExample={isExampleForm(form)}
              onChange={handleChange}
              onSubmit={handleCompare}
              onRetry={handleCompare}
              onNewSite={handleNewSite}
              onLoadExample={loadExample}
              onCancel={handleCancel}
            />
          ) : notice ? (
            renderNotice(notice)
          ) : applied ? (
            renderResult(applied)
          ) : (
            renderInitial()
          )}
        </aside>
      </main>

      <div className="sr-only" role="status" aria-live="polite">
        {liveMessage}
      </div>
    </div>
  );
}
