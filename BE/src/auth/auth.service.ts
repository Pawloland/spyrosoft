import { Injectable, HttpStatus } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export interface AuthUser {
  id: number;
  email: string;
}

export interface SessionResult {
  sessionToken: string;
  expirationDate: Date;
  user: AuthUser;
}

@Injectable()
export class AuthService {
  private readonly sessionExpiryDays = parseInt(process.env.SESSION_EXPIRY_DAYS || '7', 10);

  constructor(private readonly db: DatabaseService) {}

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
  }

  private verifyPassword(password: string, storedHash: string): boolean {
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return false;
    const keyBuffer = Buffer.from(key, 'hex');
    const derivedKey = scryptSync(password, salt, 64);
    return timingSafeEqual(keyBuffer, derivedKey);
  }

  async register(email: string, password: string): Promise<AuthUser> {
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password || password.length < 6) {
      throw new ApiException(
        ErrorCode.INVALID_INPUT,
        'Email and password (minimum 6 characters) are required',
        HttpStatus.BAD_REQUEST,
      );
    }

    const existing = await this.db.query('SELECT id FROM app_user WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      throw new ApiException(
        ErrorCode.USER_ALREADY_EXISTS,
        'User with this email already exists',
        HttpStatus.CONFLICT,
      );
    }

    const passwordHash = this.hashPassword(password);
    const result = await this.db.query(
      'INSERT INTO app_user (email, password_hash) VALUES ($1, $2) RETURNING id, email',
      [cleanEmail, passwordHash],
    );

    return result.rows[0];
  }

  async login(email: string, password: string, timezone: string = 'UTC'): Promise<SessionResult> {
    const cleanEmail = email?.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new ApiException(
        ErrorCode.INVALID_CREDENTIALS,
        'Email and password are required',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const userResult = await this.db.query(
      'SELECT id, email, password_hash FROM app_user WHERE email = $1',
      [cleanEmail],
    );

    if (userResult.rows.length === 0) {
      throw new ApiException(
        ErrorCode.INVALID_CREDENTIALS,
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const userRow = userResult.rows[0];
    const isMatch = this.verifyPassword(password, userRow.password_hash);
    if (!isMatch) {
      throw new ApiException(
        ErrorCode.INVALID_CREDENTIALS,
        'Invalid email or password',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const sessionRes = await this.db.query(
      'SELECT session_token as "sessionToken", expiration_date as "expirationDate" FROM create_session($1, $2, 0, 0, $3)',
      [userRow.id, this.sessionExpiryDays, timezone],
    );

    const session = sessionRes.rows[0];
    return {
      sessionToken: session.sessionToken,
      expirationDate: new Date(session.expirationDate),
      user: {
        id: userRow.id,
        email: userRow.email,
      },
    };
  }

  async validateSession(sessionToken: string, timezone: string = 'UTC'): Promise<{ user: AuthUser; expirationDate: Date }> {
    if (!sessionToken) {
      throw new ApiException(
        ErrorCode.UNAUTHORIZED,
        'Authentication required',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const res = await this.db.query(
      'SELECT is_valid as "isValid", user_id as "userId", expiration_date as "expirationDate" FROM check_session($1, $2, 0, 0, $3)',
      [sessionToken, this.sessionExpiryDays, timezone],
    );

    const check = res.rows[0];
    if (!check || !check.isValid || !check.userId) {
      throw new ApiException(
        ErrorCode.UNAUTHORIZED,
        'Session expired or invalid, please log in again',
        HttpStatus.UNAUTHORIZED,
      );
    }

    const userRes = await this.db.query('SELECT id, email FROM app_user WHERE id = $1', [check.userId]);
    if (userRes.rows.length === 0) {
      throw new ApiException(
        ErrorCode.UNAUTHORIZED,
        'User associated with session not found',
        HttpStatus.UNAUTHORIZED,
      );
    }

    return {
      user: userRes.rows[0],
      expirationDate: new Date(check.expirationDate),
    };
  }

  async logout(sessionToken: string): Promise<boolean> {
    if (!sessionToken) return false;
    const res = await this.db.query('SELECT delete_session($1) as "deleted"', [sessionToken]);
    return res.rows[0]?.deleted || false;
  }

  async deleteAccount(userId: number): Promise<boolean> {
    return this.db.transaction(async (transaction) => {
      await transaction.query('DELETE FROM user_session WHERE user_id = $1', [userId]);
      await transaction.query('DELETE FROM reservation WHERE user_id = $1', [userId]);
      const result = await transaction.query('DELETE FROM app_user WHERE id = $1', [userId]);
      return (result.rowCount ?? 0) > 0;
    });
  }
}
