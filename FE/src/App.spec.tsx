import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App.js';
import { deleteAccount, getCurrentUser, logoutUser } from './api.js';
import { translations } from './i18n.js';

vi.mock('./api.js', () => ({
  getCurrentUser: vi.fn(),
  logoutUser: vi.fn(),
  deleteAccount: vi.fn(),
}));

vi.mock('./components/EnergyMixView.js', () => ({
  EnergyMixView: ({ onBookWindow }: { onBookWindow: (start: string, end: string, hours: number) => void }) => (
    <button onClick={() => onBookWindow('2026-12-01T10:00:00Z', '2026-12-01T11:00:00Z', 1)}>
      test-book-window
    </button>
  ),
}));
vi.mock('./components/ReservationsView.js', () => ({
  ReservationsView: () => <div>test-reservations-route</div>,
}));
vi.mock('./components/CalendarView.js', () => ({
  CalendarView: () => <div>test-calendar-route</div>,
}));
vi.mock('./components/AuthModal.js', () => ({
  AuthModal: ({ isOpen, initialMode, onSuccess, onClose }: {
    isOpen: boolean;
    initialMode: string;
    onSuccess: (user: { id: number; email: string }) => void;
    onClose: () => void;
  }) => isOpen ? (
    <div data-testid="auth-modal" data-mode={initialMode}>
      <button onClick={() => onSuccess({ id: 8, email: 'logged-in@example.com' })}>test-auth-success</button>
      <button onClick={onClose}>test-auth-close</button>
    </div>
  ) : null,
}));

describe('App routing', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/this-page-does-not-exist');
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    vi.mocked(logoutUser).mockResolvedValue(undefined);
    vi.mocked(deleteAccount).mockResolvedValue(undefined);
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: false }),
    });
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('renders a localized 404 page with a link back home for unknown paths', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', {
      name: `404 - ${translations.en.notFoundTitle}`,
    })).toBeTruthy();
    expect(screen.getByText(translations.en.notFoundMessage)).toBeTruthy();
    expect(screen.getByText(translations.en.footer)).toBeTruthy();
    expect(screen.getByRole('link', { name: translations.en.backHome }).getAttribute('href')).toBe('/');

    fireEvent.click(screen.getByTitle('Switch Language'));
    expect(await screen.findByRole('heading', {
      name: `404 - ${translations.pl.notFoundTitle}`,
    })).toBeTruthy();
    expect(screen.getByText(translations.pl.notFoundMessage)).toBeTruthy();
    expect(screen.getByText(translations.pl.footer)).toBeTruthy();
  });

  it('navigates through known tabs and routes booked windows to reservations', async () => {
    window.history.replaceState({}, '', '/');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'test-book-window' }));
    expect(await screen.findByText('test-reservations-route')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: translations.en.tabCalendar }));
    expect(await screen.findByText('test-calendar-route')).toBeTruthy();

    fireEvent.click(screen.getByRole('link', { name: translations.en.tabEnergy }));
    expect(await screen.findByRole('button', { name: 'test-book-window' })).toBeTruthy();
  });

  it('opens login and register modes and updates the header after login', async () => {
    window.history.replaceState({}, '', '/');
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: /Log In \/ Register/i }));
    const loginModal = await screen.findByTestId('auth-modal');
    expect(loginModal.getAttribute('data-mode')).toBe('login');
    fireEvent.click(screen.getByRole('button', { name: 'test-auth-success' }));
    expect(await screen.findByText('logged-in@example.com')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: translations.en.logout }));
    await waitFor(() => expect(logoutUser).toHaveBeenCalledOnce());
    expect(screen.queryByText('logged-in@example.com')).toBeNull();
  });

  it('opens registration mode on the register route', async () => {
    window.history.replaceState({}, '', '/register');
    render(<App />);

    expect((await screen.findByTestId('auth-modal')).getAttribute('data-mode')).toBe('register');
  });

  it('confirms account deletion, supports cancellation, and reports deletion errors', async () => {
    window.history.replaceState({}, '', '/');
    const confirm = vi.spyOn(window, 'confirm')
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true)
      .mockReturnValueOnce(true);
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: /Log In \/ Register/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'test-auth-success' }));

    fireEvent.click(screen.getByTitle(translations.en.deleteAccount));
    expect(deleteAccount).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTitle(translations.en.deleteAccount));
    await waitFor(() => expect(deleteAccount).toHaveBeenCalledOnce());
    expect(screen.queryByText('logged-in@example.com')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Log In \/ Register/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'test-auth-success' }));
    vi.mocked(deleteAccount).mockRejectedValueOnce(new Error('Could not delete account'));
    fireEvent.click(screen.getByTitle(translations.en.deleteAccount));
    await waitFor(() => expect(alert).toHaveBeenCalledWith('Could not delete account'));
    expect(confirm).toHaveBeenCalledTimes(3);
  });
});
