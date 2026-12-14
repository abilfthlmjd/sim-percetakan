-- ============================================================================
-- DATABASE : kanan_printing_db
-- Aplikasi : KANAN COPYING & PRINTING (SIM Percetakan)
-- Engine   : MySQL 8.0+ / MariaDB 10.4+ (kompatibel XAMPP + phpMyAdmin)
-- Cara pakai: phpMyAdmin > tab Import > pilih file ini > Go.
--             (Server juga membuat tabel ini otomatis saat pertama dijalankan.)
-- Catatan   : Data contoh (pelanggan, produk, pesanan, dll.) diisi otomatis oleh
--             aplikasi pada permintaan pertama jika tabel masih kosong.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `kanan_printing_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `kanan_printing_db`;

-- 1. Akun Admin (email diizinkan masuk lewat Google/Firebase Auth)
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `uid` VARCHAR(128) NULL,
  `email` VARCHAR(190) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `role` VARCHAR(30) NOT NULL DEFAULT 'Admin',
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_uid_unique` (`uid`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Data pelanggan
CREATE TABLE IF NOT EXISTS `pelanggan` (
  `id` VARCHAR(32) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `no_hp` VARCHAR(32) NOT NULL,
  `alamat` VARCHAR(255) NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pelanggan_no_hp` (`no_hp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Produk / jasa
CREATE TABLE IF NOT EXISTS `produk` (
  `id` VARCHAR(32) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `kategori` VARCHAR(80) NOT NULL,
  `satuan` VARCHAR(40) NOT NULL,
  `harga` INT NOT NULL DEFAULT 0,
  `deskripsi` TEXT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. File desain (isi file disimpan sebagai LONGBLOB, maks. 20 MB)
CREATE TABLE IF NOT EXISTS `design_files` (
  `file_id` VARCHAR(64) NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_size` INT NOT NULL,
  `file_type` VARCHAR(120) NOT NULL,
  `extension` VARCHAR(16) NOT NULL,
  `uploaded_at` VARCHAR(40) NOT NULL,
  `data` LONGBLOB NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`file_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Pesanan
CREATE TABLE IF NOT EXISTS `pesanan` (
  `id` VARCHAR(32) NOT NULL,
  `pelanggan_id` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `no_hp_pelanggan` VARCHAR(32) NULL,
  `alamat_pelanggan` VARCHAR(255) NULL,
  `produk_id` VARCHAR(32) NOT NULL,
  `nama_produk` VARCHAR(150) NOT NULL,
  `is_custom_produk` TINYINT(1) NOT NULL DEFAULT 0,
  `custom_produk_nama` VARCHAR(150) NULL,
  `custom_produk_deskripsi` TEXT NULL,
  `ukuran` VARCHAR(255) NOT NULL,
  `jumlah` INT NOT NULL,
  `harga_satuan` INT NOT NULL DEFAULT 0,
  `total_harga` INT NOT NULL DEFAULT 0,
  `tanggal_pesanan` VARCHAR(40) NOT NULL,
  `deadline` VARCHAR(40) NOT NULL,
  `spesifikasi` TEXT NULL,
  `catatan` TEXT NOT NULL,
  `status` VARCHAR(40) NOT NULL,
  `sumber_order` VARCHAR(40) NULL,
  `status_desain` VARCHAR(40) NULL,
  `design_file_meta` JSON NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pesanan_pelanggan` (`pelanggan_id`),
  KEY `idx_pesanan_no_hp` (`no_hp_pelanggan`),
  KEY `idx_pesanan_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Pembayaran
CREATE TABLE IF NOT EXISTS `pembayaran` (
  `id` VARCHAR(32) NOT NULL,
  `nomor_pesanan` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `total_tagihan` INT NOT NULL DEFAULT 0,
  `jumlah_dibayar` INT NOT NULL DEFAULT 0,
  `sisa_pembayaran` INT NOT NULL DEFAULT 0,
  `metode_pembayaran` VARCHAR(40) NOT NULL,
  `status_pembayaran` VARCHAR(40) NOT NULL,
  `tanggal_pembayaran` VARCHAR(40) NOT NULL,
  `catatan` TEXT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pembayaran_pesanan` (`nomor_pesanan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Produksi
CREATE TABLE IF NOT EXISTS `produksi` (
  `id` VARCHAR(64) NOT NULL,
  `nomor_pesanan` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `produk` VARCHAR(255) NOT NULL,
  `jumlah` INT NOT NULL,
  `ukuran` VARCHAR(255) NOT NULL,
  `deadline` VARCHAR(40) NOT NULL,
  `status_produksi` VARCHAR(40) NOT NULL,
  `petugas` VARCHAR(150) NULL,
  `catatan` TEXT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_produksi_pesanan` (`nomor_pesanan`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Stok bahan baku
CREATE TABLE IF NOT EXISTS `stok_bahan` (
  `id` VARCHAR(32) NOT NULL,
  `nama_bahan` VARCHAR(150) NOT NULL,
  `kategori` VARCHAR(80) NOT NULL,
  `jumlah` INT NOT NULL DEFAULT 0,
  `satuan` VARCHAR(40) NOT NULL,
  `status_stok` VARCHAR(40) NOT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Penanda internal aplikasi (mis. data contoh sudah diisi)
CREATE TABLE IF NOT EXISTS `app_meta` (
  `key` VARCHAR(100) NOT NULL,
  `value` TEXT NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
