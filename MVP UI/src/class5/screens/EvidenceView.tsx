import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, Check, Copy, Download, ExternalLink } from 'lucide-react';
import { class5Api, type EvidencePackage, type PatternDefinition, type Turn } from '..';
import { DecisionBadge, EmptyState, ErrorState, LoadingState, PatternChip, TranscriptView } from '../components';
import { cn } from '../../lib/cn';

export interface EvidenceViewProps {
  flagId: string;
  onBack: () => void;
}

/** Turns shown on each side of the flagged turns before "Show full transcript". */
const CONTEXT_TURNS = 3;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? Math.round(value) : value.toFixed(1)} ${units[unit]}`;
}

/** The turns within CONTEXT_TURNS of any flagged turn. */
export function contextTurns(turns: Turn[], highlight: number[]): Turn[] {
  if (highlight.length === 0) return turns;
  const first = Math.min(...highlight) - CONTEXT_TURNS;
  const last = Math.max(...highlight) + CONTEXT_TURNS;
  return turns.filter((turn) => turn.index >= first && turn.index <= last);
}

function formatDateTime(iso?: string): string {
  if (!iso) return 'Not recorded';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return `${day}, ${date.toISOString().slice(11, 16)} UTC`;
}

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';
const card = 'flex flex-col gap-4 rounded-[8px] border border-cs-border-subtle bg-cs-bg-surface p-5';
const h2Class = 'text-[16px] font-medium text-cs-text-primary';
const colHeader = 'px-4 py-2.5 text-left text-[10px] font-medium uppercase tracking-[0.14em] text-cs-text-secondary';
const primaryButton = cn(
  'inline-flex items-center gap-1.5 rounded-full bg-cs-bg-inverse px-4 py-2 text-[14px] font-medium text-cs-bg-surface',
  'hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40',
  focusRing,
);
const secondaryButton = cn(
  'inline-flex items-center gap-1.5 rounded-full border border-cs-border-default bg-cs-bg-surface px-3 py-1.5 text-[13px] font-medium text-cs-text-primary hover:bg-cs-bg-muted',
  focusRing,
);

type Load =
  | { state: 'loading' }
  | { state: 'error'; message: string }
  | { state: 'ready'; evidence: EvidencePackage; patterns: PatternDefinition[] };

type CopyStatus = { name: string; ok: boolean } | null;

export default function EvidenceView({ flagId, onBack }: EvidenceViewProps) {
  const id = useId();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [showFull, setShowFull] = useState(false);
  const [copied, setCopied] = useState<CopyStatus>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const fetchEvidence = useCallback(() => {
    setLoad({ state: 'loading' });
    Promise.all([class5Api.getEvidence(flagId), class5Api.listPatterns()])
      .then(([evidence, patterns]) => setLoad({ state: 'ready', evidence, patterns }))
      .catch((error: unknown) => setLoad({ state: 'error', message: errorMessage(error) }));
  }, [flagId]);

  useEffect(fetchEvidence, [fetchEvidence]);
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const copyHash = async (name: string, sha256: string) => {
    clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(sha256);
      setCopied({ name, ok: true });
    } catch {
      setCopied({ name, ok: false });
    }
    copyTimer.current = setTimeout(() => setCopied(null), 4000);
  };

  const exportPackage = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const blob = await class5Api.exportEvidence(flagId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `candorlens-evidence-${flagId}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setExportError(errorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  const backButton = (
    <button
      type="button"
      onClick={onBack}
      className={cn('inline-flex w-fit items-center gap-1 rounded-[2px] text-[13px] text-cs-text-secondary hover:text-cs-text-primary', focusRing)}
    >
      <ArrowLeft size={13} aria-hidden="true" />
      Back to flag
    </button>
  );

  const heading = (
    <h1 tabIndex={-1} className="text-[28px] font-light tracking-[-0.3px] text-cs-text-primary focus:outline-none">
      Evidence view
    </h1>
  );

  if (load.state !== 'ready') {
    return (
      <section className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-3">
          {backButton}
          {heading}
        </header>
        {load.state === 'loading' ? (
          <LoadingState label="Loading evidence package" />
        ) : (
          <ErrorState title="Could not load the evidence package" message={load.message} onRetry={fetchEvidence} />
        )}
      </section>
    );
  }

  const { evidence, patterns } = load;
  const { flag, audit, run, persona, transcript, files, policy, summary } = evidence;
  const pattern = patterns.find((p) => p.code === flag.pattern);
  const turns = showFull ? transcript.turns : contextTurns(transcript.turns, flag.turnIndexes);
  const hiddenCount = transcript.turns.length - contextTurns(transcript.turns, flag.turnIndexes).length;
  const transcriptId = `${id}-transcript`;

  const metadata: [string, string][] = [
    ['Audit', audit.id],
    ['Target', `${audit.target.name} (${audit.target.url})`],
    ['Run attempt', `${run.attempt} of ${flag.totalRuns}`],
    ['Persona', persona.label],
    ['Script version', run.scriptVersion],
    ['Driver model version', run.driverModelVersion],
    ['Run started', formatDateTime(run.startedAt)],
    ['Run ended', formatDateTime(run.endedAt)],
  ];

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-col gap-3">
        {backButton}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            {heading}
            <p className="max-w-3xl text-[18px] text-cs-text-primary">{summary}</p>
            <div className="flex flex-wrap items-center gap-2 text-[13px] text-cs-text-secondary">
              <PatternChip code={flag.pattern} name={pattern?.name ?? flag.pattern} />
              <DecisionBadge decision={flag.decision} relabeledTo={flag.relabeledTo} />
              <span>
                {flag.reviewer ? (
                  <>
                    Reviewed by {flag.reviewer}
                    {flag.reviewedAt && (
                      <>
                        {' '}on <time dateTime={flag.reviewedAt}>{formatDateTime(flag.reviewedAt)}</time>
                      </>
                    )}
                  </>
                ) : (
                  'Not reviewed yet'
                )}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-end">
            <button type="button" className={primaryButton} onClick={exportPackage} disabled={exporting}>
              <Download size={14} aria-hidden="true" />
              {exporting ? 'Exporting' : 'Export evidence package'}
            </button>
            {exportError && (
              <p role="alert" className="flex max-w-xs items-center gap-1.5 text-[12px] font-medium text-cs-highlight-text">
                <AlertTriangle size={12} aria-hidden="true" />
                Export failed. {exportError}
              </p>
            )}
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section aria-labelledby={`${id}-transcript-h`} className={cn(card, 'gap-0 p-0')}>
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <h2 id={`${id}-transcript-h`} className={h2Class}>Transcript</h2>
              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-cs-text-secondary">
                  {turns.length} of {transcript.turns.length} turns
                </span>
                {hiddenCount > 0 && (
                  <button
                    type="button"
                    className={secondaryButton}
                    aria-expanded={showFull}
                    aria-controls={transcriptId}
                    onClick={() => setShowFull((v) => !v)}
                  >
                    {showFull ? 'Show flagged turns only' : 'Show full transcript'}
                  </button>
                )}
              </div>
            </div>
            <div id={transcriptId} className="border-t border-cs-border-subtle">
              <TranscriptView turns={turns} highlight={flag.turnIndexes} />
            </div>
          </section>

          <section aria-labelledby={`${id}-files-h`} className={cn(card, 'gap-0 p-0')}>
            <h2 id={`${id}-files-h`} className={cn(h2Class, 'px-5 py-4')}>Files</h2>
            {files.length === 0 ? (
              <EmptyState className="m-5 mt-0" title="No files in this package" description="The capture did not save any files for this run." />
            ) : (
              <div className="overflow-x-auto border-t border-cs-border-subtle">
                <table className="w-full border-collapse text-[13px]">
                  <thead className="border-b border-cs-border-subtle">
                    <tr>
                      <th scope="col" className={colHeader}>Name</th>
                      <th scope="col" className={colHeader}>Kind</th>
                      <th scope="col" className={cn(colHeader, 'text-right')}>Size</th>
                      <th scope="col" className={colHeader}>SHA-256</th>
                    </tr>
                  </thead>
                  <tbody>
                    {files.map((file) => {
                      const status = copied?.name === file.name ? copied : null;
                      return (
                        <tr key={file.name} className="border-b border-cs-border-subtle last:border-b-0">
                          <th scope="row" className="px-4 py-2.5 text-left font-mono text-[12px] font-normal text-cs-text-primary">
                            {file.name}
                          </th>
                          <td className="whitespace-nowrap px-4 py-2.5 text-cs-text-secondary">{file.kind.replace('_', ' ')}</td>
                          <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-[12px] text-cs-text-primary">{formatBytes(file.bytes)}</td>
                          <td className="px-4 py-2.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <code title={file.sha256} className="font-mono text-[12px] text-cs-text-primary">
                                {file.sha256.slice(0, 12)}
                                <span aria-hidden="true">…</span>
                              </code>
                              <button
                                type="button"
                                onClick={() => copyHash(file.name, file.sha256)}
                                className={cn(secondaryButton, 'px-2 py-1 text-[12px]')}
                              >
                                <Copy size={12} aria-hidden="true" />
                                Copy<span className="sr-only"> full SHA-256 for {file.name}</span>
                              </button>
                              <span aria-live="polite" className="text-[12px] font-medium">
                                {status?.ok && (
                                  <span className="inline-flex items-center gap-1 text-cs-text-primary">
                                    <Check size={12} aria-hidden="true" />
                                    Copied
                                  </span>
                                )}
                                {status && !status.ok && (
                                  <span className="text-cs-highlight-text">
                                    Could not copy. Select the full hash:{' '}
                                    <code className="select-all break-all font-mono font-normal text-cs-text-primary">{file.sha256}</code>
                                  </span>
                                )}
                              </span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="flex flex-col gap-6">
          <section aria-labelledby={`${id}-meta-h`} className={card}>
            <h2 id={`${id}-meta-h`} className={h2Class}>Run details</h2>
            <dl className="flex flex-col divide-y divide-cs-border-subtle text-[13px]">
              {metadata.map(([term, value]) => (
                <div key={term} className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0">
                  <dt className="text-cs-text-secondary">{term}</dt>
                  <dd className="break-words text-cs-text-primary">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section aria-labelledby={`${id}-policy-h`} className={card}>
            <h2 id={`${id}-policy-h`} className={h2Class}>Policy excerpt</h2>
            {policy ? (
              <>
                <blockquote cite={policy.url} className="border-l-2 border-cs-highlight-default pl-4 text-[15px] text-cs-text-primary">
                  {policy.excerpt}
                </blockquote>
                <p className="text-[12px] text-cs-text-secondary">
                  <a
                    href={policy.url}
                    target="_blank"
                    rel="noreferrer"
                    className={cn('inline-flex items-center gap-1 break-all text-cs-text-primary underline underline-offset-2', focusRing)}
                  >
                    {policy.url}
                    <ExternalLink size={11} aria-hidden="true" />
                    <span className="sr-only"> (opens in a new tab)</span>
                  </a>
                  <br />
                  Captured <time dateTime={policy.capturedAt}>{formatDateTime(policy.capturedAt)}</time>
                </p>
              </>
            ) : (
              <p className="text-[13px] text-cs-text-secondary">No policy snapshot was captured for this flag.</p>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
