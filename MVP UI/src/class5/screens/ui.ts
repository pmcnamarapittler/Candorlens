import type { AuditStatus } from '..';
import { cn } from '../../lib/cn';

/**
 * Styles and helpers shared by the Class 5 screens, so every screen uses the same
 * Figma values (Screens / Flag review) instead of its own copy.
 */

export const focusRing = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary';

/** Page title. Figma: 32 px Inter Light. */
export const pageTitle = 'text-[32px] font-light leading-tight text-cs-text-primary focus:outline-none';

/** Card surface. Figma: 12 px radius, subtle border. Add padding per card. */
export const card = 'rounded-[12px] border border-cs-border-subtle bg-cs-bg-surface';

/** Card heading. Figma: Web/Label M. */
export const cardHeading = 'text-[14px] font-medium leading-5 text-cs-text-primary';

/** Table column header. Figma: Web/Label Caps S. */
export const colHeader =
  'px-4 py-2.5 text-left text-[10px] font-medium uppercase leading-[15px] tracking-[0.14em] text-cs-text-secondary';

/** Text link styled as a quiet back or breadcrumb button. */
export const quietLink = cn('rounded-[2px] underline-offset-2 hover:underline', focusRing);

const buttonBase = cn(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full text-[14px] leading-5',
  'disabled:cursor-not-allowed disabled:opacity-50',
  focusRing,
);
export const primaryButton = cn(buttonBase, 'h-10 px-4 bg-cs-bg-inverse text-cs-bg-surface hover:opacity-90');
export const secondaryButton = cn(
  buttonBase,
  'h-10 px-4 border border-cs-border-default bg-cs-bg-surface text-cs-text-primary hover:bg-cs-bg-muted',
);
/** Figma: Button / Secondary / SM, 32 px high. */
export const smallSecondaryButton = cn(secondaryButton, 'h-8 px-3');

export const AUDIT_STATUS_LABEL: Record<AuditStatus, string> = {
  draft: 'Draft',
  queued: 'Queued',
  running: 'Running',
  judging: 'Judging',
  in_review: 'In review',
  complete: 'Complete',
  failed: 'Failed',
};

export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** "Dec 16, 2026, 20:14 UTC", matching the UTC times in the transcript. */
export function formatDateTimeUtc(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  return `${day}, ${date.toISOString().slice(11, 16)} UTC`;
}
