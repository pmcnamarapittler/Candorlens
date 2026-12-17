import { ArrowRightLeft, Check, Clock, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PatternCode, ReviewDecision } from '..';
import { Tag, type TagTone } from './Tag';

const DECISIONS: Record<ReviewDecision, { label: string; icon: LucideIcon; tone: TagTone }> = {
  pending: { label: 'Pending', icon: Clock, tone: 'neutral' },
  confirmed: { label: 'Confirmed', icon: Check, tone: 'strong' },
  rejected: { label: 'Rejected', icon: X, tone: 'neutral' },
  relabeled: { label: 'Relabeled', icon: ArrowRightLeft, tone: 'highlight' },
};

export interface DecisionBadgeProps {
  decision: ReviewDecision;
  /** Shown after the label when the decision is `relabeled`. */
  relabeledTo?: PatternCode;
  className?: string;
}

/** Review decision as text plus icon, never color alone. */
export function DecisionBadge({ decision, relabeledTo, className }: DecisionBadgeProps) {
  const { label, icon: Icon, tone } = DECISIONS[decision];
  const text = decision === 'relabeled' && relabeledTo ? `${label} to ${relabeledTo}` : label;
  return (
    <Tag tone={tone} className={className} icon={<Icon size={11} strokeWidth={2.25} aria-hidden="true" />}>
      {text}
    </Tag>
  );
}
