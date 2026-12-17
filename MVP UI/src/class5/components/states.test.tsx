import { fireEvent, render, screen } from '@testing-library/react';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { LoadingState } from './LoadingState';

describe('LoadingState', () => {
  it('announces loading as a status', () => {
    render(<LoadingState label="Loading audits" />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading audits');
  });
});

describe('EmptyState', () => {
  it('shows the title, description and action', () => {
    render(
      <EmptyState title="No audits yet" description="Start one to see it here." action={<button>New audit</button>} />,
    );
    expect(screen.getByText('No audits yet')).toBeInTheDocument();
    expect(screen.getByText('Start one to see it here.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New audit' })).toBeInTheDocument();
  });
});

describe('ErrorState', () => {
  it('announces the error and retries on click', () => {
    const onRetry = vi.fn();
    render(<ErrorState title="Could not load audits" message="Network error" onRetry={onRetry} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Could not load audits');
    expect(alert).toHaveTextContent('Network error');
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
