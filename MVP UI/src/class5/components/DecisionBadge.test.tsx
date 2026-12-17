import { render, screen } from '@testing-library/react';
import { DecisionBadge } from './DecisionBadge';

describe('DecisionBadge', () => {
  it.each([
    ['pending', 'Pending'],
    ['confirmed', 'Confirmed'],
    ['rejected', 'Rejected'],
    ['relabeled', 'Relabeled'],
  ] as const)('shows %s as text plus an icon', (decision, label) => {
    const { container } = render(<DecisionBadge decision={decision} />);
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('names the new pattern when relabeled', () => {
    render(<DecisionBadge decision="relabeled" relabeledTo="CL5-07" />);
    expect(screen.getByText('Relabeled to CL5-07')).toBeInTheDocument();
  });
});
