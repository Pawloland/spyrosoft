import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import pkg from 'pg';
const { Pool } = pkg;

export interface DatabaseTransaction {
  query<T extends pkg.QueryResultRow = any>(
    text: string,
    params?: any[],
  ): Promise<pkg.QueryResult<T>>;
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private pool: pkg.Pool;

  constructor() {
    this.pool = new Pool({
      host: process.env.POSTGRES_HOST || 'postgres',
      port: parseInt(process.env.PGPORT || '5432', 10),
      user: process.env.POSTGRES_USER || 'docker',
      password: process.env.POSTGRES_PASSWORD || 'docker',
      database: process.env.POSTGRES_DB || 'db',
    });
  }

  async onModuleInit() {
    const client = await this.pool.connect();
    try {
      await client.query('SELECT 1');
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  async transaction<T>(callback: (transaction: DatabaseTransaction) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback({
        query: (text, params) => client.query(text, params),
      });
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          'Database transaction failed and could not be rolled back',
        );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async query<T extends pkg.QueryResultRow = any>(text: string, params?: any[]): Promise<pkg.QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }
}
