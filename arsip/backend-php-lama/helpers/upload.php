<?php
declare(strict_types=1);

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_DESIGN_MIME = [
    'application/pdf' => 'pdf',
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
    'image/svg+xml' => 'svg',
    'application/zip' => 'zip',
    'application/x-zip-compressed' => 'zip',
];

const ALLOWED_PROOF_MIME = [
    'application/pdf' => 'pdf',
    'image/png' => 'png',
    'image/jpeg' => 'jpg',
];

function saveSecureUpload(array $file, array $allowedMimeMap, string $prefix): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        jsonError('Gagal mengunggah berkas ke server.', 400);
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > MAX_UPLOAD_BYTES) {
        jsonError('Ukuran berkas melebihi batas maksimal 10 MB.', 400);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        jsonError('Sumber berkas unggahan tidak valid.', 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $detectedMime = $finfo->file($tmpPath) ?: '';

    if (!isset($allowedMimeMap[$detectedMime])) {
        jsonError('Format berkas tidak diizinkan. Gunakan PDF, PNG, JPG, SVG, atau ZIP.', 400);
    }

    if (!is_dir(STORAGE_DIR)) {
        mkdir(STORAGE_DIR, 0750, true);
    }

    $ext = $allowedMimeMap[$detectedMime];
    $storedFilename = $prefix . '_' . bin2hex(random_bytes(16)) . '.' . $ext;
    $destination = STORAGE_DIR . DIRECTORY_SEPARATOR . $storedFilename;

    if (!move_uploaded_file($tmpPath, $destination)) {
        jsonError('Gagal menyimpan berkas di penyimpanan terproteksi.', 500);
    }

    $originalName = basename((string) ($file['name'] ?? 'file.' . $ext));
    $safeOriginalName = preg_replace('/[^\w.\- ()]/u', '_', $originalName) ?: ('file.' . $ext);

    return [
        'original_name' => mb_substr($safeOriginalName, 0, 200),
        'stored_filename' => $storedFilename,
        'mime_type' => $detectedMime,
        'size_bytes' => $size,
    ];
}

function streamProtectedFile(string $storedFilename, string $mimeType, string $downloadName): never
{
    $baseDir = realpath(STORAGE_DIR);
    if ($baseDir === false) {
        jsonError('Direktori penyimpanan tidak ditemukan.', 500);
    }

    $safeFile = basename($storedFilename);
    $resolved = realpath($baseDir . DIRECTORY_SEPARATOR . $safeFile);

    if ($resolved === false || !str_starts_with($resolved, $baseDir . DIRECTORY_SEPARATOR) || !is_file($resolved)) {
        jsonError('Berkas tidak ditemukan.', 404);
    }

    header('Content-Type: ' . $mimeType);
    header('Content-Length: ' . (string) filesize($resolved));
    header('Content-Disposition: inline; filename="' . str_replace('"', '', $downloadName) . '"');
    header('X-Content-Type-Options: nosniff');
    readfile($resolved);
    exit;
}
