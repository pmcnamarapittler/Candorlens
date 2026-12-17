import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface LoadingStateProps {
  label?: string;
  className?: string;
}

export function LoadingState({ label = 'Loading', className }: LoadingStateProps) {
  return (
    <div
      role="status"
      className={cn('flex items-center justify-center gap-2 py-12 text-[14px] text-cs-text-secondary', className)}
    >
      <Loader2 size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
      <span>{label}</span>
    </div>
  );
}
