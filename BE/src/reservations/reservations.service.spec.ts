import { Test, TestingModule } from '@nestjs/testing';
import { ReservationsService } from './reservations.service.js';
import { DatabaseService } from '../db/database.service.js';
import { ErrorCode } from '../common/api-exception.js';

describe('ReservationsService', () => {
  let service: ReservationsService;
  let mockDb: { query: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockDb = {
      query: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ReservationsService,
        {
          provide: DatabaseService,
          useValue: mockDb,
        },
      ],
    }).compile();

    service = module.get<ReservationsService>(ReservationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('marks reservations as owned only when the current user matches', async () => {
    const rows = [
      { id: 1, chargerId: 2, chargerName: 'CP-02', chargerLocation: 'London', startsAt: '2026-12-01T10:00:00Z', endsAt: '2026-12-01T11:00:00Z', createdAt: '2026-11-30T10:00:00Z', userId: 7 },
      { id: 2, chargerId: 3, chargerName: 'CP-03', chargerLocation: 'Leeds', startsAt: '2026-12-01T12:00:00Z', endsAt: '2026-12-01T13:00:00Z', createdAt: '2026-11-30T10:00:00Z', userId: 8 },
    ];
    mockDb.query.mockResolvedValue({ rows });

    const loggedInReservations = await service.findAll(7);
    expect(loggedInReservations.map(({ isOwnedByCurrentUser }) => isOwnedByCurrentUser)).toEqual([true, false]);

    const anonymousReservations = await service.findAll();
    expect(anonymousReservations.map(({ isOwnedByCurrentUser }) => isOwnedByCurrentUser)).toEqual([false, false]);
    expect(anonymousReservations[0]).not.toHaveProperty('userId');
  });

  it('wraps reservation listing database failures', async () => {
    mockDb.query.mockRejectedValue(new Error('database unavailable'));

    await expect(service.findAll(1)).rejects.toMatchObject({
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  });

  it('rejects malformed reservation dates', async () => {
    await expect(
      service.create({ chargerId: 1, startsAt: 'not-a-date', endsAt: 'also-not-a-date' }, 1),
    ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_DATE_FORMAT });
  });

  it('should reject reservations starting in the past', async () => {
    const pastStart = new Date(Date.now() - 3600 * 1000).toISOString();
    const futureEnd = new Date(Date.now() + 3600 * 1000).toISOString();

    await expect(
      service.create(
        {
          chargerId: 1,
          startsAt: pastStart,
          endsAt: futureEnd,
        },
        1,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.START_TIME_IN_PAST });
  });

  it('should reject reservations with duration shorter than 1 hour or longer than 6 hours', async () => {
    const now = Date.now();
    const start = new Date(now + 3600 * 1000).toISOString();
    const tooShortEnd = new Date(now + 1800 * 1000).toISOString(); // 30 mins
    const tooLongEnd = new Date(now + 8 * 3600 * 1000).toISOString(); // 7 hours

    await expect(
      service.create(
        {
          chargerId: 1,
          startsAt: start,
          endsAt: tooShortEnd,
        },
        1,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_DURATION });

    await expect(
      service.create(
        {
          chargerId: 1,
          startsAt: start,
          endsAt: tooLongEnd,
        },
        1,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.INVALID_DURATION });
  });

  it('should reject creation if charger is not found', async () => {
    const start = new Date(Date.now() + 3600 * 1000).toISOString();
    const end = new Date(Date.now() + 3 * 3600 * 1000).toISOString();

    mockDb.query.mockResolvedValueOnce({ rows: [] }); // charger not found

    await expect(
      service.create(
        {
          chargerId: 999,
          startsAt: start,
          endsAt: end,
        },
        1,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.CHARGER_NOT_FOUND });
  });

  it('should handle database overlap exclusion constraint violation with CHARGER_ALREADY_RESERVED', async () => {
    const start = new Date(Date.now() + 3600 * 1000).toISOString();
    const end = new Date(Date.now() + 3 * 3600 * 1000).toISOString();

    mockDb.query.mockResolvedValueOnce({
      rows: [{ id: 1, name: 'CP-01', location: 'London' }],
    }); // charger found
    const overlapError = new Error('conflicting key value violates exclusion constraint "reservation_no_overlap"');
    (overlapError as any).code = '23P01';
    mockDb.query.mockRejectedValueOnce(overlapError);

    await expect(
      service.create(
        {
          chargerId: 1,
          startsAt: start,
          endsAt: end,
        },
        1,
      ),
    ).rejects.toMatchObject({ errorCode: ErrorCode.CHARGER_ALREADY_RESERVED });
  });

  it('creates a reservation with the current user ownership flag', async () => {
    const startsAt = new Date(Date.now() + 3600 * 1000).toISOString();
    const endsAt = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    mockDb.query
      .mockResolvedValueOnce({ rows: [{ id: 1, name: 'CP-01', location: 'London' }] })
      .mockResolvedValueOnce({
        rows: [{ id: 10, chargerId: 1, startsAt, endsAt, createdAt: new Date().toISOString() }],
      });

    await expect(service.create({ chargerId: 1, startsAt, endsAt }, 4)).resolves.toMatchObject({
      chargerName: 'CP-01',
      chargerLocation: 'London',
      isOwnedByCurrentUser: true,
    });
  });

  it('wraps reservation insert failures that are not overlap conflicts', async () => {
    const startsAt = new Date(Date.now() + 3600 * 1000).toISOString();
    const endsAt = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
    mockDb.query
      .mockResolvedValueOnce({ rows: [{ id: 1, name: 'CP-01', location: 'London' }] })
      .mockRejectedValueOnce(new Error('insert failed'));

    await expect(service.create({ chargerId: 1, startsAt, endsAt }, 4)).rejects.toMatchObject({
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  });

  it('should prevent deleting a reservation owned by another user', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [
        {
          id: 10,
          user_id: 2, // owned by user 2
          startsAt: new Date(Date.now() + 3600 * 1000).toISOString(),
        },
      ],
    });

    // User 1 tries to delete
    await expect(service.remove(10, 1)).rejects.toMatchObject({
      errorCode: ErrorCode.FORBIDDEN,
    });
  });

  it('rejects deleting a missing reservation and a reservation that has started', async () => {
    mockDb.query.mockResolvedValueOnce({ rows: [] });
    await expect(service.remove(99, 1)).rejects.toMatchObject({
      errorCode: ErrorCode.RESERVATION_NOT_FOUND,
    });

    mockDb.query.mockResolvedValueOnce({
      rows: [{ id: 10, user_id: 1, starts_at: new Date(Date.now() - 1000).toISOString() }],
    });
    await expect(service.remove(10, 1)).rejects.toMatchObject({
      errorCode: ErrorCode.CANNOT_CANCEL_PAST_RESERVATION,
    });
  });

  it('deletes an owned future reservation and wraps database failures', async () => {
    mockDb.query
      .mockResolvedValueOnce({
        rows: [{ id: 10, user_id: 1, starts_at: new Date(Date.now() + 3600 * 1000).toISOString() }],
      })
      .mockResolvedValueOnce({ rows: [] });
    await expect(service.remove(10, 1)).resolves.toEqual({ success: true });

    mockDb.query.mockRejectedValueOnce(new Error('database unavailable'));
    await expect(service.remove(10, 1)).rejects.toMatchObject({
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  });
});
