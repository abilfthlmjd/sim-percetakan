import {
  boolean,
  customType,
  int,
  json,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/mysql-core';
import type { DesignFileMeta } from '../types/index.ts';

// File desain disimpan sebagai LONGBLOB di MySQL (maks. 20 MB per file).
const longblob = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'longblob';
  },
});

export const users = mysqlTable('users', {
  id: int('id').primaryKey().autoincrement(),
  uid: varchar('uid', { length: 128 }).unique(),
  email: varchar('email', { length: 190 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  role: varchar('role', { length: 30 }).notNull().default('Admin'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const pelanggan = mysqlTable('pelanggan', {
  id: varchar('id', { length: 32 }).primaryKey(),
  nama: varchar('nama', { length: 150 }).notNull(),
  noHp: varchar('no_hp', { length: 32 }).notNull(),
  alamat: varchar('alamat', { length: 255 }),
  createdAt: timestamp('created_at').defaultNow(),
});

export const produk = mysqlTable('produk', {
  id: varchar('id', { length: 32 }).primaryKey(),
  nama: varchar('nama', { length: 150 }).notNull(),
  kategori: varchar('kategori', { length: 80 }).notNull(),
  satuan: varchar('satuan', { length: 40 }).notNull(),
  harga: int('harga').notNull().default(0),
  deskripsi: text('deskripsi'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const designFiles = mysqlTable('design_files', {
  fileId: varchar('file_id', { length: 64 }).primaryKey(),
  fileName: varchar('file_name', { length: 255 }).notNull(),
  fileSize: int('file_size').notNull(),
  fileType: varchar('file_type', { length: 120 }).notNull(),
  extension: varchar('extension', { length: 16 }).notNull(),
  uploadedAt: varchar('uploaded_at', { length: 40 }).notNull(),
  data: longblob('data').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const pesanan = mysqlTable('pesanan', {
  id: varchar('id', { length: 32 }).primaryKey(),
  pelangganId: varchar('pelanggan_id', { length: 32 }).notNull(),
  namaPelanggan: varchar('nama_pelanggan', { length: 150 }).notNull(),
  noHpPelanggan: varchar('no_hp_pelanggan', { length: 32 }),
  alamatPelanggan: varchar('alamat_pelanggan', { length: 255 }),
  produkId: varchar('produk_id', { length: 32 }).notNull(),
  namaProduk: varchar('nama_produk', { length: 150 }).notNull(),
  isCustomProduk: boolean('is_custom_produk').notNull().default(false),
  customProdukNama: varchar('custom_produk_nama', { length: 150 }),
  customProdukDeskripsi: text('custom_produk_deskripsi'),
  ukuran: varchar('ukuran', { length: 255 }).notNull(),
  jumlah: int('jumlah').notNull(),
  hargaSatuan: int('harga_satuan').notNull().default(0),
  totalHarga: int('total_harga').notNull().default(0),
  tanggalPesanan: varchar('tanggal_pesanan', { length: 40 }).notNull(),
  deadline: varchar('deadline', { length: 40 }).notNull(),
  spesifikasi: text('spesifikasi'),
  catatan: text('catatan').notNull(),
  status: varchar('status', { length: 40 }).notNull(),
  sumberOrder: varchar('sumber_order', { length: 40 }),
  statusDesain: varchar('status_desain', { length: 40 }),
  designFileMeta: json('design_file_meta').$type<DesignFileMeta | null>(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const pembayaran = mysqlTable('pembayaran', {
  id: varchar('id', { length: 32 }).primaryKey(),
  nomorPesanan: varchar('nomor_pesanan', { length: 32 }).notNull(),
  namaPelanggan: varchar('nama_pelanggan', { length: 150 }).notNull(),
  totalTagihan: int('total_tagihan').notNull().default(0),
  jumlahDibayar: int('jumlah_dibayar').notNull().default(0),
  sisaPembayaran: int('sisa_pembayaran').notNull().default(0),
  metodePembayaran: varchar('metode_pembayaran', { length: 40 }).notNull(),
  statusPembayaran: varchar('status_pembayaran', { length: 40 }).notNull(),
  tanggalPembayaran: varchar('tanggal_pembayaran', { length: 40 }).notNull(),
  catatan: text('catatan'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const produksi = mysqlTable('produksi', {
  id: varchar('id', { length: 64 }).primaryKey(),
  nomorPesanan: varchar('nomor_pesanan', { length: 32 }).notNull(),
  namaPelanggan: varchar('nama_pelanggan', { length: 150 }).notNull(),
  produk: varchar('produk', { length: 255 }).notNull(),
  jumlah: int('jumlah').notNull(),
  ukuran: varchar('ukuran', { length: 255 }).notNull(),
  deadline: varchar('deadline', { length: 40 }).notNull(),
  statusProduksi: varchar('status_produksi', { length: 40 }).notNull(),
  petugas: varchar('petugas', { length: 150 }),
  catatan: text('catatan'),
  updatedAt: varchar('updated_at', { length: 40 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const stokBahan = mysqlTable('stok_bahan', {
  id: varchar('id', { length: 32 }).primaryKey(),
  namaBahan: varchar('nama_bahan', { length: 150 }).notNull(),
  kategori: varchar('kategori', { length: 80 }).notNull(),
  jumlah: int('jumlah').notNull().default(0),
  satuan: varchar('satuan', { length: 40 }).notNull(),
  statusStok: varchar('status_stok', { length: 40 }).notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const appMeta = mysqlTable('app_meta', {
  key: varchar('key', { length: 100 }).primaryKey(),
  value: text('value').notNull(),
});
