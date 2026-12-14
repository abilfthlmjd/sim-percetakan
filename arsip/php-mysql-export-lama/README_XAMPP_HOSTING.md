# Panduan Memindahkan Database & API ke XAMPP / Hosting PHP + MySQL (phpMyAdmin)

Folder `php-mysql-export/` ini berisi skema database MySQL dan contoh API backend PHP (PDO) untuk dijalankan di **XAMPP (lokal)** maupun **hosting PHP cPanel**.

---

## 1. Import Database ke phpMyAdmin

1. Buka **phpMyAdmin** (`http://localhost/phpmyadmin` di XAMPP atau melalui cPanel).
2. Klik tab **Import** (atau **SQL**).
3. Pilih file **`schema.sql`**, lalu klik **Go / Kirim**.
   - Di **cPanel Shared Hosting**, jika pembuatan database harus lewat menu *MySQL Databases*, buat databasenya dulu di cPanel, pilih database tersebut di phpMyAdmin, lalu jalankan isi `schema.sql` mulai dari bagian `CREATE TABLE`.
4. **Penting untuk Upload File Desain hingga 20 MB:**
   - Pada XAMPP, buka `xampp/mysql/bin/my.ini`, cari `max_allowed_packet`, dan ubah menjadi:
     ```ini
     max_allowed_packet = 32M
     ```
   - Restart MySQL di XAMPP Control Panel.

---

## 2. Konfigurasi Koneksi PHP (`api/config.php`)

1. Salin folder `api/` ke dalam folder project web Anda (misalnya `C:\xampp\htdocs\kanan-printing\api\` atau `public_html/api/`).
2. Gandakan file `api/config.example.php` menjadi **`api/config.php`**.
3. Isi `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `ALLOWED_ORIGIN`, dan `TOKEN_SECRET` (isi string acak panjang untuk server produksi).

---

## 3. Membuat Akun Admin Pertama (Aman Tanpa Password Bawaan)

Skema SQL sengaja tidak menanamkan password default agar aman. Setelah database dan `api/config.php` siap, daftarkan Admin pertama sekali saja dengan mengirim `POST` ke `/api/auth/setup`:

```json
{
  "email": "abilfthlmjd@gmail.com",
  "name": "Admin Utama",
  "password": "KataSandiKuatAnda123"
}
```

Endpoint `/api/auth/setup` otomatis terkunci setelah Admin pertama berhasil dibuat, dan selanjutnya Admin login melalui `POST /api/auth/login` untuk menerima Bearer Token.

---

## 4. Memasang Frontend React + Vite di XAMPP / Hosting

1. Di folder utama project, jalankan perintah build frontend:
   ```bash
   npm run build
   ```
2. Salin seluruh isi folder **`dist/`** (`index.html` dan folder `assets/`) ke folder yang sama dengan folder `api/` (misal `htdocs/kanan-printing/` atau `public_html/`).
3. Jika frontend React Anda menggunakan login email + kata sandi PHP (menggantikan Firebase Auth), arahkan form login ke `POST /api/auth/login` dan kirim header `Authorization: Bearer <token>` pada setiap permintaan `/api/admin/*`.
