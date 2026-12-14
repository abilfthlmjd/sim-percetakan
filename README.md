# KANAN COPYING & PRINTING — SIM Percetakan

Sistem informasi manajemen percetakan berbasis web (React + Vite + Tailwind CSS, API Express/TypeScript)
dengan database **MySQL / MariaDB yang dikelola lewat phpMyAdmin (XAMPP)**.

## Teknologi

| Bagian | Teknologi |
|---|---|
| Antarmuka | React.js, Vite, Tailwind CSS (TypeScript) |
| Server API | Node.js + Express (`server.ts`) |
| Database | **MySQL / MariaDB** (XAMPP, phpMyAdmin) lewat `mysql2` + Drizzle ORM |
| Login Admin | Firebase Authentication (Google) — hanya untuk login, bukan penyimpan data |

Seluruh data (pelanggan, produk/jasa, pesanan, pembayaran, produksi, stok bahan, file desain, akun admin)
disimpan di database MySQL. Panduan lengkap ada di [README_SETUP.md](README_SETUP.md).

## Menjalankan (ringkas)

1. Nyalakan **Apache** dan **MySQL** pada XAMPP Control Panel.
2. `npm install`
3. Salin `.env.example` menjadi `.env` (default XAMPP sudah sesuai).
4. `npm run dev` lalu buka http://localhost:3000

Database `kanan_printing_db` dan semua tabelnya dibuat otomatis saat server pertama kali dijalankan.
Hasilnya langsung terlihat di http://localhost/phpmyadmin.
