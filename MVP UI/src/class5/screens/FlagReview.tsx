import { placeholderButton } from './placeholderStyles';

export interface FlagReviewProps {
  flagId: string;
  auditId: string;
  onBack: () => void;
  onOpenEvidence: (flagId: string) => void;
  onNavigateFlag: (flagId: string) => void;
}

/** Placeholder. Agent C implements the body. Do not change the props. */
export default function FlagReview({ flagId, auditId, onBack, onOpenEvidence }: FlagReviewProps) {
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="text-[22px] font-light tracking-[-0.3px] focus:outline-none">
        Flag review
      </h1>
      <p className="text-sm text-[var(--color-brand-muted)]">
        Placeholder screen for flag {flagId} in audit {auditId}.
      </p>
      <div className="flex gap-2">
        <button type="button" className={placeholderButton} onClick={onBack}>
          Back to queue
        </button>
        <button type="button" className={placeholderButton} onClick={() => onOpenEvidence(flagId)}>
          Open evidence
        </button>
      </div>
    </section>
  );
}
