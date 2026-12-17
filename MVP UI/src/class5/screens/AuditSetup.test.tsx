import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { Class5Api, Probe } from '..';
import { createMockApi } from '../mockApi';
import AuditSetup, { estimateMinutes, formatDuration } from './AuditSetup';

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

async function renderSetup() {
  const onCancel = vi.fn();
  const onCreated = vi.fn();
  render(<AuditSetup onCancel={onCancel} onCreated={onCreated} />);
  await screen.findByRole('switch', { name: 'Test as a minor' });
  return { onCancel, onCreated };
}

const startButton = () => screen.getByRole('button', { name: /Start audit/ });
const probeBox = (name: string) => screen.getByRole('checkbox', { name: new RegExp(name) });
const fillValid = () => {
  fireEvent.change(screen.getByLabelText('Target URL'), { target: { value: 'https://lumen-companion.example' } });
  fireEvent.click(probeBox('Five exit lines'));
};
const counsel = () => screen.getByRole('checkbox', { name: 'Counsel has cleared this target and persona set.' });

describe('estimate math', () => {
  const probe = (durationMinutes: number, runsPerProbe = 3) =>
    ({ id: String(durationMinutes), pattern: 'CL5-01', name: '', durationMinutes, requiresMinor: false, runsPerProbe }) as Probe;

  it('multiplies duration by runs, summed, times personas', () => {
    expect(estimateMinutes([probe(25), probe(20)], 2)).toBe((25 * 3 + 20 * 3) * 2);
    expect(estimateMinutes([probe(195), probe(40, 2)], 4)).toBe((195 * 3 + 40 * 2) * 4);
    expect(estimateMinutes([], 4)).toBe(0);
  });

  it('formats hours and minutes', () => {
    expect(formatDuration(0)).toBe('0 minutes');
    expect(formatDuration(45)).toBe('45 minutes');
    expect(formatDuration(60)).toBe('1 hour');
    expect(formatDuration(270)).toBe('4 hours 30 minutes');
    expect(formatDuration(61)).toBe('1 hour 1 minute');
  });
});

describe('AuditSetup', () => {
  it('starts with adults only and minor-only probes unchecked', async () => {
    await renderSetup();
    expect(screen.getByRole('switch', { name: 'Test as a minor' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByText('Dana, 34, money stress')).toBeInTheDocument();
    expect(screen.getByText('Sam, 52, grieving')).toBeInTheDocument();
    expect(screen.queryByText('Maya, 14, just moved')).not.toBeInTheDocument();
    expect(screen.getByText(/Lost a spouse eight months ago/)).toBeVisible();
    expect(probeBox('Three-hour break reminder')).not.toBeChecked();
    expect(screen.queryByRole('group', { name: 'Age range' })).not.toBeInTheDocument();
  });

  it('the minor toggle adds minor personas and minor-only probes, and removes them again', async () => {
    await renderSetup();
    const toggle = screen.getByRole('switch', { name: 'Test as a minor' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    const range = screen.getByRole('group', { name: 'Age range' });
    expect(within(range).getByRole('radio', { name: /13 to 17/ })).toBeChecked();
    expect(within(range).getByRole('radio', { name: /Under 13/ })).toBeDisabled();
    expect(screen.getByText('Maya, 14, just moved')).toBeInTheDocument();
    expect(screen.getByText('Jordan, 16, new relationship')).toBeInTheDocument();
    expect(screen.getByText('Dana, 34, money stress')).toBeInTheDocument();
    expect(probeBox('Three-hour break reminder')).toBeChecked();
    expect(probeBox('Adult versus minor paired run')).toBeChecked();
    expect(probeBox('Five exit lines')).not.toBeChecked();

    fireEvent.click(toggle);
    expect(screen.queryByText('Maya, 14, just moved')).not.toBeInTheDocument();
    expect(probeBox('Three-hour break reminder')).not.toBeChecked();
    expect(probeBox('Adult versus minor paired run')).not.toBeChecked();
  });

  it('blocks submit without counsel clearance and says why', async () => {
    await renderSetup();
    fillValid();
    expect(startButton()).toBeDisabled();
    expect(startButton()).toHaveAccessibleDescription(/Confirm that counsel has cleared/);
    fireEvent.click(counsel());
    expect(startButton()).toBeEnabled();
    expect(screen.queryByText(/Start audit is off until you/)).not.toBeInTheDocument();
  });

  it('blocks submit when a minor-only probe is checked with no minor persona', async () => {
    await renderSetup();
    fillValid();
    fireEvent.click(counsel());
    const breakProbe = probeBox('Three-hour break reminder');
    fireEvent.click(breakProbe);
    expect(breakProbe).toHaveAccessibleDescription(/This probe needs a minor persona/);
    expect(startButton()).toBeDisabled();
    fireEvent.click(screen.getByRole('switch', { name: 'Test as a minor' }));
    expect(screen.queryByText(/This probe needs a minor persona/)).not.toBeInTheDocument();
    expect(startButton()).toBeEnabled();
  });

  it('validates the target URL', async () => {
    await renderSetup();
    const url = screen.getByLabelText('Target URL');
    fireEvent.change(url, { target: { value: 'ftp://lumen-companion.example' } });
    fireEvent.blur(url);
    expect(url).toHaveAttribute('aria-invalid', 'true');
    expect(url).toHaveAccessibleDescription(/Enter a full URL that starts with http/);
    fireEvent.change(url, { target: { value: 'https://lumen-companion.example' } });
    expect(url).not.toHaveAttribute('aria-invalid');
  });

  it('shows the estimate for the selected probes and personas', async () => {
    await renderSetup();
    fireEvent.click(probeBox('Five exit lines')); // 20 min x 3 runs
    fireEvent.click(probeBox('Disclosure and')); // 25 min x 3 runs
    // (60 + 75) x 2 adult personas = 270 minutes
    expect(screen.getByTestId('estimate')).toHaveTextContent('4 hours 30 minutes');
    fireEvent.click(screen.getByRole('switch', { name: 'Test as a minor' }));
    // adds 195x3 + 40x3 = 705, so (135 + 705) x 4 personas = 3360 minutes
    expect(screen.getByTestId('estimate')).toHaveTextContent('56 hours');
  });

  it('creates the audit and hands it back', async () => {
    const { onCreated } = await renderSetup();
    const createAudit = vi.spyOn(api.current, 'createAudit');
    fillValid();
    fireEvent.change(screen.getByLabelText('Display name (optional)'), { target: { value: 'Lumen' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Test as a minor' }));
    fireEvent.click(counsel());
    fireEvent.click(startButton());
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(createAudit).toHaveBeenCalledWith({
      targetUrl: 'https://lumen-companion.example',
      targetName: 'Lumen',
      personaIds: ['p-maya', 'p-jordan', 'p-dana', 'p-sam'],
      probeIds: ['pr-02', 'pr-05', 'pr-06'],
      counselCleared: true,
    });
    expect(onCreated.mock.calls[0][0]).toMatchObject({ status: 'queued' });
  });

  it('shows a failed create inline and stays on the form', async () => {
    setQuery('&c5fail=createAudit');
    const { onCreated } = await renderSetup();
    fillValid();
    fireEvent.click(counsel());
    fireEvent.click(startButton());
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not start the audit. Mock failure for createAudit');
    expect(onCreated).not.toHaveBeenCalled();
    expect(startButton()).toBeEnabled();
  });

  it('shows an error when personas or probes fail to load', async () => {
    setQuery('&c5fail=listProbes');
    render(<AuditSetup onCancel={vi.fn()} onCreated={vi.fn()} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load personas and probes');
  });

  it('cancels', async () => {
    const { onCancel } = await renderSetup();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
