import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface EmptyStateProps {
  title: string;
  description?: string;
  /** Optional call to action, such as a "New audit" button. */
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center gap-2 rounded-[4px] border border-dashed border-cs-border-default px-6 py-12 text-center',
        className,
      )}
    >
      <Inbox size={20} aria-hidden="true" className="text-cs-text-secondary" />
      <p className="text-[14px] font-medium text-cs-text-primary">{title}</p>
      {description && <p className="max-w-md text-[13px] text-cs-text-secondary">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
