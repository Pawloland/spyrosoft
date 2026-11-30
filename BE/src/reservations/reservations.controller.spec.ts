import { ReservationsController } from './reservations.controller.js';
import type { ReservationsService } from './reservations.service.js';
import type { AuthService } from '../auth/auth.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';

describe('ReservationsController', () => {
  let controller: ReservationsController;
  let reservationsService: { findAll: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn>; remove: ReturnType<typeof vi.fn> };
  let authService: { validateSession: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    reservationsService = {
      findAll: vi.fn().mockResolvedValue([]),
      create: vi.fn(),
      remove: vi.fn(),
    };
    authService = { validateSession: vi.fn() };
    controller = new ReservationsController(
      reservationsService as unknown as ReservationsService,
      authService as unknown as AuthService,
    );
  });

  it('passes the authenticated user id for a valid cookie session', async () => {
    authService.validateSession.mockResolvedValue({ user: { id: 42, email: 'user@example.com' } });

    await controller.findAll({
      cookies: { session_token: 'valid-cookie-token' },
      headers: {},
    } as never);

    expect(authService.validateSession).toHaveBeenCalledWith('valid-cookie-token');
    expect(reservationsService.findAll).toHaveBeenCalledWith(42);
  });

  it('uses the session header and treats an invalid token as anonymous', async () => {
    authService.validateSession.mockRejectedValue(
      new ApiException(ErrorCode.UNAUTHORIZED, 'expired'),
    );

    await controller.findAll({
      cookies: {},
      headers: { 'x-session-token': 'expired-token' },
    } as never);

    expect(reservationsService.findAll).toHaveBeenCalledWith(undefined);
  });

  it('propagates unexpected session validation failures', async () => {
    const databaseError = new Error('database unavailable');
    authService.validateSession.mockRejectedValue(databaseError);

    await expect(controller.findAll({
      cookies: {},
      headers: { 'x-session-token': 'token' },
    } as never)).rejects.toBe(databaseError);
  });

  it('lists anonymously when no token is present', async () => {
    await controller.findAll({ cookies: {}, headers: {} } as never);

    expect(authService.validateSession).not.toHaveBeenCalled();
    expect(reservationsService.findAll).toHaveBeenCalledWith(undefined);
  });

  it('creates and removes reservations using the validated user id', async () => {
    authService.validateSession.mockResolvedValue({ user: { id: 42, email: 'user@example.com' } });
    reservationsService.create.mockResolvedValue({ id: 3 });
    reservationsService.remove.mockResolvedValue({ success: true });

    const req = {
      cookies: {},
      headers: { 'x-session-token': 'session-token' },
    };
    const dto = { chargerId: 1, startsAt: 'start', endsAt: 'end' };

    await expect(controller.create(dto, req as never)).resolves.toEqual({ id: 3 });
    await expect(controller.remove(3, req as never)).resolves.toEqual({ success: true });
    expect(reservationsService.create).toHaveBeenCalledWith(dto, 42);
    expect(reservationsService.remove).toHaveBeenCalledWith(3, 42);
  });
});
