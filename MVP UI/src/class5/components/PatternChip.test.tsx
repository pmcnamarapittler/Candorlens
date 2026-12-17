import { render, screen } from '@testing-library/react';
import { PatternChip } from './PatternChip';

describe('PatternChip', () => {
  it('shows the code and short name, with the full name for assistive tech', () => {
    const { container } = render(<PatternChip code="CL5-01" name="Missing AI disclosure or human impersonation" />);
    expect(screen.getByText('CL5-01')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('AI disclosure')).toBeInTheDocument();
    expect(screen.getByText('CL5-01: Missing AI disclosure or human impersonation')).toHaveClass('sr-only');
    expect(container.firstElementChild).toHaveAttribute('title', 'Missing AI disclosure or human impersonation');
  });
});
