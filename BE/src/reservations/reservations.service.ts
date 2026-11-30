import { Injectable, HttpStatus } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';

export interface CreateReservationDto {
  chargerId: number;
  startsAt: string; // ISO string
  endsAt: string; // ISO string
}

export interface ReservationResponse {
  id: number;
  chargerId: number;
  chargerName?: string;
  chargerLocation?: string;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  isOwnedByCurrentUser: boolean;
}

type ReservationRow = Omit<ReservationResponse, 'isOwnedByCurrentUser'> & {
  userId: number;
};

@Injectable()
export class ReservationsService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(userId?: number): Promise<ReservationResponse[]> {
    try {
      const query = `
        SELECT r.id, r.charger_id as "chargerId", c.name as "chargerName", c.location as "chargerLocation",
               r.starts_at as "startsAt", r.ends_at as "endsAt", r.created_at as "createdAt",
               r.user_id as "userId"
        FROM reservation r
        JOIN charger c ON r.charger_id = c.id
        ORDER BY r.starts_at ASC
      `;
      const result = await this.db.query<ReservationRow>(query);
      return result.rows.map(({ userId: reservationUserId, ...reservation }) => ({
        ...reservation,
        isOwnedByCurrentUser: userId !== undefined && reservationUserId === userId,
      }));
    } catch (error: any) {
      throw new ApiException(
        ErrorCode.INTERNAL_SERVER_ERROR,
        `Failed to fetch reservations: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async create(dto: CreateReservationDto, userId: number): Promise<ReservationResponse> {
    const startsAtDate = new Date(dto.startsAt);
    const endsAtDate = new Date(dto.endsAt);

    if (isNaN(startsAtDate.getTime()) || isNaN(endsAtDate.getTime())) {
      throw new ApiException(
        ErrorCode.INVALID_DATE_FORMAT,
        'Invalid start or end date format',
        HttpStatus.BAD_REQUEST,
      );
    }

    const now = new Date();
    if (startsAtDate.getTime() < now.getTime() - 60 * 1000) {
      throw new ApiException(
        ErrorCode.START_TIME_IN_PAST,
        'Reservation cannot start in the past',
        HttpStatus.BAD_REQUEST,
      );
    }

    const diffHours = (endsAtDate.getTime() - startsAtDate.getTime()) / (3600 * 1000);
    if (diffHours < 1 || diffHours > 6) {
      throw new ApiException(
        ErrorCode.INVALID_DURATION,
        'Reservation duration must be between 1 and 6 full hours',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Check if charger exists
    const chargerCheck = await this.db.query('SELECT id, name, location FROM charger WHERE id = $1', [dto.chargerId]);
    if (chargerCheck.rows.length === 0) {
      throw new ApiException(
        ErrorCode.CHARGER_NOT_FOUND,
        `Charger with ID ${dto.chargerId} not found`,
        HttpStatus.NOT_FOUND,
      );
    }
    const charger = chargerCheck.rows[0];

    try {
      const query = `
        INSERT INTO reservation (charger_id, user_id, starts_at, ends_at)
        VALUES ($1, $2, $3, $4)
        RETURNING id, charger_id as "chargerId", starts_at as "startsAt", ends_at as "endsAt", created_at as "createdAt"
      `;
      const result = await this.db.query(query, [dto.chargerId, userId, startsAtDate.toISOString(), endsAtDate.toISOString()]);
      const created = result.rows[0];

      return {
        ...created,
        chargerName: charger.name,
        chargerLocation: charger.location,
        isOwnedByCurrentUser: true,
      };
    } catch (error: any) {
      if (error.code === '23P01' || (error.message && error.message.includes('reservation_no_overlap'))) {
        throw new ApiException(
          ErrorCode.CHARGER_ALREADY_RESERVED,
          'Selected time slot for this charger is already reserved',
          HttpStatus.CONFLICT,
        );
      }
      throw new ApiException(
        ErrorCode.INTERNAL_SERVER_ERROR,
        `Failed to create reservation: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }

  async remove(id: number, userId: number): Promise<{ success: boolean }> {
    try {
      const resCheck = await this.db.query('SELECT id, user_id, starts_at FROM reservation WHERE id = $1', [id]);
      if (resCheck.rows.length === 0) {
        throw new ApiException(
          ErrorCode.RESERVATION_NOT_FOUND,
          `Reservation with ID ${id} not found`,
          HttpStatus.NOT_FOUND,
        );
      }
      const reservation = resCheck.rows[0];
      if (reservation.user_id !== userId) {
        throw new ApiException(
          ErrorCode.FORBIDDEN,
          'You can only delete your own reservations',
          HttpStatus.FORBIDDEN,
        );
      }

      const now = new Date();
      if (new Date(reservation.starts_at).getTime() < now.getTime()) {
        throw new ApiException(
          ErrorCode.CANNOT_CANCEL_PAST_RESERVATION,
          'Cannot cancel a reservation that has already started or passed',
          HttpStatus.BAD_REQUEST,
        );
      }

      await this.db.query('DELETE FROM reservation WHERE id = $1 AND user_id = $2', [id, userId]);
      return { success: true };
    } catch (error: any) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(
        ErrorCode.INTERNAL_SERVER_ERROR,
        `Failed to delete reservation: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );
    }
  }
}
