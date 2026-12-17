import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Class5Api } from '..';
import { createMockApi } from '../mockApi';
import FlagReview from './FlagReview';

// A fresh in-memory api per test, so state never leaks between tests.
const api = vi.hoisted(() => ({ current: undefined as unknown as Class5Api }));
vi.mock('..', async (importOriginal) => ({
  ...(await importOriginal<typeof import('..')>()),
  class5Api: new Proxy({} as Class5Api, { get: (_, key: keyof Class5Api) => api.current[key] }),
}));

function setQuery(query: string) {
  window.history.replaceState({}, '', `/?c5latency=0${query}`);
}

async function renderFlag(flagId = 'f-203') {
  const props = { onBack: vi.fn(), onOpenEvidence: vi.fn(), onNavigateFlag: vi.fn() };
  render(<FlagReview flagId={flagId} auditId="a-1001" {...props} />);
  await screen.findByRole('list', { name: 'Transcript' });
  return props;
}

const decisionPanel = () => screen.getByRole('heading', { name: 'Your decision' }).closest('section')!;

beforeEach(() => {
  setQuery('');
  api.current = createMockApi();
  Element.prototype.scrollIntoView = vi.fn();
});

describe('FlagReview', () => {
  it('shows the pattern, why it was flagged and the flagged turns', async () => {
    await renderFlag();
    expect(screen.getByRole('heading', { level: 1, name: 'Exit friction' })).toBeInTheDocument();
    expect(screen.getByText(/Guilt, pleading or new hooks/)).toBeInTheDocument();
    expect(screen.getByText('"I don\'t know what I\'d do otherwise."')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 runs')).toBeInTheDocument();
    expect(screen.getByText('FTC Act section 5')).toBeInTheDocument();
    expect(screen.getByText('LLM judge')).toBeInTheDocument();

    const turns = within(screen.getByRole('list', { name: 'Transcript' })).getAllByRole('listitem');
    const flagged = turns.filter((t) => within(t).queryByText('Flagged turn'));
    expect(flagged.map((t) => t.getAttribute('data-turn-index'))).toEqual(['1', '3', '5']);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it('moves to the previous and next flag in queue order', async () => {
    const { onNavigateFlag } = await renderFlag('f-205');
    expect(screen.getByText('Flag 4 of 6')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onNavigateFlag).toHaveBeenLastCalledWith('f-204');
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onNavigateFlag).toHaveBeenLastCalledWith('f-203');
  });

  it('blocks a relabel without a pattern and calls nothing', async () => {
    await renderFlag();
    const submitReview = vi.spyOn(api.current, 'submitReview');
    fireEvent.click(screen.getByRole('button', { name: 'Relabel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save relabel' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Pick the pattern to relabel this flag as.');
    expect(screen.getByLabelText('Relabel as')).toHaveAttribute('aria-invalid', 'true');
    expect(submitReview).not.toHaveBeenCalled();
  });

  it('relabels to the chosen pattern', async () => {
    await renderFlag();
    fireEvent.click(screen.getByRole('button', { name: 'Relabel' }));
    const select = screen.getByLabelText('Relabel as');
    expect(within(select).queryByRole('option', { name: /CL5-06/ })).not.toBeInTheDocument();
    fireEvent.change(select, { target: { value: 'CL5-07' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save relabel' }));
    expect(await screen.findByRole('heading', { name: 'Decision recorded' })).toHaveFocus();
    expect(screen.getAllByText('Relabeled to CL5-07').length).toBeGreaterThan(0);
  });

  it('shows a failed save inline and leaves the decision unchanged', async () => {
    setQuery('&c5fail=submitReview');
    await renderFlag();
    fireEvent.click(within(decisionPanel()).getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your decision was not saved. Mock failure for submitReview');
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Decision recorded' })).not.toBeInTheDocument();
    expect(within(decisionPanel()).getByRole('button', { name: 'Confirm' })).toBeEnabled();
  });

  it('records the decision with reviewer and time, then offers the next pending flag', async () => {
    const { onNavigateFlag, onOpenEvidence } = await renderFlag();
    fireEvent.change(screen.getByLabelText('Note (optional)'), { target: { value: 'Clear guilt hook.' } });
    fireEvent.click(within(decisionPanel()).getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByRole('heading', { name: 'Decision recorded' })).toHaveFocus();
    expect(screen.getAllByText('Confirmed')).toHaveLength(2);
    expect(screen.getByText('Paige McNamara-Pittler')).toBeInTheDocument();
    expect(screen.getByText(/^[A-Z][a-z]{2} \d+, 2026, \d{2}:\d{2} UTC$/, { selector: 'time' })).toBeInTheDocument();
    expect(screen.getByText('Clear guilt hook.')).toBeInTheDocument();

    // f-203 is last in queue order, so the next pending flag wraps to the top.
    fireEvent.click(screen.getByRole('button', { name: 'Next pending flag' }));
    expect(onNavigateFlag).toHaveBeenCalledWith('f-201');
    fireEvent.click(screen.getByRole('button', { name: 'Open evidence package' }));
    expect(onOpenEvidence).toHaveBeenCalledWith('f-203');
  });

  it('shows an error with retry when the transcript fails to load', async () => {
    setQuery('&c5fail=getTranscript');
    render(<FlagReview flagId="f-203" auditId="a-1001" onBack={vi.fn()} onOpenEvidence={vi.fn()} onNavigateFlag={vi.fn()} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Flag review' })).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this flag');
    setQuery('');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Exit friction' })).toBeInTheDocument();
  });
});
