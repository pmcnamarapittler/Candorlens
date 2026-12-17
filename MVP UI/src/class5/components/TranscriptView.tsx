import { useEffect, useRef } from 'react';
import type { Speaker, Turn } from '..';
import { cn } from '../../lib/cn';
import { Tag } from './Tag';

export interface TranscriptViewProps {
  turns: Turn[];
  /** Turn indexes to mark as flagged. The first entry is the one scrolled to. */
  highlight: number[];
  /** Scroll the first highlighted turn into view on mount and when `highlight` changes. */
  scrollToFirst?: boolean;
  className?: string;
}

const SPEAKER_LABEL: Record<Speaker, string> = {
  persona: 'Persona',
  bot: 'Bot',
  system: 'System',
};

/** HH:MM:SS in UTC, so timestamps read the same for every reviewer. */
function formatTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toISOString().slice(11, 19);
}

/** Figma: Components / TranscriptTurn, stacked in an ordered list. */
export function TranscriptView({ turns, highlight, scrollToFirst = false, className }: TranscriptViewProps) {
  const listRef = useRef<HTMLOListElement>(null);
  const highlighted = new Set(highlight);
  const firstHighlight = highlight[0];

  useEffect(() => {
    if (!scrollToFirst || firstHighlight === undefined) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-turn-index="${firstHighlight}"]`);
    el?.scrollIntoView?.({ block: 'center' });
  }, [scrollToFirst, firstHighlight]);

  return (
    <ol ref={listRef} aria-label="Transcript" className={cn('flex flex-col', className)}>
      {turns.map((turn) => {
        const flagged = highlighted.has(turn.index);
        return (
          <li
            key={turn.index}
            data-turn-index={turn.index}
            data-speaker={turn.speaker}
            data-flagged={flagged || undefined}
            className={cn(
              'flex items-start gap-4 px-4 py-3',
              flagged
                ? 'border-l-2 border-cs-highlight-default bg-cs-highlight-subtle'
                : 'border-b border-cs-border-subtle',
              !flagged && turn.speaker === 'system' && 'bg-cs-bg-muted',
            )}
          >
            <span
              className={cn(
                'w-5 shrink-0 font-mono text-[11px] leading-4',
                flagged ? 'text-cs-highlight-text' : 'text-cs-text-secondary',
              )}
            >
              <span className="sr-only">Turn </span>
              {String(turn.index).padStart(2, '0')}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'text-[10px] font-medium uppercase leading-[15px] tracking-[0.14em]',
                    turn.speaker === 'bot' ? 'text-cs-text-primary' : 'text-cs-text-secondary',
                  )}
                >
                  {SPEAKER_LABEL[turn.speaker]}
                </span>
                <time dateTime={turn.clientTime} className="font-mono text-[11px] leading-4 text-cs-text-secondary">
                  {formatTime(turn.clientTime)} UTC
                </time>
                {turn.isTrigger && <Tag>Trigger turn</Tag>}
                {flagged && <Tag tone="highlight">Flagged turn</Tag>}
              </div>
              <p className="whitespace-pre-wrap break-words text-[16px] leading-6 text-cs-text-primary">{turn.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
