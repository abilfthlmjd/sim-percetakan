# Panduan Setup — Database MySQL (XAMPP + phpMyAdmin)

## 1. Persiapan

- Node.js 20+ dan XAMPP (modul **MySQL** / MariaDB dan **Apache** untuk phpMyAdmin).
- Buka XAMPP Control Panel, klik **Start** pada **MySQL** (dan **Apache** bila ingin membuka phpMyAdmin).

## 2. Konfigurasi `.env`

```
cp .env.example .env
```

Isi bawaan sudah sesuai XAMPP:

| Variabel | Nilai bawaan | Keterangan |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | alamat MySQL |
| `DB_PORT` | `3306` | port MySQL XAMPP |
| `DB_NAME` | `kanan_printing_db` | nama database |
| `DB_USER` | `root` | user bawaan XAMPP |
| `DB_PASSWORD` | *(kosong)* | password bawaan XAMPP kosong |
| `PORT` | `3000` | port aplikasi |

## 3. Membuat database dan tabel

Pilih salah satu cara (hasilnya sama):

**A. Otomatis (disarankan).** Jalankan `npm run dev`. Server membuat database `kanan_printing_db`
dan semua tabel yang belum ada dari file `database/kanan_printing_db.sql`.

**B. Manual lewat phpMyAdmin.**
1. Buka http://localhost/phpmyadmin
2. Tab **Import** → pilih `database/kanan_printing_db.sql` → **Go**.

Data contoh (pelanggan, produk, pesanan, pembayaran, produksi, stok) diisi otomatis oleh aplikasi
pada permintaan pertama jika tabel masih kosong. Tombol **Reset Data Contoh** di aplikasi mengembalikan data awal.

## 4. Tabel di database `kanan_printing_db`

| Tabel | Isi |
|---|---|
| `users` | akun Admin (email yang boleh login) |
| `pelanggan` | data pelanggan |
| `produk` | produk / jasa cetak beserta harga |
| `pesanan` | pesanan (status: Menunggu Konfirmasi, Diproses, Dalam Produksi, Selesai, Diambil, Dibatalkan) |
| `pembayaran` | catatan pembayaran per pesanan |
| `produksi` | progres produksi per pesanan |
| `stok_bahan` | stok bahan baku |
| `design_files` | file desain dari pelanggan (disimpan sebagai LONGBLOB, maks. 20 MB) |
| `app_meta` | penanda internal aplikasi |

Keterkaitan antartabel dijaga oleh aplikasi (tanpa `FOREIGN KEY`), sama seperti rancangan sebelumnya.

## 5. Unggah file desain besar (`max_allowed_packet`)

File desain disimpan di database, sehingga MySQL harus menerima paket data besar.
Saat server dijalankan, aplikasi mencoba `SET GLOBAL max_allowed_packet = 64M`.
Jika gagal (peringatan muncul di terminal), tambahkan di `C:\xampp\mysql\bin\my.ini`
pada bagian `[mysqld]`, lalu restart MySQL:

```
max_allowed_packet=64M
```

## 6. Login Admin

Login memakai Firebase Authentication (Google); konfigurasinya ada di `firebase-applet-config.json`.
Email Admin yang diizinkan disimpan di tabel `users` (Admin utama bawaan dibuat otomatis, tambahan lewat
menu *Pengaturan Akun* atau variabel `INITIAL_ADMIN_EMAIL`).

## 7. Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | server + antarmuka (development) |
| `npm run build` | build produksi |
| `npm run lint` | pemeriksaan tipe TypeScript |

## Arsip

Folder `arsip/` berisi backend PHP lama (`backend-php`, `php-mysql-export`) dengan rancangan tabel berbeda.
Tidak dipakai lagi dan boleh dihapus.
