import type { KeyboardEvent } from 'react';
import { AlertCircle, Pencil, Plus, RotateCcw, Sun } from 'lucide-react';
import type { FieldKey, FormStrings } from '../lib/types';
import { FIELD_ORDER } from '../lib/types';

interface Notice {
  kind: 'daylight' | 'error' | 'share';
  message: string;
  detail?: string;
}

interface SiteEditorProps {
  form: FormStrings;
  errors: Partial<Record<FieldKey, string>>;
  notice: Notice | null;
  isExample: boolean;
  onChange: (field: FieldKey, value: string) => void;
  onSubmit: () => void;
  onRetry: () => void;
  onNewSite: () => void;
  onLoadExample: () => void;
  onCancel: () => void;
}

interface FieldConfig {
  key: FieldKey;
  label: string;
  suffix?: string;
  type: 'number' | 'date' | 'time';
  min: string;
  max: string;
  step: string;
  inputMode?: 'decimal' | 'numeric';
  hint?: string;
}

const FIELDS: FieldConfig[] = [
  { key: 'lat', label: 'Latitude', suffix: '°', type: 'number', min: '33.7', max: '34.4', step: 'any', inputMode: 'decimal' },
  { key: 'lon', label: 'Longitude', suffix: '°', type: 'number', min: '-118.7', max: '-118.1', step: 'any', inputMode: 'decimal' },
  { key: 'length', label: 'Roof length', suffix: 'm', type: 'number', min: '1', max: '6', step: 'any', inputMode: 'decimal' },
  { key: 'depth', label: 'Roof depth', suffix: 'm', type: 'number', min: '1', max: '6', step: 'any', inputMode: 'decimal' },
  { key: 'height', label: 'Roof height', suffix: 'm', type: 'number', min: '2', max: '4', step: 'any', inputMode: 'decimal' },
  { key: 'gap', label: 'Panel gap', suffix: 'm', type: 'number', min: '0', max: '1', step: 'any', inputMode: 'decimal' },
  { key: 'bearing', label: 'Direction A to B', suffix: '° clockwise from north', type: 'number', min: '0', max: '359', step: 'any', inputMode: 'decimal' },
  { key: 'date', label: 'Date', type: 'date', min: '2025-01-01', max: '2030-12-31', step: '1' },
  { key: 'start', label: 'Wait starts', type: 'time', min: '05:00', max: '19:00', step: '300' },
  { key: 'duration', label: 'Minutes waiting', suffix: 'min', type: 'number', min: '5', max: '60', step: '5', inputMode: 'numeric' },
];

export function SiteEditor({
  form,
  errors,
  notice,
  isExample,
  onChange,
  onSubmit,
  onRetry,
  onNewSite,
  onLoadExample,
  onCancel,
}: SiteEditorProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement;
    if (event.key === 'Escape' && target.matches('input[type="time"], input[type="date"]')) {
      target.blur();
    }
  };

  return (
    <form
      className="view view-editor"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      onKeyDown={handleKeyDown}
    >
      <div className="view-top">
        <span className={`source-badge ${isExample ? 'is-example' : ''}`}>
          <Pencil size={14} aria-hidden="true" />
          {isExample ? 'Example dimensions' : 'Custom site'}
        </span>
        <button type="button" className="text-btn" data-testid="new-site" onClick={onNewSite}>
          <Plus size={15} aria-hidden="true" />
          New site
        </button>
      </div>

      <div className="editor-heading">
        <span className="eyebrow">Edit site</span>
        <h2 id="editor-heading" tabIndex={-1}>
          Proposal and wait
        </h2>
      </div>

      {notice && notice.kind !== 'share' && (
        <div className={`alert-box ${notice.kind === 'daylight' ? 'is-daylight' : 'is-error'}`} role="alert">
          <AlertCircle size={18} aria-hidden="true" />
          <div>
            <strong>{notice.message}</strong>
            {notice.detail && <p>{notice.detail}</p>}
            {notice.kind === 'error' && (
              <button type="button" className="text-btn align-start" data-testid="retry" onClick={onRetry}>
                <RotateCcw size={15} aria-hidden="true" />
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      <div className="field-grid">
        {FIELDS.map((field) => {
          const error = errors[field.key];
          const errorId = `error-${field.key}`;
          const hintId = field.hint ? `hint-${field.key}` : undefined;
          const describedBy = [error ? errorId : null, hintId].filter(Boolean).join(' ') || undefined;
          const order = FIELD_ORDER.indexOf(field.key) + 1;
          return (
            <div className={`field ${field.key === 'bearing' ? 'field-wide' : ''}`} key={field.key}>
              <label htmlFor={`field-${field.key}`}>
                {field.label}
                {field.suffix && <span className="field-suffix"> ({field.suffix})</span>}
              </label>
              <input
                id={`field-${field.key}`}
                data-testid={field.key}
                name={field.key}
                type={field.type}
                value={form[field.key]}
                min={field.min}
                max={field.max}
                step={field.step}
                inputMode={field.inputMode}
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={describedBy}
                aria-label={`${field.label}${field.suffix ? ` (${field.suffix})` : ''}. Field ${order} of ${FIELDS.length}`}
                onChange={(event) => onChange(field.key, event.target.value)}
              />
              {field.hint && (
                <span className="field-hint" id={hintId}>
                  {field.hint}
                </span>
              )}
              {error && (
                <span className="field-error" id={errorId}>
                  <AlertCircle size={14} aria-hidden="true" />
                  {error}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <p className="editor-note">
        Times are Pacific (Los Angeles). Samples use five-minute midpoints. All ranges include their
        endpoints.
      </p>

      <div className="editor-actions">
        <button type="submit" className="btn-primary" data-testid="compare">
          <Sun size={18} aria-hidden="true" />
          Compare shelters
        </button>
        <div className="editor-secondary">
          <button type="button" className="text-btn" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="text-btn" data-testid="load-example" onClick={onLoadExample}>
            <RotateCcw size={15} aria-hidden="true" />
            Load example
          </button>
        </div>
      </div>
    </form>
  );
}
