import { PLACEHOLDER_ID, placeholderButton } from './placeholderStyles';

export interface ReviewQueueProps {
  auditId: string;
  onBack: () => void;
  onOpenFlag: (flagId: string) => void;
}

/** Placeholder. Agent C implements the body. Do not change the props. */
export default function ReviewQueue({ auditId, onBack, onOpenFlag }: ReviewQueueProps) {
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="text-[22px] font-light tracking-[-0.3px] focus:outline-none">
        Review queue
      </h1>
      <p className="text-sm text-[var(--color-brand-muted)]">Placeholder screen for audit {auditId}.</p>
      <div className="flex gap-2">
        <button type="button" className={placeholderButton} onClick={onBack}>
          Back to audits
        </button>
        <button type="button" className={placeholderButton} onClick={() => onOpenFlag(PLACEHOLDER_ID)}>
          Open flag
        </button>
      </div>
    </section>
  );
}
