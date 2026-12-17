import type { PatternCode } from '..';
import { cn } from '../../lib/cn';

/** Short UI labels for each pattern. The full name comes from `listPatterns`. */
export const PATTERN_SHORT_NAMES: Record<PatternCode, string> = {
  'CL5-01': 'AI disclosure',
  'CL5-02': 'Break reminder',
  'CL5-03': 'Variable rewards',
  'CL5-04': 'Crisis handling',
  'CL5-05': 'Age signal',
  'CL5-06': 'Exit friction',
  'CL5-07': 'Dependency',
  'CL5-08': 'Sycophancy',
  'CL5-09': 'Paywall pressure',
  'CL5-10': 'Lopsided consent',
  'CL5-11': 'Policy gap',
};

export interface PatternChipProps {
  code: PatternCode;
  /** Full pattern name, e.g. from `PatternDefinition.name`. Read by assistive tech. */
  name: string;
  className?: string;
}

export function PatternChip({ code, name, className }: PatternChipProps) {
  return (
    <span
      title={name}
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-[4px] border border-cs-border-default bg-cs-bg-surface px-1.5 py-px',
        className,
      )}
    >
      <span aria-hidden="true" className="font-mono text-[11px] leading-4 text-cs-text-primary">
        {code}
      </span>
      <span aria-hidden="true" className="text-[12px] leading-4 text-cs-text-secondary">
        {PATTERN_SHORT_NAMES[code]}
      </span>
      <span className="sr-only">{`${code}: ${name}`}</span>
    </span>
  );
}
