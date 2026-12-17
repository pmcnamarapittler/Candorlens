import { Bot, ListChecks, ScanSearch } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { FlagSource } from '..';
import { Tag } from './Tag';

const SOURCES: Record<FlagSource, { label: string; icon: LucideIcon }> = {
  rules: { label: 'Rules', icon: ListChecks },
  classifier: { label: 'Classifier', icon: ScanSearch },
  llm_judge: { label: 'LLM judge', icon: Bot },
};

export interface SourceBadgeProps {
  source: FlagSource;
  className?: string;
}

/** Which layer raised the flag. */
export function SourceBadge({ source, className }: SourceBadgeProps) {
  const { label, icon: Icon } = SOURCES[source];
  return (
    <Tag className={className} icon={<Icon size={11} strokeWidth={2.25} aria-hidden="true" />}>
      {label}
    </Tag>
  );
}
