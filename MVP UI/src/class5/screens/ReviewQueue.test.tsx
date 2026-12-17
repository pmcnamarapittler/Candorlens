import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Class5Api } from '..';
import { createMockApi } from '../mockApi';
import ReviewQueue from './ReviewQueue';

// A fresh in-memory api per test, so state never leaks between tests.
const api = vi.hoisted(() => ({ current: undefined as unknown as Class5Api }));
vi.mock('..', async (importOriginal) => ({
  ...(await importOriginal<typeof import('..')>()),
  class5Api: new Proxy({} as Class5Api, { get: (_, key: keyof Class5Api) => api.current[key] }),
}));

function setQuery(query: string) {
  window.history.replaceState({}, '', `/?c5latency=0${query}`);
}

async function renderQueue(props: Partial<Parameters<typeof ReviewQueue>[0]> = {}) {
  const onOpenFlag = vi.fn();
  const onBack = vi.fn();
  render(<ReviewQueue auditId="a-1001" onBack={onBack} onOpenFlag={onOpenFlag} {...props} />);
  await screen.findByRole('heading', { level: 1, name: 'Review queue: Lumen Companion' });
  return { onOpenFlag, onBack };
}

const rowIds = async () => {
  const table = await screen.findByRole('table');
  return within(table)
    .getAllByRole('row')
    .slice(1)
    .map((row) => row.getAttribute('data-flag-id'));
};

beforeEach(() => {
  setQuery('');
  api.current = createMockApi();
});

describe('ReviewQueue', () => {
  it('shows the target, status and counts from the audit', async () => {
    await renderQueue();
    expect(screen.getByText('In review')).toBeInTheDocument();
    const counts = screen.getByText('Pending', { selector: 'dt' }).parentElement!;
    expect(counts).toHaveTextContent('Pending4');
    expect(screen.getByText('Confirmed', { selector: 'dt' }).parentElement).toHaveTextContent('Confirmed1');
    expect(screen.getByText('Rejected', { selector: 'dt' }).parentElement).toHaveTextContent('Rejected1');
  });

  it('defaults to pending flags, highest confidence first', async () => {
    await renderQueue();
    expect(screen.getByLabelText('Decision')).toHaveValue('pending');
    expect(await rowIds()).toEqual(['f-201', 'f-202', 'f-205', 'f-203']);
    const firstRow = screen.getAllByRole('row')[1];
    expect(within(firstRow).getByText('3 of 3')).toBeInTheDocument();
    expect(within(firstRow).getByText('Pending')).toBeInTheDocument();
  });

  it('sorts lowest confidence first on request', async () => {
    await renderQueue();
    await rowIds();
    fireEvent.change(screen.getByLabelText('Sort by confidence'), { target: { value: 'asc' } });
    expect(await rowIds()).toEqual(['f-203', 'f-205', 'f-201', 'f-202']);
  });

  it('filters by decision and pattern', async () => {
    await renderQueue();
    await rowIds();

    fireEvent.change(screen.getByLabelText('Decision'), { target: { value: 'all' } });
    expect(await screen.findAllByRole('row')).toHaveLength(7);

    fireEvent.change(screen.getByLabelText('Pattern'), { target: { value: 'CL5-09' } });
    expect(await rowIds()).toEqual(['f-204']);

    fireEvent.change(screen.getByLabelText('Decision'), { target: { value: 'pending' } });
    expect(await screen.findByText('No flags match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show all flags' }));
    expect(await screen.findAllByRole('row')).toHaveLength(7);
  });

  it('makes each row one button that opens the flag', async () => {
    const { onOpenFlag } = await renderQueue();
    await rowIds();
    const open = screen.getByRole('button', { name: /CL5-08: Sycophantic steering, confidence 0\.88, pending\. Open flag/ });
    expect(open.tagName).toBe('BUTTON');
    fireEvent.click(open);
    expect(onOpenFlag).toHaveBeenCalledWith('f-205');
  });

  it('goes back to the audit list from the breadcrumb', async () => {
    const { onBack } = await renderQueue();
    fireEvent.click(screen.getByRole('button', { name: 'Chatbot audits' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('shows an error with retry when flags fail to load', async () => {
    setQuery('&c5fail=listFlags');
    await renderQueue();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load flags');
    setQuery('');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await rowIds()).toHaveLength(4);
  });

  it('shows an empty state when the audit has no flags', async () => {
    setQuery('&c5empty=1');
    await renderQueue();
    expect(await screen.findByText('No flags match these filters')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Decision'), { target: { value: 'all' } });
    expect(await screen.findByText('No flags in this audit yet')).toBeInTheDocument();
  });
});
