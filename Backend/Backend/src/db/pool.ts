import { Pool as PgPool, type PoolClient, type QueryResult } from 'pg';
import { env } from '../config/env';

export type RowDataPacket = Record<string, any>;

export interface ResultSetHeader {
  insertId: number;
  affectedRows: number;
}

function convertPlaceholders(sql: string): string {
  let index = 0;
  let inSingleQuote = false;
  let out = '';
  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        out += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (ch === '?' && !inSingleQuote) {
      index += 1;
      out += `$${index}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function formatResult<T>(sql: string, result: QueryResult<any>): [T, any] {
  const trimmed = sql.trimStart().toUpperCase();
  const isMutation =
    trimmed.startsWith('INSERT') ||
    trimmed.startsWith('UPDATE') ||
    trimmed.startsWith('DELETE');

  if (isMutation) {
    const header: ResultSetHeader = {
      insertId: result.rows[0]?.id !== undefined ? Number(result.rows[0].id) : 0,
      affectedRows: result.rowCount ?? 0
    };
    return [header as unknown as T, result.fields];
  }

  return [result.rows as unknown as T, result.fields];
}

export class PoolConnection {
  constructor(private readonly client: PoolClient) {}

  async execute<T = RowDataPacket[]>(
    sql: string,
    params: unknown[] = []
  ): Promise<[T, any]> {
    const pgSql = convertPlaceholders(sql);
    const result = await this.client.query(pgSql, params);
    return formatResult<T>(sql, result);
  }

  async query<T = RowDataPacket[]>(
    sql: string,
    params: unknown[] = []
  ): Promise<[T, any]> {
    return this.execute<T>(sql, params);
  }

  async beginTransaction(): Promise<void> {
    await this.client.query('BEGIN');
  }

  async commit(): Promise<void> {
    await this.client.query('COMMIT');
  }

  async rollback(): Promise<void> {
    await this.client.query('ROLLBACK');
  }

  release(): void {
    this.client.release();
  }
}

const pgPool = new PgPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  max: env.DB_CONNECTION_LIMIT
});

export const pool = {
  async execute<T = RowDataPacket[]>(
    sql: string,
    params: unknown[] = []
  ): Promise<[T, any]> {
    const pgSql = convertPlaceholders(sql);
    const result = await pgPool.query(pgSql, params);
    return formatResult<T>(sql, result);
  },

  async query<T = RowDataPacket[]>(
    sql: string,
    params: unknown[] = []
  ): Promise<[T, any]> {
    return this.execute<T>(sql, params);
  },

  async getConnection(): Promise<PoolConnection> {
    const client = await pgPool.connect();
    return new PoolConnection(client);
  },

  async end(): Promise<void> {
    await pgPool.end();
  }
};
