import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import pkg from 'pg';
const { Pool } = pkg;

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

  async query<T extends pkg.QueryResultRow = any>(text: string, params?: any[]): Promise<pkg.QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }
}
