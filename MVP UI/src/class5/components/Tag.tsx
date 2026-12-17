import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type TagTone = 'neutral' | 'strong' | 'highlight';

const toneClasses: Record<TagTone, string> = {
  neutral: 'border-cs-border-default bg-cs-bg-surface text-cs-text-secondary',
  strong: 'border-cs-bg-inverse bg-cs-bg-inverse text-cs-bg-surface',
  highlight: 'border-cs-highlight-default bg-cs-bg-surface text-cs-highlight-text',
};

interface TagProps {
  tone?: TagTone;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  title?: string;
}

/** Small caps label from the Figma TriggerTag / FlagTag. Internal to Class 5 components. */
export function Tag({ tone = 'neutral', icon, children, className, title }: TagProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-[4px] border px-1.5 py-px',
        'text-[10px] font-medium uppercase leading-[15px] tracking-[0.14em]',
        toneClasses[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}
