import { PLACEHOLDER_ID, placeholderButton } from './placeholderStyles';

export interface AuditListProps {
  onNewAudit: () => void;
  onOpenAudit: (auditId: string) => void;
}

/** Placeholder. Agent D implements the body. Do not change the props. */
export default function AuditList({ onNewAudit, onOpenAudit }: AuditListProps) {
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="text-[22px] font-light tracking-[-0.3px] focus:outline-none">
        Audit list
      </h1>
      <p className="text-sm text-[var(--color-brand-muted)]">Placeholder screen.</p>
      <div className="flex gap-2">
        <button type="button" className={placeholderButton} onClick={onNewAudit}>
          New audit
        </button>
        <button type="button" className={placeholderButton} onClick={() => onOpenAudit(PLACEHOLDER_ID)}>
          Open audit
        </button>
      </div>
    </section>
  );
}
