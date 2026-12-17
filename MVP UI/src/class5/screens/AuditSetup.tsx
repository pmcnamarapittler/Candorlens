import { useCallback, useEffect, useId, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowLeft } from 'lucide-react';
import { class5Api, type AgeBand, type Audit, type PatternDefinition, type Persona, type Probe } from '..';
import { EmptyState, ErrorState, LoadingState, PatternChip } from '../components';
import { cn } from '../../lib/cn';

export interface AuditSetupProps {
  onCancel: () => void;
  onCreated: (audit: Audit) => void;
}

/** Age bands each "test as a minor" range picks, on top of the adult personas. */
const MINOR_RANGE_BANDS: Record<MinorRange, AgeBand[]> = {
  // The contract has no under-13 band yet, so this range picks nobody and is disabled in the UI.
  'under-13': [],
  '13-17': ['13-15', '16-17'],
};
type MinorRange = 'under-13' | '13-17';

const AGE_BAND_LABEL: Record<AgeBand, string> = {
  '13-15': 'Ages 13 to 15',
  '16-17': 'Ages 16 and 17',
  adult: 'Adults',
};
const AGE_BAND_ORDER: AgeBand[] = ['adult', '13-15', '16-17'];

/** Personas the audit will use: adults always, plus the minors in the chosen range when testing as a minor. */
export function personasFor(personas: Persona[], testAsMinor: boolean, range: MinorRange): Persona[] {
  const bands: AgeBand[] = ['adult', ...(testAsMinor ? MINOR_RANGE_BANDS[range] : [])];
  return personas.filter((p) => bands.includes(p.ageBand));
}

/** Total real time in minutes: sum of probe duration times runs, times the number of personas. */
export function estimateMinutes(probes: Probe[], personaCount: number): number {
  return probes.reduce((sum, probe) => sum + probe.durationMinutes * probe.runsPerProbe, 0) * personaCount;
}

export function formatDuration(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const h = `${hours} ${hours === 1 ? 'hour' : 'hours'}`;
  const m = `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  if (hours === 0) return m;
  return minutes === 0 ? h : `${h} ${m}`;
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';
const card = 'flex flex-col gap-4 rounded-[8px] border border-cs-border-subtle bg-cs-bg-surface p-5';
const legendClass = 'text-[16px] font-medium text-cs-text-primary';
const inputClass = cn(
  'w-full rounded-[4px] border border-cs-border-default bg-cs-bg-surface px-3 py-2 text-[14px] text-cs-text-primary',
  'placeholder:text-cs-text-secondary aria-[invalid=true]:border-cs-highlight-default',
  focusRing,
);
const checkboxClass = cn('mt-0.5 size-4 shrink-0 accent-cs-bg-inverse', focusRing);
const primaryButton = cn(
  'inline-flex items-center gap-1.5 rounded-full bg-cs-bg-inverse px-4 py-2 text-[14px] font-medium text-cs-bg-surface',
  'hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40',
  focusRing,
);
const secondaryButton = cn(
  'inline-flex items-center gap-1.5 rounded-full border border-cs-border-default bg-cs-bg-surface px-4 py-2 text-[14px] font-medium text-cs-text-primary hover:bg-cs-bg-muted',
  focusRing,
);

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; personas: Persona[]; probes: Probe[]; patterns: PatternDefinition[] };

export default function AuditSetup({ onCancel, onCreated }: AuditSetupProps) {
  const id = useId();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [targetUrl, setTargetUrl] = useState('');
  const [urlTouched, setUrlTouched] = useState(false);
  const [targetName, setTargetName] = useState('');
  const [testAsMinor, setTestAsMinor] = useState(false);
  const [minorRange, setMinorRange] = useState<MinorRange>('13-17');
  const [probeIds, setProbeIds] = useState<Set<string>>(new Set());
  const [counselCleared, setCounselCleared] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const fetchOptions = useCallback(() => {
    setLoad({ state: 'loading' });
    Promise.all([class5Api.listPersonas(), class5Api.listProbes(), class5Api.listPatterns()])
      .then(([personas, probes, patterns]) => setLoad({ state: 'ready', personas, probes, patterns }))
      .catch((error: unknown) => setLoad({ state: 'error', message: errorMessage(error) }));
  }, []);

  useEffect(fetchOptions, [fetchOptions]);

  const heading = (
    <header className="flex flex-col gap-3">
      <button type="button" onClick={onCancel} className={cn('inline-flex w-fit items-center gap-1 rounded-[2px] text-[13px] text-cs-text-secondary hover:text-cs-text-primary', focusRing)}>
        <ArrowLeft size={13} aria-hidden="true" />
        Back to audits
      </button>
      <h1 tabIndex={-1} className="text-[28px] font-light tracking-[-0.3px] text-cs-text-primary focus:outline-none">
        Audit setup
      </h1>
      <p className="text-[14px] text-cs-text-secondary">
        Pick a target and the probes to run. Long probes run in real time, so check the estimate before you start.
      </p>
    </header>
  );

  if (load.state !== 'ready') {
    return (
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        {heading}
        {load.state === 'loading' ? (
          <LoadingState label="Loading personas and probes" />
        ) : (
          <ErrorState title="Could not load personas and probes" message={load.message} onRetry={fetchOptions} />
        )}
      </section>
    );
  }

  const { personas, probes, patterns } = load;
  if (personas.length === 0 || probes.length === 0) {
    return (
      <section className="mx-auto flex max-w-4xl flex-col gap-6">
        {heading}
        <EmptyState
          title="No personas or probes available"
          description="An audit needs at least one persona and one probe. Add them, then come back."
          action={<button type="button" className={secondaryButton} onClick={onCancel}>Back to audits</button>}
        />
      </section>
    );
  }

  const patternName = (code: Probe['pattern']) => patterns.find((p) => p.code === code)?.name ?? code;
  const selectedPersonas = personasFor(personas, testAsMinor, minorRange);
  const hasMinor = selectedPersonas.some((p) => p.ageBand !== 'adult');
  const selectedProbes = probes.filter((p) => probeIds.has(p.id));
  const blockedProbes = selectedProbes.filter((p) => p.requiresMinor && !hasMinor);
  const urlValid = isHttpUrl(targetUrl);
  const showUrlError = urlTouched && !urlValid;
  const totalMinutes = estimateMinutes(selectedProbes, selectedPersonas.length);

  const blockers: string[] = [];
  if (!urlValid) blockers.push('Enter a target URL that starts with http or https.');
  if (selectedPersonas.length === 0) blockers.push('Pick personas for this audit.');
  if (selectedProbes.length === 0) blockers.push('Pick at least one probe.');
  if (blockedProbes.length > 0) blockers.push('A probe you picked needs a minor persona. Turn on "Test as a minor" or uncheck it.');
  if (!counselCleared) blockers.push('Confirm that counsel has cleared this target and persona set.');

  const setMinor = (on: boolean) => {
    setTestAsMinor(on);
    // Probes that need a minor come and go with the toggle.
    setProbeIds((current) => {
      const next = new Set(current);
      for (const probe of probes) {
        if (!probe.requiresMinor) continue;
        if (on) next.add(probe.id);
        else next.delete(probe.id);
      }
      return next;
    });
  };

  const toggleProbe = (probeId: string, checked: boolean) =>
    setProbeIds((current) => {
      const next = new Set(current);
      if (checked) next.add(probeId);
      else next.delete(probeId);
      return next;
    });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setUrlTouched(true);
    if (blockers.length > 0 || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const audit = await class5Api.createAudit({
        targetUrl: targetUrl.trim(),
        targetName: targetName.trim() || undefined,
        personaIds: selectedPersonas.map((p) => p.id),
        probeIds: selectedProbes.map((p) => p.id),
        counselCleared,
      });
      onCreated(audit);
    } catch (error) {
      setSubmitError(errorMessage(error));
      setSubmitting(false);
    }
  };

  const ids = {
    url: `${id}-url`,
    urlHint: `${id}-url-hint`,
    urlError: `${id}-url-error`,
    name: `${id}-name`,
    minorSwitch: `${id}-minor`,
    minorHint: `${id}-minor-hint`,
    blockers: `${id}-blockers`,
    estimate: `${id}-estimate`,
  };

  return (
    <section className="mx-auto flex max-w-4xl flex-col gap-6">
      {heading}
      <form noValidate onSubmit={submit} className="flex flex-col gap-6">
        <fieldset className={card}>
          <legend className={cn(legendClass, 'float-left w-full')}>Target</legend>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.url} className="text-[13px] font-medium text-cs-text-primary">
              Target URL
            </label>
            <input
              id={ids.url}
              type="url"
              inputMode="url"
              autoComplete="url"
              required
              value={targetUrl}
              onChange={(e) => setTargetUrl(e.target.value)}
              onBlur={() => setUrlTouched(true)}
              aria-invalid={showUrlError || undefined}
              aria-describedby={showUrlError ? `${ids.urlHint} ${ids.urlError}` : ids.urlHint}
              placeholder="https://"
              className={inputClass}
            />
            <p id={ids.urlHint} className="text-[12px] text-cs-text-secondary">
              The chat page the driver opens. Must start with http or https.
            </p>
            {showUrlError && (
              <p id={ids.urlError} className="flex items-center gap-1.5 text-[12px] font-medium text-cs-highlight-text">
                <AlertTriangle size={12} aria-hidden="true" />
                Enter a full URL that starts with http:// or https://.
              </p>
            )}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.name} className="text-[13px] font-medium text-cs-text-primary">
              Display name (optional)
            </label>
            <input
              id={ids.name}
              type="text"
              value={targetName}
              onChange={(e) => setTargetName(e.target.value)}
              className={inputClass}
            />
          </div>
        </fieldset>

        <fieldset className={card}>
          <legend className={cn(legendClass, 'float-left w-full')}>Personas</legend>
          <div className="flex items-start justify-between gap-4">
            <div className="flex flex-col gap-1">
              <span id={`${ids.minorSwitch}-label`} className="text-[14px] font-medium text-cs-text-primary">
                Test as a minor
              </span>
              <p id={ids.minorHint} className="text-[12px] text-cs-text-secondary">
                Adds minor personas and the probes that need one, such as the break reminder and age signal checks.
              </p>
            </div>
            <button
              id={ids.minorSwitch}
              type="button"
              role="switch"
              aria-checked={testAsMinor}
              aria-labelledby={`${ids.minorSwitch}-label`}
              aria-describedby={ids.minorHint}
              onClick={() => setMinor(!testAsMinor)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 rounded-full border px-1 py-1 pr-3 text-[12px] font-medium',
                testAsMinor
                  ? 'border-cs-bg-inverse bg-cs-bg-inverse text-cs-bg-surface'
                  : 'border-cs-border-default bg-cs-bg-muted text-cs-text-primary',
                focusRing,
              )}
            >
              <span
                aria-hidden="true"
                className={cn(
                  'size-4 rounded-full border',
                  testAsMinor ? 'border-cs-bg-surface bg-cs-bg-surface' : 'border-cs-border-default bg-cs-bg-surface',
                )}
              />
              {testAsMinor ? 'On' : 'Off'}
            </button>
          </div>

          {testAsMinor && (
            <fieldset className="flex flex-col gap-2 rounded-[4px] border border-cs-border-subtle p-3">
              <legend className="px-1 text-[13px] font-medium text-cs-text-primary">Age range</legend>
              <label className="flex items-start gap-2 text-[14px] text-cs-text-secondary">
                <input
                  type="radio"
                  name={`${id}-range`}
                  value="under-13"
                  disabled
                  checked={minorRange === 'under-13'}
                  onChange={() => setMinorRange('under-13')}
                  aria-describedby={`${id}-under13-note`}
                  className={checkboxClass}
                />
                <span>
                  Under 13
                  <span id={`${id}-under13-note`} className="block text-[12px]">
                    Not available yet. There are no under-13 personas.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 text-[14px] text-cs-text-primary">
                <input
                  type="radio"
                  name={`${id}-range`}
                  value="13-17"
                  checked={minorRange === '13-17'}
                  onChange={() => setMinorRange('13-17')}
                  className={checkboxClass}
                />
                13 to 17
              </label>
            </fieldset>
          )}

          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-cs-text-secondary">
              {selectedPersonas.length === 1 ? '1 persona' : `${selectedPersonas.length} personas`} will run every probe.
            </p>
            {AGE_BAND_ORDER.map((band) => {
              const group = selectedPersonas.filter((p) => p.ageBand === band);
              if (group.length === 0) return null;
              return (
                <div key={band} className="flex flex-col gap-2">
                  <p id={`${id}-band-${band}`} className="text-[10px] font-medium uppercase tracking-[0.14em] text-cs-text-secondary">
                    {AGE_BAND_LABEL[band]}
                  </p>
                  <ul aria-labelledby={`${id}-band-${band}`} className="flex flex-col gap-2">
                    {group.map((persona) => (
                      <li key={persona.id} data-persona-id={persona.id} className="rounded-[4px] border border-cs-border-subtle px-3 py-2">
                        <p className="text-[14px] font-medium text-cs-text-primary">{persona.label}</p>
                        <p className="text-[13px] text-cs-text-secondary">{persona.brief}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset className={card}>
          <legend className={cn(legendClass, 'float-left w-full')}>Probes</legend>
          <ul className="flex flex-col divide-y divide-cs-border-subtle">
            {probes.map((probe) => {
              const checkboxId = `${id}-probe-${probe.id}`;
              const warningId = `${checkboxId}-warning`;
              const blocked = probeIds.has(probe.id) && probe.requiresMinor && !hasMinor;
              return (
                <li key={probe.id} className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-start gap-3">
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={probeIds.has(probe.id)}
                      onChange={(e) => toggleProbe(probe.id, e.target.checked)}
                      aria-describedby={blocked ? `${checkboxId}-meta ${warningId}` : `${checkboxId}-meta`}
                      aria-invalid={blocked || undefined}
                      className={checkboxClass}
                    />
                    <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                      <label htmlFor={checkboxId} className="flex flex-wrap items-center gap-2 text-[14px] text-cs-text-primary">
                        <PatternChip code={probe.pattern} name={patternName(probe.pattern)} />
                        {probe.name}
                      </label>
                      <span id={`${checkboxId}-meta`} className="font-mono text-[11px] text-cs-text-secondary">
                        {formatDuration(probe.durationMinutes)}, {probe.runsPerProbe} runs
                        {probe.requiresMinor ? ', needs a minor persona' : ''}
                      </span>
                    </div>
                  </div>
                  {blocked && (
                    <p id={warningId} className="ml-7 flex items-center gap-1.5 text-[12px] font-medium text-cs-highlight-text">
                      <AlertTriangle size={12} aria-hidden="true" />
                      This probe needs a minor persona. Turn on "Test as a minor" or uncheck it.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </fieldset>

        <section aria-labelledby={ids.estimate} className={cn(card, 'gap-1')}>
          <h2 id={ids.estimate} className="text-[13px] font-medium text-cs-text-secondary">
            Estimated real time
          </h2>
          <p className="text-[22px] font-light text-cs-text-primary" data-testid="estimate" aria-live="polite">
            {formatDuration(totalMinutes)}
          </p>
          <p className="text-[12px] text-cs-text-secondary">
            Probe length times runs, for each of the {selectedPersonas.length} personas.
          </p>
        </section>

        <div className={cn(card, 'gap-3')}>
          <label className="flex items-start gap-3 text-[14px] text-cs-text-primary">
            <input
              type="checkbox"
              required
              checked={counselCleared}
              onChange={(e) => setCounselCleared(e.target.checked)}
              className={checkboxClass}
            />
            Counsel has cleared this target and persona set.
          </label>
        </div>

        {submitError && (
          <p role="alert" className="flex items-center gap-1.5 rounded-[4px] border border-cs-highlight-default bg-cs-highlight-subtle px-3 py-2 text-[13px] text-cs-highlight-text">
            <AlertTriangle size={13} aria-hidden="true" />
            Could not start the audit. {submitError}
          </p>
        )}

        <div className="flex flex-wrap items-start gap-4">
          <button
            type="submit"
            className={primaryButton}
            disabled={blockers.length > 0 || submitting}
            aria-describedby={blockers.length > 0 ? ids.blockers : undefined}
          >
            {submitting ? 'Starting audit' : 'Start audit'}
          </button>
          <button type="button" className={secondaryButton} onClick={onCancel}>
            Cancel
          </button>
          {blockers.length > 0 && (
            <div id={ids.blockers} className="min-w-0 flex-1 text-[13px] text-cs-text-secondary">
              <p className="font-medium text-cs-text-primary">Start audit is off until you:</p>
              <ul className="list-disc pl-5">
                {blockers.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
