import { afterEach, describe, it, expect, vi } from 'vitest';
import {
  cancelReservation,
  createReservation,
  deleteAccount,
  fetchBestWindow,
  fetchChargers,
  fetchEnergyMix,
  fetchReservations,
  formatUtcToLocal,
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
} from './api.js';

const response = (data: unknown, ok = true) => ({
  ok,
  json: vi.fn().mockResolvedValue(data),
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Frontend API & Date Utils', () => {
  it('fetches chargers, energy mix, and reservations', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response([{ id: 1 }]))
      .mockResolvedValueOnce(response([{ date: '2026-11-30' }]))
      .mockResolvedValueOnce(response([{ id: 2, isOwnedByCurrentUser: true }]));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchChargers()).resolves.toEqual([{ id: 1 }]);
    await expect(fetchEnergyMix()).resolves.toEqual([{ date: '2026-11-30' }]);
    await expect(fetchReservations()).resolves.toEqual([{ id: 2, isOwnedByCurrentUser: true }]);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('reports failures from public listing endpoints', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }));

    await expect(fetchChargers()).rejects.toThrow('Failed to fetch chargers');
    await expect(fetchEnergyMix()).rejects.toThrow('Failed to fetch energy mix');
    await expect(fetchReservations()).rejects.toThrow('Failed to fetch reservations');
  });

  it('fetches the best charging window and normalizes API errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ startsAt: '2026-11-30T10:00:00Z' }))
      .mockResolvedValueOnce(response({ errorCode: 'INVALID_DURATION', message: 'Invalid duration' }, false))
      .mockResolvedValueOnce(response({ errorCode: 'UNAVAILABLE' }, false));
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchBestWindow(2)).resolves.toEqual({ startsAt: '2026-11-30T10:00:00Z' });
    await expect(fetchBestWindow(0)).rejects.toMatchObject({
      errorCode: 'INVALID_DURATION',
      message: 'Invalid duration',
    });
    await expect(fetchBestWindow(3)).rejects.toMatchObject({
      errorCode: 'UNAVAILABLE',
      message: 'Failed to find best window',
    });
  });

  it('creates and cancels reservations, surfacing server errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ id: 1 }))
      .mockResolvedValueOnce(response({ errorCode: 'CONFLICT', message: 'Slot taken' }, false))
      .mockResolvedValueOnce(response({ success: true }))
      .mockResolvedValueOnce(response({ errorCode: 'UNAUTHORIZED' }, false));
    vi.stubGlobal('fetch', fetchMock);

    await expect(createReservation(2, 'start', 'end')).resolves.toEqual({ id: 1 });
    await expect(createReservation(2, 'start', 'end')).rejects.toMatchObject({
      errorCode: 'CONFLICT',
      message: 'Slot taken',
    });
    await expect(cancelReservation(1)).resolves.toBeUndefined();
    await expect(cancelReservation(1)).rejects.toMatchObject({
      errorCode: 'UNAUTHORIZED',
      message: 'Failed to cancel reservation',
    });
  });

  it('handles login and registration results and failures', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({ user: { id: 1 } }))
      .mockResolvedValueOnce(response({ errorCode: 'INVALID_CREDENTIALS' }, false))
      .mockResolvedValueOnce(response({ id: 2 }))
      .mockResolvedValueOnce(response({ message: 'Email is taken' }, false));
    vi.stubGlobal('fetch', fetchMock);

    await expect(loginUser('user@example.com', 'secret')).resolves.toEqual({ id: 1 });
    await expect(loginUser('user@example.com', 'wrong')).rejects.toMatchObject({
      errorCode: 'INVALID_CREDENTIALS',
      message: 'Login failed',
    });
    await expect(registerUser('new@example.com', 'secret')).resolves.toEqual({ id: 2 });
    await expect(registerUser('new@example.com', 'secret')).rejects.toMatchObject({
      errorCode: undefined,
      message: 'Email is taken',
    });
  });

  it('logs out, resolves the current user, and handles absent sessions or network errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({ user: { id: 1 } }))
      .mockResolvedValueOnce(response({}, false))
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(logoutUser()).resolves.toBeUndefined();
    await expect(getCurrentUser()).resolves.toEqual({ id: 1 });
    await expect(getCurrentUser()).resolves.toBeNull();
    await expect(getCurrentUser()).resolves.toBeNull();
  });

  it('deletes the account and surfaces errors', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(response({}))
      .mockResolvedValueOnce(response({ errorCode: 'FORBIDDEN' }, false));
    vi.stubGlobal('fetch', fetchMock);

    await expect(deleteAccount()).resolves.toBeUndefined();
    await expect(deleteAccount()).rejects.toMatchObject({
      errorCode: 'FORBIDDEN',
      message: 'Failed to delete account',
    });
  });

  describe('formatUtcToLocal', () => {
    it('returns empty string for empty input', () => {
      expect(formatUtcToLocal('')).toBe('');
    });

    it('formats a valid UTC date string into locale string', () => {
      const utc = '2026-11-28T14:00:00Z';
      const formatted = formatUtcToLocal(utc);
      expect(formatted).toBeTruthy();
      expect(typeof formatted).toBe('string');
      expect(formatted.length).toBeGreaterThan(0);
    });

    it('returns the platform invalid-date string for an invalid date', () => {
      expect(formatUtcToLocal('invalid-date-string')).toBe('Invalid Date');
    });
  });
});
