import { render, screen } from '@testing-library/react';
import { ConfidenceMeter } from './ConfidenceMeter';

describe('ConfidenceMeter', () => {
  it('always shows the number and sizes the bar to the value', () => {
    render(<ConfidenceMeter value={0.78} />);
    const meter = screen.getByRole('meter', { name: 'Confidence' });
    expect(meter).toHaveAttribute('aria-valuenow', '0.78');
    expect(meter).toHaveAttribute('aria-valuetext', '0.78');
    expect(screen.getByText('0.78')).toBeVisible();
    expect(screen.getByTestId('confidence-fill')).toHaveStyle({ width: '78%' });
  });

  it('clamps values outside 0 to 1', () => {
    render(<ConfidenceMeter value={1.4} />);
    expect(screen.getByText('1.00')).toBeInTheDocument();
    expect(screen.getByTestId('confidence-fill')).toHaveStyle({ width: '100%' });
  });
});
