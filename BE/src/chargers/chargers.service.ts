import { Injectable, HttpStatus } from '@nestjs/common';
import { DatabaseService } from '../db/database.service.js';
import { ApiException, ErrorCode } from '../common/api-exception.js';

export interface Charger {
  id: number;
  code: string;
  name: string;
  location: string;
  power_kw: number;
  created_at: string;
}

@Injectable()
export class ChargersService {
  constructor(private readonly db: DatabaseService) {}

  async findAll(): Promise<Charger[]> {
    try {
      const result = await this.db.query<Charger>('SELECT id, code, name, location, power_kw, created_at FROM charger ORDER BY id ASC');
      return result.rows;
    } catch (error: any) {
      throw new ApiException(ErrorCode.INTERNAL_SERVER_ERROR, `Failed to fetch chargers: ${error.message}`, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }

  async findOne(id: number): Promise<Charger> {
    try {
      const result = await this.db.query<Charger>('SELECT id, code, name, location, power_kw, created_at FROM charger WHERE id = $1', [id]);
      if (result.rows.length === 0) {
        throw new ApiException(ErrorCode.CHARGER_NOT_FOUND, `Charger with ID ${id} not found`, HttpStatus.NOT_FOUND);
      }
      return result.rows[0];
    } catch (error: any) {
      if (error instanceof ApiException) throw error;
      throw new ApiException(ErrorCode.INTERNAL_SERVER_ERROR, `Failed to fetch charger: ${error.message}`, HttpStatus.INTERNAL_SERVER_ERROR);
    }
  }
}
