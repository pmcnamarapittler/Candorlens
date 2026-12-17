import { fireEvent, render, screen } from '@testing-library/react';
import App from './app';

function setSearch(search: string) {
  window.history.replaceState(null, '', `/${search}`);
}

describe('App Class 5 entry', () => {
  afterEach(() => setSearch(''));

  it('skips onboarding and opens Chatbot audits with ?demo=class5', () => {
    setSearch('?demo=class5');
    render(<App />);
    expect(screen.queryByText('Scan Website')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chatbot audits' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Demo reviewer')).toBeInTheDocument();
  });

  it('can leave and return to Chatbot audits from the nav', () => {
    setSearch('?demo=class5');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Report' }));
    expect(screen.queryByRole('heading', { level: 1, name: 'Audit list' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Chatbot audits' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Audit list' })).toHaveFocus();
  });

  it('still shows onboarding without the demo flag', () => {
    render(<App />);
    expect(screen.getByText('Scan Website')).toBeInTheDocument();
  });
});
