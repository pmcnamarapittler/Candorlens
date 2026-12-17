import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { class5Api } from '..';
import type { Audit, AuditStatus, Flag, PatternCode, PatternDefinition, ReviewDecision } from '..';
import { cn } from '../../lib/cn';
import {
  ConfidenceMeter,
  DecisionBadge,
  EmptyState,
  ErrorState,
  LoadingState,
  PatternChip,
  SourceBadge,
} from '../components';

export interface ReviewQueueProps {
  auditId: string;
  onBack: () => void;
  onOpenFlag: (flagId: string) => void;
}

type Load<T> = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; data: T };

type DecisionFilter = ReviewDecision | 'all';
type PatternFilter = PatternCode | 'all';
type SortOrder = 'desc' | 'asc';

const STATUS_LABEL: Record<AuditStatus, string> = {
  draft: 'Draft',
  queued: 'Queued',
  running: 'Running',
  judging: 'Judging',
  in_review: 'In review',
  complete: 'Complete',
  failed: 'Failed',
};

const DECISION_OPTIONS: { value: DecisionFilter; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'relabeled', label: 'Relabeled' },
  { value: 'all', label: 'All decisions' },
];

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';
const selectClass = cn(
  'h-8 rounded-[8px] border border-cs-border-default bg-cs-bg-surface px-2 text-[14px] text-cs-text-primary',
  focusRing,
);
const headerCell = 'px-4 py-2.5 text-left text-[10px] font-medium uppercase leading-[15px] tracking-[0.14em] text-cs-text-secondary';

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : 'Unknown error');

/** Review queue for one audit: header counts, filters and a sortable table of flags. */
export default function ReviewQueue({ auditId, onBack, onOpenFlag }: ReviewQueueProps) {
  const [meta, setMeta] = useState<Load<{ audit: Audit; patterns: PatternDefinition[] }>>({ state: 'loading' });
  const [flags, setFlags] = useState<Load<Flag[]>>({ state: 'loading' });
  const [decision, setDecision] = useState<DecisionFilter>('pending');
  const [pattern, setPattern] = useState<PatternFilter>('all');
  const [sort, setSort] = useState<SortOrder>('desc');
  const [metaAttempt, setMetaAttempt] = useState(0);
  const [flagsAttempt, setFlagsAttempt] = useState(0);
  const ids = useId();

  useEffect(() => {
    let active = true;
    setMeta({ state: 'loading' });
    Promise.all([class5Api.getAudit(auditId), class5Api.listPatterns()])
      .then(([audit, patterns]) => active && setMeta({ state: 'ready', data: { audit, patterns } }))
      .catch((error: unknown) => active && setMeta({ state: 'error', message: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [auditId, metaAttempt]);

  useEffect(() => {
    let active = true;
    setFlags({ state: 'loading' });
    class5Api
      .listFlags({
        auditId,
        decision: decision === 'all' ? undefined : decision,
        pattern: pattern === 'all' ? undefined : pattern,
      })
      .then((data) => active && setFlags({ state: 'ready', data }))
      .catch((error: unknown) => active && setFlags({ state: 'error', message: errorMessage(error) }));
    return () => {
      active = false;
    };
  }, [auditId, decision, pattern, flagsAttempt]);

  const patterns = meta.state === 'ready' ? meta.data.patterns : [];
  const patternName = useCallback(
    (code: PatternCode) => patterns.find((p) => p.code === code)?.name ?? code,
    [patterns],
  );

  const sorted = useMemo(() => {
    if (flags.state !== 'ready') return [];
    return [...flags.data].sort((a, b) =>
      sort === 'desc' ? b.confidence - a.confidence || a.id.localeCompare(b.id) : a.confidence - b.confidence || a.id.localeCompare(b.id),
    );
  }, [flags, sort]);

  const audit = meta.state === 'ready' ? meta.data.audit : undefined;
  const filtered = decision !== 'all' || pattern !== 'all';

  return (
    <section className="flex flex-col gap-6 text-cs-text-primary">
      <header className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-[12px] leading-[17px] text-cs-text-secondary">
            <li>
              <button type="button" onClick={onBack} className={cn('rounded-[2px] underline-offset-2 hover:underline', focusRing)}>
                Chatbot audits
              </button>
            </li>
            <li aria-hidden="true">/</li>
            <li aria-current="page">{audit?.target.name ?? 'Review queue'}</li>
          </ol>
        </nav>
        <h1 tabIndex={-1} className="text-[32px] font-light leading-tight focus:outline-none">
          {audit ? `Review queue: ${audit.target.name}` : 'Review queue'}
        </h1>
        {meta.state === 'loading' && <LoadingState label="Loading audit" className="justify-start py-2" />}
        {meta.state === 'error' && (
          <ErrorState
            title="Could not load this audit"
            message={meta.message}
            onRetry={() => setMetaAttempt((n) => n + 1)}
          />
        )}
        {audit && (
          <dl className="flex flex-wrap items-center gap-x-6 gap-y-1 text-[14px] leading-5">
            <div className="flex gap-1.5">
              <dt className="text-cs-text-secondary">Status</dt>
              <dd>{STATUS_LABEL[audit.status]}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-cs-text-secondary">Pending</dt>
              <dd className="font-mono">{audit.flagCounts.pending}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-cs-text-secondary">Confirmed</dt>
              <dd className="font-mono">{audit.flagCounts.confirmed}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-cs-text-secondary">Rejected</dt>
              <dd className="font-mono">{audit.flagCounts.rejected}</dd>
            </div>
          </dl>
        )}
      </header>

      <div role="group" aria-label="Filter and sort flags" className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-decision`} className="text-[12px] font-medium leading-4">
            Decision
          </label>
          <select
            id={`${ids}-decision`}
            value={decision}
            onChange={(e) => setDecision(e.target.value as DecisionFilter)}
            className={selectClass}
          >
            {DECISION_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-pattern`} className="text-[12px] font-medium leading-4">
            Pattern
          </label>
          <select
            id={`${ids}-pattern`}
            value={pattern}
            onChange={(e) => setPattern(e.target.value as PatternFilter)}
            className={selectClass}
          >
            <option value="all">All patterns</option>
            {patterns.map((p) => (
              <option key={p.code} value={p.code}>
                {`${p.code} ${p.name}`}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${ids}-sort`} className="text-[12px] font-medium leading-4">
            Sort by confidence
          </label>
          <select
            id={`${ids}-sort`}
            value={sort}
            onChange={(e) => setSort(e.target.value as SortOrder)}
            className={selectClass}
          >
            <option value="desc">Highest first</option>
            <option value="asc">Lowest first</option>
          </select>
        </div>
      </div>

      {flags.state === 'loading' && <LoadingState label="Loading flags" />}
      {flags.state === 'error' && (
        <ErrorState title="Could not load flags" message={flags.message} onRetry={() => setFlagsAttempt((n) => n + 1)} />
      )}
      {flags.state === 'ready' && sorted.length === 0 && (
        <EmptyState
          title={filtered ? 'No flags match these filters' : 'No flags in this audit yet'}
          description={
            filtered
              ? 'Change the decision or pattern filter to see other flags.'
              : 'Flags show up here once runs are judged.'
          }
          action={
            filtered ? (
              <button
                type="button"
                onClick={() => {
                  setDecision('all');
                  setPattern('all');
                }}
                className={cn(
                  'inline-flex h-8 items-center rounded-full border border-cs-border-default bg-cs-bg-surface px-3 text-[14px] hover:bg-cs-bg-muted',
                  focusRing,
                )}
              >
                Show all flags
              </button>
            ) : undefined
          }
        />
      )}
      {flags.state === 'ready' && sorted.length > 0 && (
        <div className="overflow-x-auto rounded-[12px] border border-cs-border-subtle bg-cs-bg-surface">
          <table className="w-full border-collapse">
            <caption className="sr-only">
              {`Flags, sorted by confidence, ${sort === 'desc' ? 'highest' : 'lowest'} first. Select a row to review it.`}
            </caption>
            <thead>
              <tr className="border-b border-cs-border-subtle">
                <th scope="col" className={headerCell}>
                  Pattern
                </th>
                <th scope="col" className={headerCell}>
                  Source
                </th>
                <th scope="col" className={headerCell} aria-sort={sort === 'desc' ? 'descending' : 'ascending'}>
                  Confidence
                </th>
                <th scope="col" className={headerCell}>
                  Reproduced
                </th>
                <th scope="col" className={headerCell}>
                  Decision
                </th>
                <th scope="col" className={headerCell}>
                  <span className="sr-only">Open</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((flag) => (
                <tr
                  key={flag.id}
                  data-flag-id={flag.id}
                  className="relative border-b border-cs-border-subtle last:border-b-0 hover:bg-cs-bg-muted"
                >
                  <td className="px-4 py-3">
                    {/* The button stretches over the whole row, so the row is one tab stop and Enter opens it. */}
                    <button
                      type="button"
                      onClick={() => onOpenFlag(flag.id)}
                      className={cn(
                        'text-left after:absolute after:inset-0 after:content-[""]',
                        'focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-cs-text-primary',
                      )}
                    >
                      <PatternChip code={flag.pattern} name={patternName(flag.pattern)} />
                      <span className="sr-only">{`, confidence ${flag.confidence.toFixed(2)}, ${flag.decision}. Open flag`}</span>
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <SourceBadge source={flag.source} />
                  </td>
                  <td className="px-4 py-3">
                    <ConfidenceMeter value={flag.confidence} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] leading-4">
                    {`${flag.reproducedRuns} of ${flag.totalRuns}`}
                  </td>
                  <td className="px-4 py-3">
                    <DecisionBadge decision={flag.decision} relabeledTo={flag.relabeledTo} />
                  </td>
                  <td className="px-4 py-3 text-cs-text-secondary">
                    <ChevronRight size={16} aria-hidden="true" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
