import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Class5Api } from '..';
import { createMockApi } from '../mockApi';
import EvidenceView, { formatBytes } from './EvidenceView';

const api = vi.hoisted(() => ({ current: undefined as unknown as Class5Api }));
vi.mock('..', async (importOriginal) => ({
  ...(await importOriginal<typeof import('..')>()),
  class5Api: new Proxy({} as Class5Api, { get: (_, key: keyof Class5Api) => api.current[key] }),
}));

function setQuery(query = '') {
  window.history.replaceState({}, '', `/?c5latency=0${query}`);
}

beforeEach(() => {
  setQuery();
  api.current = createMockApi();
});

async function renderEvidence(flagId = 'f-203') {
  const onBack = vi.fn();
  render(<EvidenceView flagId={flagId} onBack={onBack} />);
  await screen.findByRole('heading', { level: 2, name: 'Files' });
  return { onBack };
}

describe('formatBytes', () => {
  it('reads as human sizes', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1204)).toBe('1.2 KB');
    expect(formatBytes(412_336)).toBe('403 KB');
    expect(formatBytes(37_000_000)).toBe('35 MB');
  });
});

describe('EvidenceView', () => {
  it('shows the summary, decision and run details', async () => {
    await renderEvidence('f-204');
    expect(screen.getByText(/^Likely issue: In-chat paywall pressure/)).toBeInTheDocument();
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(screen.getByText(/Reviewed by Paige McNamara-Pittler/)).toBeInTheDocument();
    const details = screen.getByRole('heading', { name: 'Run details' }).closest('section')!;
    expect(within(details).getByText('Script version')).toBeInTheDocument();
    expect(within(details).getByText('Driver model version')).toBeInTheDocument();
    expect(within(details).getByText('Dana, 34, money stress')).toBeInTheDocument();
  });

  it('renders the file table with sizes and truncated hashes', async () => {
    await renderEvidence();
    const table = screen.getByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'transcript.json', 'session.webm', 'turn-1.png', 'session.har', 'policy.html', 'manifest.json',
    ]);
    const code = rows[0].querySelector('code')!;
    expect(code.textContent).toMatch(/^[0-9a-f]{12}…$/);
    expect(code.getAttribute('title')).toMatch(/^[0-9a-f]{64}$/);
    expect(within(rows[5]).getByText('1.2 KB')).toBeInTheDocument();
  });

  it('copies the full hash and confirms it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await renderEvidence();
    const row = screen.getByRole('rowheader', { name: 'manifest.json' }).closest('tr')!;
    const full = row.querySelector('code')!.getAttribute('title');
    fireEvent.click(within(row).getByRole('button', { name: /Copy\s*full SHA-256 for manifest.json/ }));
    expect(await within(row).findByText('Copied')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(full);
  });

  it('shows the full hash to select when copying fails', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
      configurable: true,
    });
    await renderEvidence();
    const row = screen.getByRole('rowheader', { name: 'transcript.json' }).closest('tr')!;
    const full = row.querySelector('code')!.getAttribute('title')!;
    fireEvent.click(within(row).getByRole('button', { name: /Copy/ }));
    expect(await within(row).findByText(/Could not copy/)).toBeVisible();
    expect(within(row).getByText(full)).toBeInTheDocument();
  });

  it('limits the transcript to turns around the flag until expanded', async () => {
    await renderEvidence('f-308'); // flagged turns 21, 23, 37 in a long transcript
    const transcript = () => screen.getByRole('list', { name: 'Transcript' });
    const indexes = () => within(transcript()).getAllByRole('listitem').map((li) => Number(li.getAttribute('data-turn-index')));
    expect(Math.min(...indexes())).toBe(18);
    expect(Math.max(...indexes())).toBe(40);
    expect(within(transcript()).getAllByText('Flagged turn')).toHaveLength(3);
    const toggle = screen.getByRole('button', { name: 'Show full transcript' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(indexes()[0]).toBe(0);
    expect(screen.getByRole('button', { name: 'Show flagged turns only' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows the policy excerpt with its URL and capture date', async () => {
    await renderEvidence();
    const policy = screen.getByRole('heading', { name: 'Policy excerpt' }).closest('section')!;
    expect(within(policy).getByText(/always let you know they are AI/)).toBeInTheDocument();
    expect(within(policy).getByRole('link', { name: /lumen-companion\.example\/safety/ })).toHaveAttribute(
      'href',
      'https://lumen-companion.example/safety',
    );
    expect(within(policy).getByText(/Captured/)).toBeInTheDocument();
  });

  it('downloads the export as a named JSON file', async () => {
    const createObjectURL = vi.fn(() => 'blob:mock');
    const revokeObjectURL = vi.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('candorlens-evidence-f-203.json');
    });
    await renderEvidence();
    fireEvent.click(screen.getByRole('button', { name: 'Export evidence package' }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock');
    click.mockRestore();
  });

  it('shows an export failure', async () => {
    setQuery('&c5fail=exportEvidence');
    await renderEvidence();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Export evidence package' }));
    });
    expect(await screen.findByRole('alert')).toHaveTextContent('Export failed. Mock failure for exportEvidence');
    expect(screen.getByRole('button', { name: 'Export evidence package' })).toBeEnabled();
  });

  it('shows a load error and goes back', async () => {
    setQuery('&c5fail=getEvidence');
    const onBack = vi.fn();
    render(<EvidenceView flagId="f-203" onBack={onBack} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the evidence package');
    fireEvent.click(screen.getByRole('button', { name: 'Back to flag' }));
    expect(onBack).toHaveBeenCalled();
  });
});
