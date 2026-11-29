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
});
