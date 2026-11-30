import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { DatabaseService } from '../db/database.service.js';
import { ErrorCode } from '../common/api-exception.js';

describe('AuthService', () => {
  let service: AuthService;
  let mockDb: {
    query: ReturnType<typeof vi.fn>;
    transaction: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    mockDb = {
      query: vi.fn(),
      transaction: vi.fn(async (callback) => callback({ query: mockDb.query })),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: DatabaseService,
          useValue: mockDb,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should hash password and verify it correctly', async () => {
    const rawPass = 'SecretPassword123!';
    const hashed = (service as any).hashPassword(rawPass);

    expect(hashed).toContain(':');
    expect((service as any).verifyPassword(rawPass, hashed)).toBe(true);
    expect((service as any).verifyPassword('WrongPassword', hashed)).toBe(false);
  });

  it('should reject registration if email is invalid or password too short', async () => {
    await expect(service.register('', '123456')).rejects.toMatchObject({
      errorCode: ErrorCode.INVALID_INPUT,
    });

    await expect(service.register('user@test.com', '12345')).rejects.toMatchObject({
      errorCode: ErrorCode.INVALID_INPUT,
    });
  });

  it('should reject registration if user already exists', async () => {
    mockDb.query.mockResolvedValueOnce({ rows: [{ id: 1 }] }); // existing user found

    await expect(service.register('existing@test.com', 'password123')).rejects.toMatchObject({
      errorCode: ErrorCode.USER_ALREADY_EXISTS,
    });
  });

  it('normalizes and stores new users with a salted password hash', async () => {
    mockDb.query
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ id: 4, email: 'new@test.com' }] });

    await expect(service.register(' New@Test.com ', 'password123')).resolves.toEqual({
      id: 4,
      email: 'new@test.com',
    });

    const [insert, params] = mockDb.query.mock.calls[1];
    expect(insert).toContain('INSERT INTO app_user');
    expect(params[0]).toBe('new@test.com');
    expect(params[1]).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
    expect((service as any).verifyPassword('password123', params[1])).toBe(true);
  });

  it('rejects missing credentials, unknown users, and incorrect passwords on login', async () => {
    await expect(service.login('', 'secret')).rejects.toMatchObject({
      errorCode: ErrorCode.INVALID_CREDENTIALS,
    });

    mockDb.query.mockResolvedValueOnce({ rows: [] });
    await expect(service.login('missing@test.com', 'secret')).rejects.toMatchObject({
      errorCode: ErrorCode.INVALID_CREDENTIALS,
    });

    const hash = (service as any).hashPassword('correct-password');
    mockDb.query.mockResolvedValueOnce({
      rows: [{ id: 4, email: 'user@test.com', password_hash: hash }],
    });
    await expect(service.login('user@test.com', 'wrong-password')).rejects.toMatchObject({
      errorCode: ErrorCode.INVALID_CREDENTIALS,
    });
  });

  it('creates a normalized login session and validates its user', async () => {
    const hash = (service as any).hashPassword('correct-password');
    const expirationDate = '2026-12-01T10:00:00.000Z';
    mockDb.query
      .mockResolvedValueOnce({
        rows: [{ id: 4, email: 'user@test.com', password_hash: hash }],
      })
      .mockResolvedValueOnce({
        rows: [{ sessionToken: 'session-token', expirationDate }],
      })
      .mockResolvedValueOnce({
        rows: [{ isValid: true, userId: 4, expirationDate }],
      })
      .mockResolvedValueOnce({ rows: [{ id: 4, email: 'user@test.com' }] });

    const session = await service.login(' USER@Test.com ', 'correct-password', 'Europe/London');
    expect(session.user).toEqual({ id: 4, email: 'user@test.com' });
    expect(session.sessionToken).toBe('session-token');
    expect(session.expirationDate).toEqual(new Date(expirationDate));
    expect(mockDb.query.mock.calls[1][1]).toEqual([4, expect.any(Number), 'Europe/London']);

    await expect(service.validateSession('session-token', 'Europe/London')).resolves.toEqual({
      user: { id: 4, email: 'user@test.com' },
      expirationDate: new Date(expirationDate),
    });
  });

  it('should reject invalid or expired session token', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [{ isValid: false, userId: null, expirationDate: null }],
    });

    await expect(service.validateSession('expired-or-fake-token')).rejects.toMatchObject({
      errorCode: ErrorCode.UNAUTHORIZED,
    });
  });

  it('rejects a missing session token and a session with no associated user', async () => {
    await expect(service.validateSession('')).rejects.toMatchObject({
      errorCode: ErrorCode.UNAUTHORIZED,
    });

    mockDb.query
      .mockResolvedValueOnce({
        rows: [{ isValid: true, userId: 4, expirationDate: '2026-12-01T10:00:00.000Z' }],
      })
      .mockResolvedValueOnce({ rows: [] });
    await expect(service.validateSession('orphaned-session')).rejects.toMatchObject({
      errorCode: ErrorCode.UNAUTHORIZED,
    });
  });

  it('logs out only when a token exists and deletes the account and related records transactionally', async () => {
    await expect(service.logout('')).resolves.toBe(false);
    mockDb.query
      .mockResolvedValueOnce({ rows: [{ deleted: true }] })
      .mockResolvedValueOnce({ rows: [{ deleted: false }] })
      .mockResolvedValueOnce({ rows: [{ deleted: false }] })
      .mockResolvedValueOnce({ rows: [], rowCount: 1 })
      .mockResolvedValueOnce({ rows: [{ deleted: false }] });

    await expect(service.logout('token')).resolves.toBe(true);
    await expect(service.deleteAccount(4)).resolves.toBe(true);
    expect(mockDb.query.mock.calls.slice(1, 4)).toEqual([
      ['DELETE FROM user_session WHERE user_id = $1', [4]],
      ['DELETE FROM reservation WHERE user_id = $1', [4]],
      ['DELETE FROM app_user WHERE id = $1', [4]],
    ]);
    expect(mockDb.transaction).toHaveBeenCalledOnce();
    await expect(service.logout('other-token')).resolves.toBe(false);
    mockDb.query
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 })
      .mockResolvedValueOnce({ rows: [], rowCount: 0 });
    await expect(service.deleteAccount(5)).resolves.toBe(false);
  });
});
