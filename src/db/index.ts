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
    const admin = await mysql.createConnection({
      host: config.host,
      port: config.port,
      user: config.user,
      password: config.password,
    });
    try {
      await admin.query(
        `CREATE DATABASE IF NOT EXISTS \`${config.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
      );
      // File desain hingga 20 MB disimpan di kolom LONGBLOB: naikkan batas paket jika diizinkan.
      try {
        await admin.query('SET GLOBAL max_allowed_packet = 67108864');
      } catch {
        console.warn(
          'Peringatan: tidak dapat mengubah max_allowed_packet. Atur max_allowed_packet=64M di my.ini XAMPP agar unggah file desain 20 MB berhasil.'
        );
      }
    } finally {
      await admin.end();
    }

    for (const statement of readCreateTableStatements()) {
      await pool.query(statement);
    }
  } catch (error) {
    throw new Error(
      `Tidak dapat terhubung ke MySQL (${config.host}:${config.port}, database "${config.database}"). ` +
        'Pastikan modul MySQL pada XAMPP sudah Start dan isi file .env sudah benar.',
      { cause: error }
    );
  }
}
