<?php
/**
 * Helper autentikasi Admin menggunakan HMAC-SHA256 Bearer Token
 * dan password_hash/password_verify.
 */

declare(strict_types=1);

function getTokenSigningSecret(PDO $pdo): string
{
    if (defined('TOKEN_SECRET') && TOKEN_SECRET !== '') {
        return TOKEN_SECRET;
    }

    // Fallback otomatis per-instalasi yang disimpan di app_meta (tidak pernah hardcoded)
    $stmt = $pdo->prepare('SELECT meta_value FROM app_meta WHERE meta_key = :k LIMIT 1');
    $stmt->execute([':k' => 'auth_signing_secret']);
    $row = $stmt->fetch();
    if ($row && !empty($row['meta_value'])) {
        return (string) $row['meta_value'];
    }

    $generated = bin2hex(random_bytes(32));
    $ins = $pdo->prepare(
        'INSERT INTO app_meta (meta_key, meta_value) VALUES (:k, :v)
         ON DUPLICATE KEY UPDATE meta_value = meta_value'
    );
    $ins->execute([':k' => 'auth_signing_secret', ':v' => $generated]);
    return $generated;
}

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

function createAdminToken(PDO $pdo, array $user): string
{
    $header = base64UrlEncode((string) json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $payload = base64UrlEncode((string) json_encode([
        'sub' => (int) $user['id'],
        'email' => (string) $user['email'],
        'role' => 'Admin',
        'exp' => time() + (60 * 60 * 12), // berlaku 12 jam
    ]));

    $secret = getTokenSigningSecret($pdo);
    $signature = base64UrlEncode(hash_hmac('sha256', "$header.$payload", $secret, true));
    return "$header.$payload.$signature";
}

function getBearerToken(): ?string
{
    $header = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
    if ($header === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        $header = $headers['Authorization'] ?? $headers['authorization'] ?? '';
    }
    if (preg_match('/^Bearer\s+(.+)$/i', trim($header), $matches)) {
        return trim($matches[1]);
    }
    return null;
}

function requireAdminAuth(PDO $pdo): array
{
    $token = getBearerToken();
    if (!$token) {
        sendJson(401, ['error' => 'Autentikasi Admin diperlukan. Silakan masuk terlebih dahulu.']);
    }

    $parts = explode('.', $token);
    if (count($parts) !== 3) {
        sendJson(401, ['error' => 'Token autentikasi tidak valid.']);
    }

    [$headerB64, $payloadB64, $sigB64] = $parts;
    $secret = getTokenSigningSecret($pdo);
    $expectedSig = base64UrlEncode(hash_hmac('sha256', "$headerB64.$payloadB64", $secret, true));

    if (!hash_equals($expectedSig, $sigB64)) {
        sendJson(401, ['error' => 'Tanda tangan token tidak valid.']);
    }

    $payload = json_decode(base64UrlDecode($payloadB64), true);
    if (!is_array($payload) || empty($payload['sub']) || (int) ($payload['exp'] ?? 0) < time()) {
        sendJson(401, ['error' => 'Sesi login telah berakhir. Silakan masuk ulang.']);
    }

    $stmt = $pdo->prepare('SELECT id, email, name, role FROM users WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => (int) $payload['sub']]);
    $admin = $stmt->fetch();

    if (!$admin || $admin['role'] !== 'Admin') {
        sendJson(403, ['error' => 'Akses khusus Admin diperlukan.']);
    }

    return [
        'id' => (string) $admin['id'],
        'email' => (string) $admin['email'],
        'name' => (string) $admin['name'],
        'role' => 'Admin',
        'badge' => 'Admin',
    ];
}
