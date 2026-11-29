import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service.js';
import { DatabaseService } from '../db/database.service.js';
import { ErrorCode } from '../common/api-exception.js';

describe('AuthService', () => {
  let service: AuthService;
  let mockDb: { query: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    mockDb = {
      query: vi.fn(),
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

  it('should reject invalid or expired session token', async () => {
    mockDb.query.mockResolvedValueOnce({
      rows: [{ isValid: false, userId: null, expirationDate: null }],
    });

    await expect(service.validateSession('expired-or-fake-token')).rejects.toMatchObject({
      errorCode: ErrorCode.UNAUTHORIZED,
    });
  });
});
