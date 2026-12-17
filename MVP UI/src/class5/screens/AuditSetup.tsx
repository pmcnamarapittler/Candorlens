import type { Audit } from '..';
import { placeholderButton } from './placeholderStyles';

export interface AuditSetupProps {
  onCancel: () => void;
  onCreated: (audit: Audit) => void;
}

/** Placeholder. Agent D implements the body. Do not change the props. */
export default function AuditSetup({ onCancel }: AuditSetupProps) {
  return (
    <section className="space-y-4">
      <h1 tabIndex={-1} className="text-[22px] font-light tracking-[-0.3px] focus:outline-none">
        Audit setup
      </h1>
      <p className="text-sm text-[var(--color-brand-muted)]">Placeholder screen.</p>
      <button type="button" className={placeholderButton} onClick={onCancel}>
        Cancel
      </button>
    </section>
  );
}
