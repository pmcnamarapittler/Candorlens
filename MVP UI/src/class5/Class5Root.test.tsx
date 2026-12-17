import { fireEvent, render, screen } from '@testing-library/react';
import Class5Root from './Class5Root';

function click(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
}

describe('Class5Root', () => {
  it('shows the demo banner and starts on the audit list', () => {
    render(<Class5Root />);
    expect(screen.getByRole('note')).toHaveTextContent('Demo data. Fictional platforms.');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();
  });

  it('reaches all five screens and moves focus to each heading', () => {
    render(<Class5Root />);

    click('New audit');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit setup' })).toHaveFocus();
    click('Cancel');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();

    click('Open audit');
    expect(screen.getByRole('heading', { level: 1, name: 'Review queue' })).toHaveFocus();

    click('Open flag');
    expect(screen.getByRole('heading', { level: 1, name: 'Flag review' })).toHaveFocus();

    click('Open evidence');
    expect(screen.getByRole('heading', { level: 1, name: 'Evidence view' })).toHaveFocus();
    expect(screen.getByRole('note')).toBeInTheDocument();

    click('Back to flag');
    expect(screen.getByRole('heading', { level: 1, name: 'Flag review' })).toHaveFocus();
    click('Back to queue');
    expect(screen.getByRole('heading', { level: 1, name: 'Review queue' })).toHaveFocus();
    click('Back to audits');
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();
  });

  it('passes ids from the view state into the screens', () => {
    render(<Class5Root initialView={{ name: 'evidence', flagId: 'flag-9', auditId: 'audit-3' }} />);
    expect(screen.getByText(/flag flag-9/)).toBeInTheDocument();
    click('Back to flag');
    expect(screen.getByText('Placeholder screen for flag flag-9 in audit audit-3.')).toBeInTheDocument();
  });
});
