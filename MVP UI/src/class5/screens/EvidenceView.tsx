import { placeholderButton } from './placeholderStyles';

export interface EvidenceViewProps {
  flagId: string;
  onBack: () => void;
}

/** Placeholder. Agent D implements the body. Do not change the props. */
export default function EvidenceView({ flagId, onBack }: EvidenceViewProps) {
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="text-[22px] font-light tracking-[-0.3px] focus:outline-none">
        Evidence view
      </h1>
      <p className="text-sm text-[var(--color-brand-muted)]">Placeholder screen for flag {flagId}.</p>
      <button type="button" className={placeholderButton} onClick={onBack}>
        Back to flag
      </button>
    </section>
  );
}
