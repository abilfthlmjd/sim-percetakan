import fs from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import * as schema from './schema.ts';

/**
 * Koneksi MySQL / MariaDB (XAMPP, dikelola lewat phpMyAdmin).
 * Atur melalui file .env: DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD.
 * Default XAMPP: host 127.0.0.1, port 3306, user root, tanpa password.
 */
console.log('[DB ENV CHECK]', {
  DB_HOST: process.env.DB_HOST ?? '(KOSONG)',
  DB_PORT: process.env.DB_PORT ?? '(KOSONG)',
  DB_USER: process.env.DB_USER ?? '(KOSONG)',
  DB_NAME: process.env.DB_NAME ?? '(KOSONG)',
  DB_PASSWORD_SET: Boolean(process.env.DB_PASSWORD),
});

const config = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME || 'kanan_printing_db',
};

export const pool = mysql.createPool({
  ...config,
  waitForConnections: true,
  connectionLimit: 10,
  connectTimeout: 15000,
  charset: 'utf8mb4',
});

export const db = drizzle(pool, { schema, mode: 'default' });

const SCHEMA_FILE = path.resolve(process.cwd(), 'database', 'kanan_printing_db.sql');

function readCreateTableStatements(): string[] {
  const raw = fs.readFileSync(SCHEMA_FILE, 'utf8');
  return raw
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(/;\s*(?:\n|$)/)
    .map((s) => s.trim())
    .filter((s) => /^CREATE\s+TABLE/i.test(s));
}

/**
 * Menyiapkan database saat server dijalankan:
 * 1. membuat database jika belum ada,
 * 2. membuat tabel yang belum ada dari database/kanan_printing_db.sql
 *    (sama dengan file yang dapat diimpor manual lewat phpMyAdmin).
 */
export async function initDatabase(): Promise<void> {
  try {
    const statements = readCreateTableStatements();

    for (const statement of statements) {
      await pool.query(statement);
    }

    console.log('Database berhasil disiapkan.');
  } catch (error) {
    console.error('Gagal menyiapkan database:', error);
    throw error;
  }
}