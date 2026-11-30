import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReservationsView } from './ReservationsView.js';
import { translations } from '../i18n.js';

const { fetchChargers, fetchReservations, createReservation, cancelReservation } = vi.hoisted(() => ({
  fetchChargers: vi.fn(),
  fetchReservations: vi.fn(),
  createReservation: vi.fn(),
  cancelReservation: vi.fn(),
}));

vi.mock('../api.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api.js')>();
  return {
    ...actual,
    fetchChargers,
    fetchReservations,
    createReservation,
    cancelReservation,
  };
});

const charger = { id: 1, code: 'CP-01', name: 'Charger One', location: 'London', power_kw: 22, created_at: '' };
const futureReservation = {
  id: 10,
  chargerId: 1,
  chargerName: 'Charger One',
  chargerLocation: 'London',
  startsAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
  endsAt: new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString(),
  createdAt: new Date().toISOString(),
  isOwnedByCurrentUser: true,
};

const renderReservations = (currentUser: { id: number; email: string } | null) =>
  render(
    <ReservationsView
      lang="en"
      currentUser={currentUser}
      onLoginPrompt={vi.fn()}
    />,
  );

beforeEach(() => {
  fetchChargers.mockResolvedValue([charger]);
  fetchReservations.mockResolvedValue([futureReservation]);
  createReservation.mockResolvedValue({});
  cancelReservation.mockResolvedValue(undefined);
});

afterEach(() => {
  vi.clearAllMocks();
});

describe('ReservationsView ownership controls', () => {
  it('shows cancellation only for an owned reservation while logged in', async () => {
    fetchReservations.mockResolvedValue([
      futureReservation,
      { ...futureReservation, id: 11, isOwnedByCurrentUser: false },
    ]);
    renderReservations({ id: 7, email: 'user@example.com' });

    expect(await screen.findAllByRole('button', { name: translations.en.cancel })).toHaveLength(1);
    expect(screen.getByText(translations.en.notYourReservation)).toBeTruthy();
  });

  it('never shows cancellation controls while logged out, even if an ownership flag is true', async () => {
    renderReservations(null);

    await screen.findByText('Charger One');
    expect(screen.queryByRole('button', { name: translations.en.cancel })).toBeNull();
    expect(screen.getByText(translations.en.notYourReservation)).toBeTruthy();
  });

  it('cancels the owned reservation and reloads the reservation list', async () => {
    renderReservations({ id: 7, email: 'user@example.com' });
    fireEvent.click(await screen.findByRole('button', { name: translations.en.cancel }));

    await waitFor(() => {
      expect(cancelReservation).toHaveBeenCalledWith(10);
      expect(fetchReservations).toHaveBeenCalledTimes(2);
      expect(screen.getByText(translations.en.successCancelled)).toBeTruthy();
    });
  });

  it('prompts unauthenticated users to log in before creating a reservation', async () => {
    const onLoginPrompt = vi.fn();
    render(
      <ReservationsView lang="en" currentUser={null} onLoginPrompt={onLoginPrompt} />,
    );

    fireEvent.click(await screen.findByRole('button', { name: translations.en.createReservation }));
    expect(onLoginPrompt).toHaveBeenCalledOnce();
    expect(createReservation).not.toHaveBeenCalled();
  });

  it('shows an empty state when no reservations exist', async () => {
    fetchReservations.mockResolvedValue([]);
    renderReservations({ id: 7, email: 'user@example.com' });

    expect(await screen.findByText(translations.en.noReservations)).toBeTruthy();
  });

  it('creates a reservation using the prefilled start and duration', async () => {
    render(
      <ReservationsView
        lang="en"
        prefillStart={new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()}
        prefillDuration={3}
        currentUser={{ id: 7, email: 'user@example.com' }}
        onLoginPrompt={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: translations.en.createReservation }));

    await waitFor(() => {
      expect(createReservation).toHaveBeenCalledOnce();
      expect(createReservation.mock.calls[0][0]).toBe(1);
      expect(new Date(createReservation.mock.calls[0][2]).getTime() -
        new Date(createReservation.mock.calls[0][1]).getTime()).toBe(3 * 60 * 60 * 1000);
      expect(screen.getByText(translations.en.successCreated)).toBeTruthy();
    });
  });

  it('maps reservation conflict and unauthorized creation errors', async () => {
    const onLoginPrompt = vi.fn();
    const props = {
      lang: 'en' as const,
      currentUser: { id: 7, email: 'user@example.com' },
      onLoginPrompt,
    };
    const { unmount } = render(<ReservationsView {...props} />);
    createReservation.mockRejectedValueOnce({ errorCode: 'CHARGER_ALREADY_RESERVED' });
    fireEvent.click(await screen.findByRole('button', { name: translations.en.createReservation }));
    expect(await screen.findByText(translations.en.errorConflict)).toBeTruthy();
    unmount();

    render(<ReservationsView {...props} />);
    createReservation.mockRejectedValueOnce({ errorCode: 'UNAUTHORIZED' });
    fireEvent.click(await screen.findByRole('button', { name: translations.en.createReservation }));
    expect(await screen.findByText(translations.en.errorUnauthorized)).toBeTruthy();
    expect(onLoginPrompt).toHaveBeenCalledOnce();
  });

  it('prompts for login after an unauthorized cancellation', async () => {
    const onLoginPrompt = vi.fn();
    cancelReservation.mockRejectedValueOnce({ errorCode: 'UNAUTHORIZED' });
    render(
      <ReservationsView
        lang="en"
        currentUser={{ id: 7, email: 'user@example.com' }}
        onLoginPrompt={onLoginPrompt}
      />,
    );

    fireEvent.click(await screen.findByRole('button', { name: translations.en.cancel }));
    await waitFor(() => expect(onLoginPrompt).toHaveBeenCalledOnce());
  });

  it('disables cancellation for reservations that have already started', async () => {
    fetchReservations.mockResolvedValue([
      { ...futureReservation, startsAt: new Date(Date.now() - 60 * 60 * 1000).toISOString() },
    ]);
    renderReservations({ id: 7, email: 'user@example.com' });

    expect((await screen.findByRole('button', { name: translations.en.cancel }) as HTMLButtonElement).disabled).toBe(true);
  });
});
