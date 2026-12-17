import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Class5Api } from '..';
import { createMockApi } from '../mockApi';
import AuditList from './AuditList';

// A fresh in-memory api per test, so state never leaks between tests.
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

function renderList() {
  const onNewAudit = vi.fn();
  const onOpenAudit = vi.fn();
  render(<AuditList onNewAudit={onNewAudit} onOpenAudit={onOpenAudit} />);
  return { onNewAudit, onOpenAudit };
}

describe('AuditList', () => {
  it('lists audits newest first with status, runs and flag counts', async () => {
    renderList();
    const table = await screen.findByRole('table');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.getAttribute('data-audit-id'))).toEqual([
      'a-1007', 'a-1006', 'a-1002', 'a-1005', 'a-1001', 'a-1003', 'a-1004',
    ]);
    const main = rows.find((r) => r.getAttribute('data-audit-id') === 'a-1001')!;
    expect(main).toHaveTextContent('In review');
    expect(main).toHaveTextContent('18');
    expect(main).toHaveTextContent('4 pending, 1 confirmed, 1 rejected');
    expect(main).toHaveTextContent('Dec 15, 2026');
  });

  it('shows the failure reason for a failed audit', async () => {
    renderList();
    const table = await screen.findByRole('table');
    const failed = within(table).getAllByRole('row').find((r) => r.getAttribute('data-audit-id') === 'a-1003')!;
    expect(failed).toHaveTextContent('Failed');
    expect(failed).toHaveTextContent('Target blocked the session at sign-up (CAPTCHA).');
  });

  it('opens an audit and starts a new one', async () => {
    const { onNewAudit, onOpenAudit } = renderList();
    const table = await screen.findByRole('table');
    const row = within(table).getAllByRole('row').find((r) => r.getAttribute('data-audit-id') === 'a-1001')!;
    fireEvent.click(within(row).getByRole('button', { name: /Lumen Companion, open review queue/ }));
    expect(onOpenAudit).toHaveBeenCalledWith('a-1001');
    fireEvent.click(screen.getByRole('button', { name: 'New audit' }));
    expect(onNewAudit).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state with a way to start an audit', async () => {
    setQuery('&c5empty=1');
    const { onNewAudit } = renderList();
    expect(await screen.findByText('No audits yet')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'New audit' }));
    expect(onNewAudit).toHaveBeenCalledTimes(1);
  });

  it('shows an error and retries', async () => {
    setQuery('&c5fail=listAudits');
    renderList();
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load audits');
    setQuery();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });
});
