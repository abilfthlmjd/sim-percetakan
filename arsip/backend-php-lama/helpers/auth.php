<?php
declare(strict_types=1);

function base64UrlEncode(string $data): string
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64UrlDecode(string $data): string
{
    $remainder = strlen($data) % 4;
    if ($remainder > 0) {
        $data .= str_repeat('=', 4 - $remainder);
    }
    return base64_decode(strtr($data, '-_', '+/')) ?: '';
}

function issueToken(array $user): string
{
    $header = base64UrlEncode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload = base64UrlEncode(json_encode([
        'sub' => (int) $user['id'],
        'email' => $user['email'],
        'nama' => $user['nama'],
        'role' => $user['role'],
        'exp' => time() + (12 * 3600),
    ]));
    $signature = base64UrlEncode(hash_hmac('sha256', "{$header}.{$payload}", APP_SECRET, true));
    return "{$header}.{$payload}.{$signature}";
}

function getBearerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
        return $matches[1];
    }
    return null;
}

function verifyToken(?string $token): ?array
{
    if ($token === null || $token === '') {
        return null;
    }
    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        return null;
    }
    [$header, $payload, $signature] = $parts;
    $expected = base64UrlEncode(hash_hmac('sha256', "{$header}.{$payload}", APP_SECRET, true));
    if (!hash_equals($expected, $signature)) {
        return null;
    }
    $decoded = json_decode(base64UrlDecode($payload), true);
    if (!is_array($decoded) || ($decoded['exp'] ?? 0) < time()) {
        return null;
    }
    return $decoded;
}

function requireStaff(PDO $pdo, array $allowedRoles = ['admin', 'kasir', 'produksi']): array
{
    $claims = verifyToken(getBearerToken());
    if ($claims === null || empty($claims['sub'])) {
        jsonError('Autentikasi diperlukan. Silakan login terlebih dahulu.', 401);
    }

    $stmt = $pdo->prepare('SELECT id, nama, email, role, aktif, created_at FROM users WHERE id = ? LIMIT 1');
    $stmt->execute([(int) $claims['sub']]);
    $user = $stmt->fetch();

    if (!$user || !(int) $user['aktif']) {
        jsonError('Akun tidak aktif atau tidak ditemukan.', 401);
    }

    if (!in_array($user['role'], $allowedRoles, true)) {
        jsonError('Anda tidak memiliki hak akses untuk tindakan ini.', 403);
    }

    return $user;
}
