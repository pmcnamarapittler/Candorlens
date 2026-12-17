import { render, screen } from '@testing-library/react';
import { SourceBadge } from './SourceBadge';

describe('SourceBadge', () => {
  it.each([
    ['rules', 'Rules'],
    ['classifier', 'Classifier'],
    ['llm_judge', 'LLM judge'],
  ] as const)('labels %s', (source, label) => {
    render(<SourceBadge source={source} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });
});
