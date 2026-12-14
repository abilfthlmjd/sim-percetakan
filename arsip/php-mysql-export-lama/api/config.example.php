<?php
/**
 * Salin file ini menjadi `config.php` di folder `api/` pada XAMPP atau hosting PHP Anda.
 * JANGAN mengunggah `config.php` berisi kredensial asli ke repositori publik.
 */

declare(strict_types=1);

define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'kanan_printing_db');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') ?: '');

// Isi dengan secret acak minimal 32 karakter pada server produksi (misal hasil random_bytes)
define('TOKEN_SECRET', getenv('TOKEN_SECRET') ?: '');

// Domain asal frontend yang diizinkan mengakses API (sertakan port jika non-standar, misal http://localhost:5173 atau https://domainanda.com)
define('ALLOWED_ORIGIN', getenv('ALLOWED_ORIGIN') ?: 'http://localhost');

function getDb(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $dsn = sprintf(
        'mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4',
        DB_HOST,
        DB_PORT,
        DB_NAME
    );

    $pdo = new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);

    return $pdo;
}
