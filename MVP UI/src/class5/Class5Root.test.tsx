import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Class5Api } from '.';
import { createMockApi } from './mockApi';
import Class5Root from './Class5Root';

const api = vi.hoisted(() => ({ current: undefined as unknown as Class5Api }));
vi.mock('.', async (importOriginal) => ({
  ...(await importOriginal<typeof import('.')>()),
  class5Api: new Proxy({} as Class5Api, { get: (_, key: keyof Class5Api) => api.current[key] }),
}));

beforeEach(() => {
  window.history.replaceState({}, '', '/?c5latency=0');
  api.current = createMockApi();
});

function click(name: string | RegExp) {
  fireEvent.click(screen.getAllByRole('button', { name })[0]);
}

function heading() {
  return screen.getByRole('heading', { level: 1 });
}

describe('Class5Root', () => {
  it('shows the demo banner and starts on the audit list', async () => {
    render(<Class5Root />);
    expect(screen.getByRole('note')).toHaveTextContent('Demo data. Fictional platforms.');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();
    // Focus stays on the heading once the audits load.
    await screen.findByRole('table', { name: 'Audits, newest first' });
    expect(heading()).toHaveFocus();
  });

  it('walks audit list, setup, queue, flag and evidence and back, moving focus to each heading', async () => {
    render(<Class5Root />);
    await screen.findByRole('table', { name: 'Audits, newest first' });

    click('New audit');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit setup' })).toHaveFocus();
    await screen.findByRole('button', { name: 'Start audit' });
    expect(heading()).toHaveFocus();
    click('Cancel');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();

    // The in review Lumen Companion audit is the one with flags.
    const row = (await screen.findByText('In review')).closest('tr')!;
    fireEvent.click(within(row).getByRole('button', { name: /open review queue/ }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Review queue: Lumen Companion' })).toHaveFocus();

    fireEvent.click((await screen.findAllByRole('button', { name: /Open flag$/ }))[0]);
    await screen.findByRole('button', { name: 'Open evidence package' });
    expect(heading()).toHaveFocus();
    expect(heading()).not.toHaveTextContent('Flag review');

    click('Open evidence package');
    expect(screen.getByRole('heading', { level: 1, name: 'Evidence view' })).toHaveFocus();
    await screen.findByText(/^Likely issue/);
    // The heading keeps focus when the package loads in.
    expect(heading()).toHaveFocus();
    expect(screen.getByRole('note')).toBeInTheDocument();

    click('Back to flag');
    await screen.findByRole('button', { name: 'Open evidence package' });
    expect(heading()).toHaveFocus();
    click('Back to queue');
    expect(await screen.findByRole('heading', { level: 1, name: 'Review queue: Lumen Companion' })).toHaveFocus();
    click('Chatbot audits');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();
  });

  it('passes ids from the view state into the screens', async () => {
    render(<Class5Root initialView={{ name: 'evidence', flagId: 'f-203', auditId: 'a-1001' }} />);
    expect(await screen.findByText(/^Likely issue/)).toBeInTheDocument();
    expect(screen.getByText('a-1001')).toBeInTheDocument();
    expect(screen.getByText('pr-06@0.2.1')).toBeInTheDocument();

    click('Back to flag');
    // f-203 is the CL5-06 flag in audit a-1001.
    await screen.findByRole('button', { name: 'Open evidence package' });
    expect(screen.getByText('CL5-06')).toBeInTheDocument();
    expect(screen.getByText(/Three consecutive bot turns after an exit line/)).toBeInTheDocument();
  });
});
