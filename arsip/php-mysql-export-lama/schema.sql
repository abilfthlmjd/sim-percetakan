-- ============================================================================
-- SKEMA DATABASE MYSQL / MARIADB (phpMyAdmin)
-- Aplikasi: SIM Percetakan KANAN COPYING & PRINTING
-- Kompatibel dengan: MySQL 8.0+ dan MariaDB 10.4+ (XAMPP / Hosting cPanel)
-- ============================================================================
-- Catatan untuk XAMPP / Hosting:
-- 1. Jika di cPanel shared hosting database sudah dibuatkan lewat menu MySQL
--    Databases, pilih database Anda di phpMyAdmin lalu jalankan mulai bagian
--    CREATE TABLE (hapus/lewati 2 baris CREATE DATABASE & USE di bawah).
-- 2. Untuk mendukung upload file desain hingga 20 MB ke kolom LONGBLOB,
--    pastikan konfigurasi MySQL `max_allowed_packet` minimal 32M (di XAMPP:
--    xampp/mysql/bin/my.ini -> max_allowed_packet = 32M).
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `kanan_printing_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `kanan_printing_db`;

-- ----------------------------------------------------------------------------
-- 1. Tabel users (Akun Admin)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(191) NOT NULL,
  `name` VARCHAR(150) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(50) NOT NULL DEFAULT 'Admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel pelanggan
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pelanggan` (
  `id` VARCHAR(32) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `no_hp` VARCHAR(40) NOT NULL,
  `alamat` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pelanggan_no_hp` (`no_hp`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel produk
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `produk` (
  `id` VARCHAR(32) NOT NULL,
  `nama` VARCHAR(150) NOT NULL,
  `kategori` VARCHAR(100) NOT NULL,
  `satuan` VARCHAR(50) NOT NULL,
  `harga` INT NOT NULL DEFAULT 0,
  `deskripsi` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel design_files (Penyimpanan file desain hingga 20 MB)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `design_files` (
  `file_id` VARCHAR(80) NOT NULL,
  `file_name` VARCHAR(255) NOT NULL,
  `file_size` INT UNSIGNED NOT NULL,
  `file_type` VARCHAR(150) NOT NULL,
  `extension` VARCHAR(20) NOT NULL,
  `uploaded_at` VARCHAR(40) NOT NULL,
  `data` LONGBLOB NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`file_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel pesanan
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pesanan` (
  `id` VARCHAR(32) NOT NULL,
  `pelanggan_id` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `no_hp_pelanggan` VARCHAR(40) NULL,
  `alamat_pelanggan` TEXT NULL,
  `produk_id` VARCHAR(64) NOT NULL,
  `nama_produk` VARCHAR(150) NOT NULL,
  `is_custom_produk` TINYINT(1) NOT NULL DEFAULT 0,
  `custom_produk_nama` VARCHAR(150) NULL,
  `custom_produk_deskripsi` TEXT NULL,
  `ukuran` VARCHAR(120) NOT NULL,
  `jumlah` INT NOT NULL DEFAULT 1,
  `harga_satuan` INT NOT NULL DEFAULT 0,
  `total_harga` INT NOT NULL DEFAULT 0,
  `tanggal_pesanan` VARCHAR(20) NOT NULL,
  `deadline` VARCHAR(20) NOT NULL,
  `spesifikasi` TEXT NULL,
  `catatan` TEXT NOT NULL,
  `status` VARCHAR(50) NOT NULL,
  `sumber_order` VARCHAR(50) NULL,
  `status_desain` VARCHAR(60) NULL,
  `design_file_meta` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pesanan_pelanggan` (`pelanggan_id`),
  KEY `idx_pesanan_status` (`status`),
  CONSTRAINT `fk_pesanan_pelanggan`
    FOREIGN KEY (`pelanggan_id`) REFERENCES `pelanggan` (`id`)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Tabel pembayaran
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `pembayaran` (
  `id` VARCHAR(32) NOT NULL,
  `nomor_pesanan` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `total_tagihan` INT NOT NULL DEFAULT 0,
  `jumlah_dibayar` INT NOT NULL DEFAULT 0,
  `sisa_pembayaran` INT NOT NULL DEFAULT 0,
  `metode_pembayaran` VARCHAR(40) NOT NULL,
  `status_pembayaran` VARCHAR(40) NOT NULL,
  `tanggal_pembayaran` VARCHAR(20) NOT NULL,
  `catatan` TEXT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_pembayaran_pesanan` (`nomor_pesanan`),
  CONSTRAINT `fk_pembayaran_pesanan`
    FOREIGN KEY (`nomor_pesanan`) REFERENCES `pesanan` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Tabel produksi
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `produksi` (
  `id` VARCHAR(40) NOT NULL,
  `nomor_pesanan` VARCHAR(32) NOT NULL,
  `nama_pelanggan` VARCHAR(150) NOT NULL,
  `produk` VARCHAR(200) NOT NULL,
  `jumlah` INT NOT NULL DEFAULT 1,
  `ukuran` VARCHAR(120) NOT NULL,
  `deadline` VARCHAR(20) NOT NULL,
  `status_produksi` VARCHAR(50) NOT NULL,
  `petugas` VARCHAR(120) NULL,
  `catatan` TEXT NULL,
  `updated_at` VARCHAR(40) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_produksi_pesanan` (`nomor_pesanan`),
  CONSTRAINT `fk_produksi_pesanan`
    FOREIGN KEY (`nomor_pesanan`) REFERENCES `pesanan` (`id`)
    ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Tabel stok_bahan
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `stok_bahan` (
  `id` VARCHAR(32) NOT NULL,
  `nama_bahan` VARCHAR(150) NOT NULL,
  `kategori` VARCHAR(100) NOT NULL,
  `jumlah` INT NOT NULL DEFAULT 0,
  `satuan` VARCHAR(50) NOT NULL,
  `status_stok` VARCHAR(30) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Tabel app_meta
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `app_meta` (
  `meta_key` VARCHAR(100) NOT NULL,
  `meta_value` TEXT NOT NULL,
  PRIMARY KEY (`meta_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATA AWAL (SEED) KANAN COPYING & PRINTING
-- ============================================================================

INSERT IGNORE INTO `pelanggan` (`id`, `nama`, `no_hp`, `alamat`) VALUES
('P001', 'Andi', '081234567890', NULL),
('P002', 'Budi', '082345678901', NULL),
('P003', 'Siti', '083456789012', NULL),
('P004', 'Rina', '084567890123', NULL),
('P005', 'Dimas Kurniawan', '085678901234', NULL);

INSERT IGNORE INTO `produk` (`id`, `nama`, `kategori`, `satuan`, `harga`, `deskripsi`) VALUES
('PRD001', 'Banner', 'Cetak', 'Meter', 25000, 'Cetak spanduk & banner outdoor bahan Flexi berkualitas tinggi, tahan cuaca dengan opsi ring mata ayam.'),
('PRD002', 'Brosur', 'Cetak', 'Lembar', 1500, 'Brosur promosi full colour di atas kertas Art Paper 150gsm dengan hasil warna tajam dan rapi.'),
('PRD003', 'Poster', 'Cetak', 'Lembar', 10000, 'Cetak poster ukuran A3+ atau besar untuk kebutuhan acara, seminar, dan promosi toko.'),
('PRD004', 'Kartu Nama', 'Cetak', 'Box', 30000, 'Kartu nama profesional bahan Art Carton 260gsm isi 100 lembar per box, tersedia opsi laminasi doff/glossy.'),
('PRD005', 'Stiker', 'Cetak', 'A3+', 15000, 'Stiker vinyl atau chromo ukuran A3+ tahan air dengan pilihan potong kiss cut atau die cut.'),
('PRD006', 'Undangan', 'Cetak', 'Pcs', 3500, 'Cetak undangan pernikahan, khitanan, atau acara resmi dengan desain custom dan lipat rapi.'),
('PRD007', 'Fotokopi', 'Digital Printing', 'Lembar', 300, 'Layanan fotokopi hitam putih kecepatan tinggi untuk dokumen, diktat kuliah, dan arsip kantor.'),
('PRD008', 'Print Dokumen', 'Digital Printing', 'Lembar', 1000, 'Print dokumen warna maupun hitam putih di kertas HVS 70/80gsm ukuran A4 dan F4.'),
('PRD009', 'Laminasi', 'Finishing', 'Lembar', 2500, 'Laminasi panas atau dingin (doff/glossy) untuk melindungi sertifikat, dokumen, maupun cetakan.'),
('PRD010', 'Jilid', 'Finishing', 'Buku', 12000, 'Layanan jilid spiral kawat, lakban, softcover, hingga hardcover skripsi dengan pengerjaan presisi.');

INSERT IGNORE INTO `pesanan` (
  `id`, `pelanggan_id`, `nama_pelanggan`, `no_hp_pelanggan`, `alamat_pelanggan`,
  `produk_id`, `nama_produk`, `is_custom_produk`, `custom_produk_nama`, `custom_produk_deskripsi`,
  `ukuran`, `jumlah`, `harga_satuan`, `total_harga`, `tanggal_pesanan`, `deadline`,
  `spesifikasi`, `catatan`, `status`, `sumber_order`, `status_desain`, `design_file_meta`
) VALUES
('ORD001', 'P001', 'Andi', '081234567890', NULL, 'PRD001', 'Banner', 0, NULL, NULL, '2 x 1 meter', 2, 25000, 100000, '2026-09-24', '2026-09-27', 'Flexi 280gsm outdoor', 'Bahan Flexi 280g, ring mata ayam 4 sudut', 'Dalam Produksi', 'Admin', NULL, NULL),
('ORD002', 'P002', 'Budi', '082345678901', NULL, 'PRD002', 'Brosur', 0, NULL, NULL, 'A5 (14.8 x 21 cm)', 100, 1500, 150000, '2026-09-25', '2026-09-28', 'Art paper 150gsm 2 sisi', 'Art paper 150gsm, full colour 2 sisi', 'Diproses', 'Admin', NULL, NULL),
('ORD003', 'P003', 'Siti', '083456789012', NULL, 'PRD004', 'Kartu Nama', 0, NULL, NULL, '9 x 5.5 cm', 1, 30000, 30000, '2026-09-22', '2026-09-24', 'Laminasi doff bolak-balik', 'Laminasi doff bolak balik + box mika', 'Selesai', 'Admin', NULL, NULL),
('ORD004', 'P004', 'Rina', '084567890123', NULL, 'PRD005', 'Stiker', 0, NULL, NULL, 'A3+ Kiss Cut', 4, 15000, 60000, '2026-09-26', '2026-09-28', 'Vinyl putih glossy + kiss cut', 'Stiker vinyl bontax, potong kiss cut pola bulat', 'Dalam Produksi', 'Admin', NULL, NULL);

INSERT IGNORE INTO `pembayaran` (
  `id`, `nomor_pesanan`, `nama_pelanggan`, `total_tagihan`, `jumlah_dibayar`,
  `sisa_pembayaran`, `metode_pembayaran`, `status_pembayaran`, `tanggal_pembayaran`, `catatan`
) VALUES
('PAY001', 'ORD001', 'Andi', 100000, 50000, 50000, 'Transfer', 'DP', '2026-09-24', 'DP 50% via BCA'),
('PAY002', 'ORD002', 'Budi', 150000, 0, 150000, 'Cash', 'Belum Lunas', '2026-09-25', 'Bayar saat ambil barang'),
('PAY003', 'ORD003', 'Siti', 30000, 30000, 0, 'QRIS', 'Lunas', '2026-09-22', 'Lunas QRIS'),
('PAY004', 'ORD004', 'Rina', 60000, 60000, 0, 'Cash', 'Lunas', '2026-09-26', 'Lunas tunai');

INSERT IGNORE INTO `produksi` (
  `id`, `nomor_pesanan`, `nama_pelanggan`, `produk`, `jumlah`, `ukuran`,
  `deadline`, `status_produksi`, `petugas`, `catatan`, `updated_at`
) VALUES
('PRD-ORD001', 'ORD001', 'Andi', 'Banner (2 x 1 m)', 2, '2 x 1 meter', '2026-09-27', 'Sedang Diproduksi', 'Tim Produksi', 'Proses cetak mesin Flora Outdoor', '2026-09-25 14:30'),
('PRD-ORD002', 'ORD002', 'Budi', 'Brosur A5', 100, 'A5', '2026-09-28', 'Menunggu', 'Belum Ditugaskan', 'Menunggu file revisi layout dari pelanggan', '2026-09-25 10:15'),
('PRD-ORD003', 'ORD003', 'Siti', 'Kartu Nama', 1, '9 x 5.5 cm', '2026-09-24', 'Selesai', 'Tim Produksi', 'Sudah dipotong dan dikemas dalam box mika', '2026-09-23 16:45'),
('PRD-ORD004', 'ORD004', 'Rina', 'Stiker A3+', 4, 'A3+ Kiss Cut', '2026-09-28', 'Finishing', 'Tim Produksi', 'Sedang proses potong cutting sticker', '2026-09-26 11:20');

INSERT IGNORE INTO `stok_bahan` (`id`, `nama_bahan`, `kategori`, `jumlah`, `satuan`, `status_stok`) VALUES
('STK001', 'Flexi Frontlite 280gsm (3.2m)', 'Bahan Outdoor', 12, 'Roll', 'Aman'),
('STK002', 'Flexi Korea 440gsm (3.2m)', 'Bahan Outdoor', 3, 'Roll', 'Menipis'),
('STK003', 'Art Carton 260gsm (A3+)', 'Kertas Digital', 15, 'Rim', 'Aman'),
('STK004', 'Art Paper 150gsm (A3+)', 'Kertas Digital', 9, 'Rim', 'Aman'),
('STK005', 'Stiker Vinyl Putih Glossy A3+', 'Kertas Digital', 2, 'Rim', 'Menipis'),
('STK006', 'Kertas HVS 70gsm (A4)', 'Kertas Fotokopi', 40, 'Rim', 'Aman'),
('STK007', 'Tinta Eco-Solvent Cyan / Magenta / Yellow / Black', 'Tinta Percetakan', 8, 'Liter', 'Aman'),
('STK008', 'Ring Mata Ayam (Eyelet Besi)', 'Aksesoris Finishing', 450, 'Pcs', 'Aman');

INSERT IGNORE INTO `app_meta` (`meta_key`, `meta_value`) VALUES
('seeded_v1', 'mysql-initial');
