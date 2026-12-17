import { AlertTriangle, RotateCw } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface ErrorStateProps {
  title?: string;
  /** Detail, usually the error's message. */
  message?: string;
  onRetry: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retryLabel = 'Try again',
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center gap-2 rounded-[4px] border border-cs-highlight-default bg-cs-highlight-subtle px-6 py-10 text-center',
        className,
      )}
    >
      <AlertTriangle size={20} aria-hidden="true" className="text-cs-highlight-text" />
      <p className="text-[14px] font-medium text-cs-highlight-text">{title}</p>
      {message && <p className="max-w-md text-[13px] text-cs-text-primary">{message}</p>}
      <button
        type="button"
        onClick={onRetry}
        className={cn(
          'mt-2 inline-flex items-center gap-1.5 rounded-[4px] border border-cs-border-default bg-cs-bg-surface px-3 py-1.5',
          'text-[13px] font-medium text-cs-text-primary hover:bg-cs-bg-muted',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cs-text-primary',
        )}
      >
        <RotateCw size={13} aria-hidden="true" />
        {retryLabel}
      </button>
    </div>
  );
}
