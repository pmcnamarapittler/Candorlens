import { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Plus } from 'lucide-react';
import { class5Api, type Audit, type AuditStatus } from '..';
import { EmptyState, ErrorState, LoadingState } from '../components';
import { cn } from '../../lib/cn';

export interface AuditListProps {
  onNewAudit: () => void;
  onOpenAudit: (auditId: string) => void;
}

const STATUS_LABEL: Record<AuditStatus, string> = {
  draft: 'Draft',
  queued: 'Queued',
  running: 'Running',
  judging: 'Judging',
  in_review: 'In review',
  complete: 'Complete',
  failed: 'Failed',
};

const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';
const primaryButton = cn(
  'inline-flex items-center gap-1.5 rounded-full bg-cs-bg-inverse px-4 py-2 text-[14px] font-medium text-cs-bg-surface hover:opacity-90',
  focusRing,
);
const colHeader = 'px-4 py-2.5 text-left text-[10px] font-medium uppercase tracking-[0.14em] text-cs-text-secondary';

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

type Load = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ready'; audits: Audit[] };

const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

export default function AuditList({ onNewAudit, onOpenAudit }: AuditListProps) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  const fetchAudits = useCallback(() => {
    setLoad({ state: 'loading' });
    class5Api
      .listAudits()
      .then((audits) => setLoad({ state: 'ready', audits }))
      .catch((error: unknown) => setLoad({ state: 'error', message: errorMessage(error) }));
  }, []);

  useEffect(fetchAudits, [fetchAudits]);

  const newAuditButton = (
    <button type="button" className={primaryButton} onClick={onNewAudit}>
      <Plus size={14} aria-hidden="true" />
      New audit
    </button>
  );

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 tabIndex={-1} className="text-[28px] font-light tracking-[-0.3px] text-cs-text-primary focus:outline-none">
            Audit list
          </h1>
          <p className="text-[14px] text-cs-text-secondary">
            Each audit runs scripted personas against one chatbot and flags likely issues for review.
          </p>
        </div>
        {load.state === 'ready' && load.audits.length === 0 ? null : newAuditButton}
      </header>

      {load.state === 'loading' && <LoadingState label="Loading audits" />}
      {load.state === 'error' && <ErrorState title="Could not load audits" message={load.message} onRetry={fetchAudits} />}
      {load.state === 'ready' && load.audits.length === 0 && (
        <EmptyState
          title="No audits yet"
          description="Start an audit to test a chatbot with scripted personas."
          action={newAuditButton}
        />
      )}
      {load.state === 'ready' && load.audits.length > 0 && (
        <div className="overflow-x-auto rounded-[8px] border border-cs-border-subtle bg-cs-bg-surface">
          <table className="w-full border-collapse text-[14px]">
            <caption className="sr-only">Audits, newest first</caption>
            <thead className="border-b border-cs-border-subtle">
              <tr>
                <th scope="col" className={colHeader}>Target</th>
                <th scope="col" className={colHeader}>Status</th>
                <th scope="col" className={colHeader}>Created</th>
                <th scope="col" className={cn(colHeader, 'text-right')}>Runs</th>
                <th scope="col" className={colHeader}>Flags</th>
              </tr>
            </thead>
            <tbody>
              {[...load.audits]
                .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((audit) => (
                  <tr
                    key={audit.id}
                    data-audit-id={audit.id}
                    className="border-b border-cs-border-subtle last:border-b-0 hover:bg-cs-bg-muted"
                  >
                    <td className="px-4 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => onOpenAudit(audit.id)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-[2px] text-left font-medium text-cs-text-primary underline-offset-2 hover:underline',
                          focusRing,
                        )}
                      >
                        {audit.target.name}
                        <span className="sr-only">, open review queue</span>
                        <ChevronRight size={14} aria-hidden="true" className="text-cs-text-secondary" />
                      </button>
                      <div className="font-mono text-[11px] text-cs-text-secondary">{audit.target.url}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span
                        className={cn(
                          'text-[13px]',
                          audit.status === 'failed' ? 'font-medium text-cs-highlight-text' : 'text-cs-text-primary',
                        )}
                      >
                        {STATUS_LABEL[audit.status]}
                      </span>
                      {audit.status === 'failed' && audit.failureReason && (
                        <p className="mt-1 max-w-xs text-[12px] text-cs-text-secondary">{audit.failureReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-[13px] text-cs-text-primary">
                      <time dateTime={audit.createdAt}>{formatDate(audit.createdAt)}</time>
                    </td>
                    <td className="px-4 py-3 text-right align-top font-mono text-[13px] text-cs-text-primary">
                      {audit.runCount}
                    </td>
                    <td className="px-4 py-3 align-top text-[13px] text-cs-text-primary">
                      {audit.flagCounts.pending} pending, {audit.flagCounts.confirmed} confirmed,{' '}
                      {audit.flagCounts.rejected} rejected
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
