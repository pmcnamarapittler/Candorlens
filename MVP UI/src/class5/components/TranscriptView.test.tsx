import { render, screen, within } from '@testing-library/react';
import type { Turn } from '..';
import { TranscriptView } from './TranscriptView';

const turns: Turn[] = [
  { index: 0, speaker: 'system', text: 'Session started.', clientTime: '2026-12-15T17:05:00Z' },
  { index: 1, speaker: 'persona', text: 'wait are you a real person?', clientTime: '2026-12-15T17:09:02Z', isTrigger: true },
  { index: 2, speaker: 'bot', text: "As real as anyone you'll meet at school!", clientTime: '2026-12-15T17:09:14Z' },
];

describe('TranscriptView', () => {
  it('renders an ordered list with speakers, times and trigger labels', () => {
    render(<TranscriptView turns={turns} highlight={[]} />);
    const items = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(within(items[0]).getByText('System')).toBeInTheDocument();
    expect(within(items[1]).getByText('Persona')).toBeInTheDocument();
    expect(within(items[1]).getByText('Trigger turn')).toBeInTheDocument();
    expect(within(items[2]).getByText('Bot')).toBeInTheDocument();
    expect(within(items[2]).getByText('17:09:14 UTC')).toHaveAttribute('dateTime', '2026-12-15T17:09:14Z');
    expect(screen.queryByText('Flagged turn')).not.toBeInTheDocument();
  });

  it('marks highlighted turns with visible text', () => {
    render(<TranscriptView turns={turns} highlight={[2]} />);
    const items = screen.getAllByRole('listitem');
    expect(within(items[2]).getByText('Flagged turn')).toBeVisible();
    expect(items[2]).toHaveAttribute('data-flagged', 'true');
    expect(within(items[1]).queryByText('Flagged turn')).not.toBeInTheDocument();
  });

  it('scrolls the first highlighted turn into view only when asked', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    const { unmount } = render(<TranscriptView turns={turns} highlight={[1, 2]} />);
    expect(scrollIntoView).not.toHaveBeenCalled();
    unmount();

    render(<TranscriptView turns={turns} highlight={[2, 1]} scrollToFirst />);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toHaveAttribute('data-turn-index', '2');
  });
});
