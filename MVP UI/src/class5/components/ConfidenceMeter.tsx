import { cn } from '../../lib/cn';

export interface ConfidenceMeterProps {
  /** 0 to 1. Values outside the range are clamped. */
  value: number;
  className?: string;
}

/** Figma: Components / ConfidenceMeter. The number is always visible; the bar is a quick read. */
export function ConfidenceMeter({ value, className }: ConfidenceMeterProps) {
  const clamped = Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;
  const text = clamped.toFixed(2);

  return (
    <span
      role="meter"
      aria-label="Confidence"
      aria-valuemin={0}
      aria-valuemax={1}
      aria-valuenow={clamped}
      aria-valuetext={text}
      className={cn('inline-flex items-center gap-2', className)}
    >
      <span className="font-mono text-[11px] leading-4 text-cs-text-primary">{text}</span>
      <span
        aria-hidden="true"
        className="relative h-1 w-16 shrink-0 overflow-hidden rounded-[2px] border-[0.5px] border-cs-border-subtle bg-cs-bg-muted"
      >
        <span
          data-testid="confidence-fill"
          className="absolute inset-y-0 left-0 bg-cs-bg-inverse"
          style={{ width: `${clamped * 100}%` }}
        />
      </span>
    </span>
  );
}
