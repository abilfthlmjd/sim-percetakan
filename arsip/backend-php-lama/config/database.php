<?php
declare(strict_types=1);

/**
 * Konfigurasi Database MySQL (PDO) & Keamanan Aplikasi
 * Sesuaikan nilai di bawah atau atur melalui Environment Variables / Apache SetEnv.
 */
define('DB_HOST', getenv('DB_HOST') ?: '127.0.0.1');
define('DB_PORT', getenv('DB_PORT') ?: '3306');
define('DB_NAME', getenv('DB_NAME') ?: 'kanan_printing_db');
define('DB_USER', getenv('DB_USER') ?: 'root');
define('DB_PASS', getenv('DB_PASS') !== false ? getenv('DB_PASS') : '');

// Ganti APP_SECRET dengan string acak minimal 32 karakter saat deployment produksi!
define('APP_SECRET', getenv('APP_SECRET') ?: hash('sha256', __DIR__ . '_kanan_printing_local_dev_secret'));
define('ALLOWED_ORIGIN', getenv('ALLOWED_ORIGIN') ?: 'http://localhost:3000');
define('STORAGE_DIR', realpath(__DIR__ . '/../storage') ?: (__DIR__ . '/../storage'));

function getDB(): PDO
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

    $options = [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ];

    $pdo = new PDO($dsn, DB_USER, DB_PASS, $options);
    return $pdo;
}
