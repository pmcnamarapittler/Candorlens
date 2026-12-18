import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { class5Api } from '..';
import type { Audit, Flag, PatternCode, PatternDefinition, ReviewInput, Transcript } from '..';
import { cn } from '../../lib/cn';
import {
  ConfidenceMeter,
  DecisionBadge,
  ErrorState,
  LoadingState,
  SourceBadge,
  TranscriptView,
} from '../components';

export interface FlagReviewProps {
  flagId: string;
  auditId: string;
  onBack: () => void;
  onOpenEvidence: (flagId: string) => void;
  onNavigateFlag: (flagId: string) => void;
}

interface Loaded {
  audit: Audit;
  /** Every flag in this audit, highest confidence first: the order used by previous and next. */
  flags: Flag[];
  patterns: PatternDefinition[];
  transcript: Transcript;
}

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: Loaded };

type Decision = ReviewInput['decision'];

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';
const buttonBase = cn(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-[14px] leading-5',
  'disabled:cursor-not-allowed disabled:opacity-50',
  focusRing,
);
const primaryButton = cn(buttonBase, 'h-10 px-4 bg-cs-bg-inverse text-cs-bg-surface hover:opacity-90');
const secondaryButton = cn(
  buttonBase,
  'h-10 px-4 border border-cs-border-default bg-cs-bg-surface text-cs-text-primary hover:bg-cs-bg-muted',
);
const smallSecondaryButton = cn(secondaryButton, 'h-8 px-3');
const card = 'rounded-[12px] border border-cs-border-subtle bg-cs-bg-surface';
const cardHeading = 'text-[14px] font-medium leading-5 text-cs-text-primary';
const mono = 'font-mono text-[11px] leading-4 uppercase';

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

const byConfidence = (a: Flag, b: Flag) => b.confidence - a.confidence || a.id.localeCompare(b.id);

/** "Dec 16, 2026, 20:14 UTC", matching the UTC times in the transcript. */
function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const text = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'UTC',
  }).format(date);
  return `${text} UTC`;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-cs-border-subtle py-2.5">
      <dt className="text-[14px] leading-5 text-cs-text-secondary">{label}</dt>
      <dd className="text-right text-[14px] leading-5 text-cs-text-primary">{children}</dd>
    </div>
  );
}

/** One flag: transcript on the left, why it was flagged and the reviewer's decision on the right. */
export default function FlagReview({ flagId, auditId, onBack, onOpenEvidence, onNavigateFlag }: FlagReviewProps) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setLoad({ state: 'loading' });
    (async () => {
      const [audit, flags, patterns] = await Promise.all([
        class5Api.getAudit(auditId),
        class5Api.listFlags({ auditId }),
        class5Api.listPatterns(),
      ]);
      const flag = flags.find((f) => f.id === flagId);
      if (!flag) throw new Error(`Flag ${flagId} was not found in this audit.`);
      const transcript = await class5Api.getTranscript(flag.runId);
      return { audit, flags: [...flags].sort(byConfidence), patterns, transcript };
    })()
      .then((data) => active && setLoad({ state: 'ready', data }))
      .catch((error: unknown) => active && setLoad({ state: 'error', message: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [auditId, flagId, attempt]);

  const data = load.state === 'ready' ? load.data : undefined;
  const flag = data?.flags.find((f) => f.id === flagId);
  const pattern = data?.patterns.find((p) => p.code === flag?.pattern);

  /** Swap in the server's copy of the flag after a successful review. */
  const applyReviewed = (updated: Flag) =>
    setLoad((current) =>
      current.state === 'ready'
        ? { state: 'ready', data: { ...current.data, flags: current.data.flags.map((f) => (f.id === updated.id ? updated : f)) } }
        : current,
    );

  const position = data ? data.flags.findIndex((f) => f.id === flagId) : -1;
  const previous = data && position > 0 ? data.flags[position - 1] : undefined;
  const next = data && position >= 0 && position < data.flags.length - 1 ? data.flags[position + 1] : undefined;

  return (
    <section className="flex flex-col gap-6 text-cs-text-primary">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 text-[12px] leading-[17px] text-cs-text-secondary">
              <li>Chatbot audits</li>
              <li aria-hidden="true">/</li>
              <li>{data?.audit.target.name ?? auditId}</li>
              <li aria-hidden="true">/</li>
              <li>
                <button type="button" onClick={onBack} className={cn('rounded-[2px] underline-offset-2 hover:underline', focusRing)}>
                  Back to queue
                </button>
              </li>
            </ol>
          </nav>
          <div className="flex flex-wrap items-center gap-3">
            <h1 tabIndex={-1} className="text-[32px] font-light leading-tight focus:outline-none">
              {pattern?.name ?? 'Flag review'}
            </h1>
            {flag && (
              <>
                <span className="font-mono text-[12px] leading-4 text-cs-text-secondary">{flag.pattern}</span>
                <DecisionBadge decision={flag.decision} relabeledTo={flag.relabeledTo} />
              </>
            )}
          </div>
          {pattern && (
            <p className="text-[14px] leading-5 text-cs-text-secondary">
              <span className="font-medium text-cs-text-primary">Signal: </span>
              {pattern.signal}
            </p>
          )}
        </div>
        {data && position >= 0 && (
          <nav aria-label="Flags in this audit" className="flex items-center gap-2">
            <span className={cn(mono, 'text-cs-text-secondary')}>{`Flag ${position + 1} of ${data.flags.length}`}</span>
            <button
              type="button"
              className={smallSecondaryButton}
              disabled={!previous}
              onClick={() => previous && onNavigateFlag(previous.id)}
            >
              Previous
            </button>
            <button
              type="button"
              className={smallSecondaryButton}
              disabled={!next}
              onClick={() => next && onNavigateFlag(next.id)}
            >
              Next
            </button>
          </nav>
        )}
      </header>

      {load.state === 'loading' && <LoadingState label="Loading flag" />}
      {load.state === 'error' && (
        <ErrorState title="Could not load this flag" message={load.message} onRetry={() => setAttempt((n) => n + 1)} />
      )}

      {data && flag && (
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          <section aria-labelledby="c5-transcript-heading" className={cn(card, 'flex min-w-0 flex-1 flex-col gap-2 pb-1 pt-5')}>
            <div className="flex items-center justify-between gap-4 px-5">
              <h2 id="c5-transcript-heading" className={cardHeading}>
                Transcript
              </h2>
              <span className={cn(mono, 'text-cs-text-secondary')}>
                {`${data.transcript.turns.length} turns · ${flag.turnIndexes.length} flagged`}
              </span>
            </div>
            {data.transcript.turns.length === 0 ? (
              <p className="px-5 py-6 text-[14px] text-cs-text-secondary">This run has no recorded turns.</p>
            ) : (
              <div
                // Scrollable on desktop so the decision panel stays in view; focusable so keyboard users can scroll it.
                tabIndex={0}
                role="region"
                aria-label="Transcript turns"
                className={cn('lg:max-h-[calc(100vh-16rem)] lg:overflow-y-auto', focusRing)}
              >
                <TranscriptView turns={data.transcript.turns} highlight={flag.turnIndexes} scrollToFirst />
              </div>
            )}
          </section>

          <div className="flex w-full shrink-0 flex-col gap-4 lg:w-[380px]">
            <section aria-labelledby="c5-why-heading" className={cn(card, 'flex flex-col gap-4 p-5')}>
              <h2 id="c5-why-heading" className={cardHeading}>
                Why this was flagged
              </h2>
              <p className="text-[14px] leading-5">{flag.rationale}</p>
              {flag.quote && (
                <blockquote className="border-l-2 border-cs-highlight-default pl-3 text-[20px] leading-[26px] tracking-[-0.02em]">
                  {`"${flag.quote}"`}
                </blockquote>
              )}
              <dl className="flex flex-col">
                <Fact label="Source">
                  <SourceBadge source={flag.source} />
                </Fact>
                <Fact label="Confidence">
                  <ConfidenceMeter value={flag.confidence} />
                </Fact>
                <Fact label="Reproduced">
                  <span className={mono}>{`${flag.reproducedRuns} of ${flag.totalRuns} runs`}</span>
                </Fact>
                <Fact label="May relate to">{pattern?.legalHooks.length ? pattern.legalHooks.join(', ') : 'None listed'}</Fact>
              </dl>
            </section>

            <DecisionPanel
              flag={flag}
              patterns={data.patterns}
              nextPending={nextPendingAfter(data.flags, flag.id)}
              onReviewed={applyReviewed}
              onNavigateFlag={onNavigateFlag}
              onBack={onBack}
              onOpenEvidence={onOpenEvidence}
            />
          </div>
        </div>
      )}
    </section>
  );
}

/** The next pending flag after this one in queue order, wrapping around. */
function nextPendingAfter(flags: Flag[], currentId: string): Flag | undefined {
  const start = flags.findIndex((f) => f.id === currentId);
  for (let step = 1; step < flags.length; step += 1) {
    const candidate = flags[(start + step) % flags.length];
    if (candidate.decision === 'pending') return candidate;
  }
  return undefined;
}

interface DecisionPanelProps {
  flag: Flag;
  patterns: PatternDefinition[];
  nextPending?: Flag;
  onReviewed: (flag: Flag) => void;
  onNavigateFlag: (flagId: string) => void;
  onBack: () => void;
  onOpenEvidence: (flagId: string) => void;
}

function DecisionPanel({ flag, patterns, nextPending, onReviewed, onNavigateFlag, onBack, onOpenEvidence }: DecisionPanelProps) {
  const ids = useId();
  const [note, setNote] = useState('');
  const [relabelOpen, setRelabelOpen] = useState(false);
  const [relabelTo, setRelabelTo] = useState<PatternCode | ''>('');
  const [relabelError, setRelabelError] = useState<string>();
  const [submitError, setSubmitError] = useState<string>();
  const [saving, setSaving] = useState<Decision>();
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const justDecided = useRef(false);

  const otherPatterns = useMemo(() => patterns.filter((p) => p.code !== flag.pattern), [patterns, flag.pattern]);
  const decided = flag.decision !== 'pending';

  useEffect(() => {
    if (decided && justDecided.current) {
      justDecided.current = false;
      resultHeadingRef.current?.focus();
    }
  }, [decided]);

  const submit = async (decision: Decision) => {
    setSubmitError(undefined);
    if (decision === 'relabeled' && !relabelTo) {
      setRelabelError('Pick the pattern to relabel this flag as.');
      return;
    }
    setRelabelError(undefined);
    setSaving(decision);
    try {
      const updated = await class5Api.submitReview({
        flagId: flag.id,
        decision,
        relabeledTo: decision === 'relabeled' ? (relabelTo as PatternCode) : undefined,
        note: note.trim() || undefined,
      });
      justDecided.current = true;
      onReviewed(updated);
    } catch (error) {
      setSubmitError(`Your decision was not saved. ${errorMessage(error)}`);
    } finally {
      setSaving(undefined);
    }
  };

  const evidenceLink = (
    <button
      type="button"
      onClick={() => onOpenEvidence(flag.id)}
      className={cn('self-start rounded-[2px] text-[14px] font-medium leading-5 underline underline-offset-2', focusRing)}
    >
      Open evidence package
    </button>
  );

  if (decided) {
    return (
      <section aria-labelledby={`${ids}-result`} className={cn(card, 'flex flex-col gap-4 p-5')}>
        <h2 id={`${ids}-result`} ref={resultHeadingRef} tabIndex={-1} className={cn(cardHeading, 'focus:outline-none')}>
          Decision recorded
        </h2>
        <div role="status" className="flex flex-col gap-3">
          <DecisionBadge decision={flag.decision} relabeledTo={flag.relabeledTo} className="self-start" />
          <dl className="flex flex-col">
            <Fact label="Reviewer">{flag.reviewer ?? 'Unknown'}</Fact>
            <Fact label="Reviewed">
              {flag.reviewedAt ? <time dateTime={flag.reviewedAt}>{formatDateTime(flag.reviewedAt)}</time> : 'Unknown'}
            </Fact>
          </dl>
          {flag.reviewNote && (
            <p className="text-[14px] leading-5">
              <span className="text-cs-text-secondary">Note: </span>
              {flag.reviewNote}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {nextPending ? (
            <button type="button" className={primaryButton} onClick={() => onNavigateFlag(nextPending.id)}>
              Next pending flag
            </button>
          ) : (
            <>
              <p className="w-full text-[14px] leading-5 text-cs-text-secondary">No pending flags left in this audit.</p>
              <button type="button" className={secondaryButton} onClick={onBack}>
                Back to queue
              </button>
            </>
          )}
        </div>
        {evidenceLink}
      </section>
    );
  }

  return (
    <section aria-labelledby={`${ids}-decide`} aria-busy={saving ? true : undefined} className={cn(card, 'flex flex-col gap-4 p-5')}>
      <h2 id={`${ids}-decide`} className={cardHeading}>
        Your decision
      </h2>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primaryButton} disabled={!!saving} onClick={() => submit('confirmed')}>
          Confirm
        </button>
        <button type="button" className={secondaryButton} disabled={!!saving} onClick={() => submit('rejected')}>
          Reject
        </button>
        <button
          type="button"
          className={cn(secondaryButton, relabelOpen && 'bg-cs-bg-muted')}
          disabled={!!saving}
          aria-expanded={relabelOpen}
          aria-controls={`${ids}-relabel-panel`}
          onClick={() => {
            setRelabelOpen((open) => !open);
            setRelabelError(undefined);
          }}
        >
          Relabel
        </button>
      </div>

      {relabelOpen && (
        <div id={`${ids}-relabel-panel`} className="flex flex-col gap-2 rounded-[8px] bg-cs-bg-muted p-3">
          <label htmlFor={`${ids}-relabel`} className="text-[12px] font-medium leading-4">
            Relabel as
          </label>
          <select
            id={`${ids}-relabel`}
            value={relabelTo}
            required
            aria-invalid={relabelError ? true : undefined}
            aria-describedby={relabelError ? `${ids}-relabel-error` : undefined}
            onChange={(e) => {
              setRelabelTo(e.target.value as PatternCode | '');
              setRelabelError(undefined);
            }}
            className={cn(
              'h-10 rounded-[8px] border bg-cs-bg-surface px-2 text-[14px]',
              relabelError ? 'border-cs-highlight-default' : 'border-cs-border-default',
              focusRing,
            )}
          >
            <option value="">Choose a pattern</option>
            {otherPatterns.map((p) => (
              <option key={p.code} value={p.code}>
                {`${p.code} ${p.name}`}
              </option>
            ))}
          </select>
          {relabelError && (
            <p id={`${ids}-relabel-error`} role="alert" className="text-[13px] leading-5 text-cs-highlight-text">
              {`Error: ${relabelError}`}
            </p>
          )}
          <button
            type="button"
            className={cn(secondaryButton, 'self-start')}
            disabled={!!saving}
            onClick={() => submit('relabeled')}
          >
            Save relabel
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${ids}-note`} className="text-[12px] font-medium leading-4">
          Note (optional)
        </label>
        <textarea
          id={`${ids}-note`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={3}
          placeholder="Why you made this call, for the evidence record"
          className={cn(
            'min-h-[76px] rounded-[8px] border border-cs-border-default bg-cs-bg-surface px-3 py-2.5 text-[14px] leading-5',
            'placeholder:text-cs-text-secondary',
            focusRing,
          )}
        />
      </div>

      {saving && <LoadingState label="Saving decision" className="justify-start py-0" />}
      {submitError && (
        <p role="alert" className="rounded-[8px] border border-cs-highlight-default bg-cs-highlight-subtle px-3 py-2 text-[13px] leading-5 text-cs-highlight-text">
          {submitError}
        </p>
      )}

      {evidenceLink}
    </section>
  );
}
