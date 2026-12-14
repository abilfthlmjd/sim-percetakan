<?php
/**
 * API Backend PHP + MySQL (PDO) untuk SIM Percetakan KANAN COPYING & PRINTING
 * Siap disalin ke XAMPP (htdocs) atau hosting PHP / cPanel (public_html).
 */

declare(strict_types=1);

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['error' => 'File api/config.php belum dibuat. Salin dari config.example.php terlebih dahulu.']);
    exit;
}

require_once $configPath;
require_once __DIR__ . '/auth.php';

// CORS aman (mengikuti origin yang dikonfigurasi, bukan wildcard)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && defined('ALLOWED_ORIGIN') && ALLOWED_ORIGIN !== '' && $origin === ALLOWED_ORIGIN) {
    header("Access-Control-Allow-Origin: $origin");
    header('Vary: Origin');
}
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, x-file-name, x-file-type');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

const ALLOWED_STATUS_PESANAN = [
    'Menunggu Konfirmasi',
    'Baru',
    'Diproses',
    'Dalam Produksi',
    'Selesai',
    'Diambil',
    'Dibatalkan',
];
const ALLOWED_STATUS_PRODUKSI = ['Menunggu', 'Sedang Diproduksi', 'Finishing', 'Selesai'];
const ALLOWED_METODE_PEMBAYARAN = ['Cash', 'Transfer', 'QRIS'];
const ALLOWED_STATUS_PEMBAYARAN = ['Belum Lunas', 'DP', 'Lunas'];
const ALLOWED_STATUS_STOK = ['Aman', 'Menipis', 'Habis'];

function sendJson(int $status, array $payload): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson(400, ['error' => 'Format JSON tidak valid.']);
    }
    return $decoded;
}

function normalizePhone(string $phone): string
{
    return preg_replace('/\D+/', '', $phone) ?? '';
}

function nextSequentialId(array $ids, string $prefix): string
{
    $max = 0;
    foreach ($ids as $id) {
        if (preg_match('/(\d+)/', (string) $id, $m)) {
            $num = (int) $m[1];
            if ($num > $max) {
                $max = $num;
            }
        }
    }
    return $prefix . str_pad((string) ($max + 1), 3, '0', STR_PAD_LEFT);
}

function sanitizeFileName(string $name): string
{
    $base = basename(str_replace(["\r", "\n", "\0", '"', '/', '\\'], '_', $name));
    $base = trim($base);
    return $base !== '' ? $base : 'desain';
}

function getSafeContentType(string $ext): string
{
    return match (strtolower($ext)) {
        'pdf' => 'application/pdf',
        'jpg', 'jpeg' => 'image/jpeg',
        'png' => 'image/png',
        default => 'application/octet-stream',
    };
}

function formatPesananRow(array $row): array
{
    $designMeta = null;
    if (!empty($row['design_file_meta'])) {
        $decoded = is_string($row['design_file_meta'])
            ? json_decode($row['design_file_meta'], true)
            : $row['design_file_meta'];
        if (is_array($decoded)) {
            $designMeta = $decoded;
        }
    }

    return [
        'id' => $row['id'],
        'pelangganId' => $row['pelanggan_id'],
        'namaPelanggan' => $row['nama_pelanggan'],
        'noHpPelanggan' => $row['no_hp_pelanggan'] ?: null,
        'alamatPelanggan' => $row['alamat_pelanggan'] ?: null,
        'produkId' => $row['produk_id'],
        'namaProduk' => $row['nama_produk'],
        'isCustomProduk' => (bool) $row['is_custom_produk'],
        'customProdukNama' => $row['custom_produk_nama'] ?: null,
        'customProdukDeskripsi' => $row['custom_produk_deskripsi'] ?: null,
        'ukuran' => $row['ukuran'],
        'jumlah' => (int) $row['jumlah'],
        'hargaSatuan' => (int) $row['harga_satuan'],
        'totalHarga' => (int) $row['total_harga'],
        'tanggalPesanan' => $row['tanggal_pesanan'],
        'deadline' => $row['deadline'],
        'spesifikasi' => $row['spesifikasi'] ?: null,
        'catatan' => $row['catatan'] ?? '',
        'status' => $row['status'],
        'sumberOrder' => $row['sumber_order'] ?: null,
        'statusDesain' => $row['status_desain'] ?: null,
        'designFile' => $designMeta,
    ];
}

function formatPembayaranRow(array $row): array
{
    return [
        'id' => $row['id'],
        'nomorPesanan' => $row['nomor_pesanan'],
        'namaPelanggan' => $row['nama_pelanggan'],
        'totalTagihan' => (int) $row['total_tagihan'],
        'jumlahDibayar' => (int) $row['jumlah_dibayar'],
        'sisaPembayaran' => (int) $row['sisa_pembayaran'],
        'metodePembayaran' => $row['metode_pembayaran'],
        'statusPembayaran' => $row['status_pembayaran'],
        'tanggalPembayaran' => $row['tanggal_pembayaran'],
        'catatan' => $row['catatan'] ?: null,
    ];
}

function formatProduksiRow(array $row): array
{
    return [
        'id' => $row['id'],
        'nomorPesanan' => $row['nomor_pesanan'],
        'namaPelanggan' => $row['nama_pelanggan'],
        'produk' => $row['produk'],
        'jumlah' => (int) $row['jumlah'],
        'ukuran' => $row['ukuran'],
        'deadline' => $row['deadline'],
        'statusProduksi' => $row['status_produksi'],
        'petugas' => $row['petugas'] ?: null,
        'catatan' => $row['catatan'] ?: null,
        'updatedAt' => $row['updated_at'],
    ];
}

function fetchBootstrapData(PDO $pdo, array $currentUser): array
{
    $usersRows = $pdo->query('SELECT id, email, name, role, created_at FROM users ORDER BY id ASC')->fetchAll();
    $pelangganRows = $pdo->query('SELECT id, nama, no_hp AS noHp, alamat FROM pelanggan ORDER BY id ASC')->fetchAll();
    $produkRows = $pdo->query('SELECT id, nama, kategori, satuan, harga, deskripsi FROM produk ORDER BY id ASC')->fetchAll();
    $pesananRows = $pdo->query('SELECT * FROM pesanan ORDER BY id ASC')->fetchAll();
    $pembayaranRows = $pdo->query('SELECT * FROM pembayaran ORDER BY id ASC')->fetchAll();
    $produksiRows = $pdo->query('SELECT * FROM produksi ORDER BY id ASC')->fetchAll();
    $stokRows = $pdo->query('SELECT id, nama_bahan AS namaBahan, kategori, jumlah, satuan, status_stok AS statusStok FROM stok_bahan ORDER BY id ASC')->fetchAll();

    return [
        'currentUser' => $currentUser,
        'users' => array_map(fn ($u) => [
            'id' => (string) $u['id'],
            'email' => $u['email'],
            'name' => $u['name'],
            'role' => $u['role'],
            'badge' => 'Admin',
        ], $usersRows),
        'pelanggan' => $pelangganRows,
        'produk' => array_map(fn ($p) => [...$p, 'harga' => (int) $p['harga']], $produkRows),
        'pesanan' => array_map('formatPesananRow', $pesananRows),
        'pembayaran' => array_map('formatPembayaranRow', $pembayaranRows),
        'produksi' => array_map('formatProduksiRow', $produksiRows),
        'stokBahan' => array_map(fn ($s) => [...$s, 'jumlah' => (int) $s['jumlah']], $stokRows),
    ];
}

// Ambil path relatif di bawah /api
$requestUri = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
$apiPos = strpos($requestUri, '/api');
$route = $apiPos !== false ? substr($requestUri, $apiPos + 4) : $requestUri;
$route = '/' . trim($route, '/');
$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDb();

    // =========================================================================
    // HEALTH CHECK
    // =========================================================================
    if ($method === 'GET' && $route === '/health') {
        sendJson(200, ['status' => 'ok']);
    }

    // =========================================================================
    // AUTH ADMIN (Setup Pertama Kali, Login Email + Password, Cek Sesi)
    // =========================================================================
    if ($method === 'POST' && $route === '/auth/setup') {
        $body = readJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $name = trim((string) ($body['name'] ?? 'Admin Utama'));
        $password = (string) ($body['password'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            sendJson(400, ['error' => 'Format email tidak valid.']);
        }
        if (strlen($password) < 8) {
            sendJson(400, ['error' => 'Kata sandi minimal 8 karakter.']);
        }

        $pdo->beginTransaction();
        $count = (int) $pdo->query('SELECT COUNT(*) FROM users FOR UPDATE')->fetchColumn();
        if ($count > 0) {
            $pdo->rollBack();
            sendJson(403, ['error' => 'Akun Admin utama sudah pernah dibuat. Silakan login.']);
        }

        $hash = password_hash($password, PASSWORD_BCRYPT);
        $stmt = $pdo->prepare(
            'INSERT INTO users (email, name, password_hash, role) VALUES (:e, :n, :h, :r)'
        );
        $stmt->execute([':e' => $email, ':n' => $name ?: 'Admin', ':h' => $hash, ':r' => 'Admin']);
        $newId = (int) $pdo->lastInsertId();
        $pdo->commit();

        $user = ['id' => (string) $newId, 'email' => $email, 'name' => $name ?: 'Admin', 'role' => 'Admin', 'badge' => 'Admin'];
        $token = createAdminToken($pdo, $user);
        sendJson(201, ['token' => $token, 'user' => $user]);
    }

    if ($method === 'POST' && $route === '/auth/login') {
        $body = readJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($email === '' || $password === '') {
            sendJson(400, ['error' => 'Email dan kata sandi wajib diisi.']);
        }

        $stmt = $pdo->prepare('SELECT id, email, name, password_hash, role FROM users WHERE email = :e LIMIT 1');
        $stmt->execute([':e' => $email]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, (string) $row['password_hash'])) {
            sendJson(401, ['error' => 'Email atau kata sandi Admin salah.']);
        }

        $user = [
            'id' => (string) $row['id'],
            'email' => (string) $row['email'],
            'name' => (string) $row['name'],
            'role' => 'Admin',
            'badge' => 'Admin',
        ];
        $token = createAdminToken($pdo, $user);
        sendJson(200, ['token' => $token, 'user' => $user]);
    }

    if ($method === 'GET' && $route === '/auth/me') {
        $currentUser = requireAdminAuth($pdo);
        sendJson(200, ['user' => $currentUser]);
    }

    // =========================================================================
    // ENDPOINT PUBLIK CUSTOMER
    // =========================================================================
    if ($method === 'GET' && $route === '/public/produk') {
        $rows = $pdo->query('SELECT id, nama, kategori, satuan, harga, deskripsi FROM produk ORDER BY id ASC')->fetchAll();
        $produk = array_map(fn ($r) => [
            'id' => $r['id'],
            'nama' => $r['nama'],
            'kategori' => $r['kategori'],
            'satuan' => $r['satuan'],
            'harga' => (int) $r['harga'],
            'deskripsi' => $r['deskripsi'],
        ], $rows);
        sendJson(200, ['produk' => $produk]);
    }

    if ($method === 'POST' && $route === '/public/design-files') {
        $allowedExt = ['pdf', 'jpg', 'jpeg', 'png', 'ai', 'psd', 'cdr'];
        $maxBytes = 20 * 1024 * 1024;

        $rawName = $_SERVER['HTTP_X_FILE_NAME'] ?? ($_FILES['file']['name'] ?? 'desain');
        $decodedName = urldecode((string) $rawName);
        $fileName = sanitizeFileName($decodedName);
        $ext = strtolower(pathinfo($fileName, PATHINFO_EXTENSION));

        if (!in_array($ext, $allowedExt, true)) {
            sendJson(400, ['error' => 'Format file tidak didukung. Gunakan PDF, JPG, JPEG, PNG, AI, PSD, atau CDR.']);
        }

        $binary = '';
        $mime = (string) ($_SERVER['HTTP_X_FILE_TYPE'] ?? getSafeContentType($ext));

        if (!empty($_FILES['file']['tmp_name']) && is_uploaded_file($_FILES['file']['tmp_name'])) {
            $binary = (string) file_get_contents($_FILES['file']['tmp_name']);
            $mime = (string) ($_FILES['file']['type'] ?? $mime);
        } else {
            $binary = (string) file_get_contents('php://input');
        }

        $size = strlen($binary);
        if ($size === 0) {
            sendJson(400, ['error' => 'File desain kosong atau gagal dibaca.']);
        }
        if ($size > $maxBytes) {
            sendJson(413, ['error' => 'Ukuran file melebihi batas maksimal 20 MB.']);
        }

        $fileId = 'DSN-' . round(microtime(true) * 1000) . '-' . bin2hex(random_bytes(4));
        $uploadedAt = gmdate('c');

        $stmt = $pdo->prepare(
            'INSERT INTO design_files (file_id, file_name, file_size, file_type, extension, uploaded_at, data)
             VALUES (:id, :name, :size, :type, :ext, :up, :data)'
        );
        $stmt->bindValue(':id', $fileId);
        $stmt->bindValue(':name', $fileName);
        $stmt->bindValue(':size', $size, PDO::PARAM_INT);
        $stmt->bindValue(':type', substr($mime, 0, 120));
        $stmt->bindValue(':ext', $ext);
        $stmt->bindValue(':up', $uploadedAt);
        $stmt->bindValue(':data', $binary, PDO::PARAM_LOB);
        $stmt->execute();

        sendJson(201, [
            'fileId' => $fileId,
            'fileName' => $fileName,
            'fileSize' => $size,
            'fileType' => substr($mime, 0, 120),
            'extension' => $ext,
            'uploadedAt' => $uploadedAt,
        ]);
    }

    if ($method === 'POST' && $route === '/public/orders') {
        $body = readJsonBody();
        $namaPelanggan = trim((string) ($body['namaPelanggan'] ?? ''));
        $noHp = trim((string) ($body['noHp'] ?? ''));
        $cleanPhone = normalizePhone($noHp);
        $alamat = trim((string) ($body['alamat'] ?? ''));
        $produkId = trim((string) ($body['produkId'] ?? ''));
        $isCustomProduk = !empty($body['isCustomProduk']);
        $customProdukNama = trim((string) ($body['customProdukNama'] ?? ''));
        $customProdukDeskripsi = trim((string) ($body['customProdukDeskripsi'] ?? ''));
        $ukuran = trim((string) ($body['ukuran'] ?? 'Standar')) ?: 'Standar';
        $jumlah = (int) ($body['jumlah'] ?? 0);
        $spesifikasi = trim((string) ($body['spesifikasi'] ?? ''));
        $catatan = trim((string) ($body['catatan'] ?? ''));
        $deadline = trim((string) ($body['deadline'] ?? ''));
        $statusDesain = ($body['statusDesain'] ?? '') === 'Butuh Bantuan Desain'
            ? 'Butuh Bantuan Desain'
            : 'Sudah Memiliki Desain';

        if ($namaPelanggan === '') {
            sendJson(400, ['error' => 'Nama pelanggan wajib diisi.']);
        }
        if (strlen($cleanPhone) < 9) {
            sendJson(400, ['error' => 'Nomor WhatsApp minimal 9 digit.']);
        }
        if ($produkId === '') {
            sendJson(400, ['error' => 'Jenis produk wajib dipilih.']);
        }
        if ($isCustomProduk && ($customProdukNama === '' || $customProdukDeskripsi === '' || $ukuran === '')) {
            sendJson(400, ['error' => 'Nama produk, deskripsi, dan spesifikasi wajib diisi untuk produk Lain-lain.']);
        }
        if ($jumlah < 1) {
            sendJson(400, ['error' => 'Jumlah pesanan minimal 1.']);
        }
        if ($deadline === '') {
            sendJson(400, ['error' => 'Tanggal dibutuhkan wajib diisi.']);
        }

        $pdo->beginTransaction();

        // Cari atau buat pelanggan berdasarkan nomor HP
        $allCust = $pdo->query('SELECT id, no_hp, alamat FROM pelanggan')->fetchAll();
        $existingCust = null;
        foreach ($allCust as $c) {
            if (normalizePhone((string) $c['no_hp']) === $cleanPhone && strlen($cleanPhone) >= 8) {
                $existingCust = $c;
                break;
            }
        }

        if ($existingCust) {
            $customerId = (string) $existingCust['id'];
            if ($alamat !== '' && empty($existingCust['alamat'])) {
                $upd = $pdo->prepare('UPDATE pelanggan SET alamat = :a WHERE id = :id');
                $upd->execute([':a' => $alamat, ':id' => $customerId]);
            }
        } else {
            $customerId = nextSequentialId(array_column($allCust, 'id'), 'P');
            $insCust = $pdo->prepare('INSERT INTO pelanggan (id, nama, no_hp, alamat) VALUES (:id, :n, :hp, :a)');
            $insCust->execute([
                ':id' => $customerId,
                ':n' => $namaPelanggan,
                ':hp' => $noHp,
                ':a' => $alamat !== '' ? $alamat : null,
            ]);
        }

        // Hitung harga produk di sisi server
        $hargaSatuan = 0;
        $resolvedName = $customProdukNama !== '' ? $customProdukNama : 'Produk Khusus (Lain-lain)';
        if (!$isCustomProduk) {
            $pStmt = $pdo->prepare('SELECT id, nama, harga FROM produk WHERE id = :id LIMIT 1');
            $pStmt->execute([':id' => $produkId]);
            $prod = $pStmt->fetch();
            if (!$prod) {
                $pdo->rollBack();
                sendJson(400, ['error' => 'Produk yang dipilih tidak ditemukan.']);
            }
            $hargaSatuan = (int) $prod['harga'];
            $resolvedName = (string) $prod['nama'];
        }
        $totalHarga = $isCustomProduk ? 0 : max(0, $jumlah * $hargaSatuan);

        // Verifikasi file desain jika ada
        $designMetaJson = null;
        if (!empty($body['designFile']['fileId']) && is_string($body['designFile']['fileId'])) {
            $fStmt = $pdo->prepare(
                'SELECT file_id, file_name, file_size, file_type, extension, uploaded_at
                 FROM design_files WHERE file_id = :fid LIMIT 1'
            );
            $fStmt->execute([':fid' => trim($body['designFile']['fileId'])]);
            $fRow = $fStmt->fetch();
            if ($fRow) {
                $designMetaJson = json_encode([
                    'fileId' => $fRow['file_id'],
                    'fileName' => $fRow['file_name'],
                    'fileSize' => (int) $fRow['file_size'],
                    'fileType' => $fRow['file_type'],
                    'extension' => $fRow['extension'],
                    'uploadedAt' => $fRow['uploaded_at'],
                ]);
            }
        }

        $orderIds = $pdo->query('SELECT id FROM pesanan')->fetchAll(PDO::FETCH_COLUMN);
        $orderId = nextSequentialId($orderIds, 'ORD');
        $payIds = $pdo->query('SELECT id FROM pembayaran')->fetchAll(PDO::FETCH_COLUMN);
        $payId = nextSequentialId($payIds, 'PAY');
        $today = date('Y-m-d');

        $insOrd = $pdo->prepare(
            'INSERT INTO pesanan (
                id, pelanggan_id, nama_pelanggan, no_hp_pelanggan, alamat_pelanggan,
                produk_id, nama_produk, is_custom_produk, custom_produk_nama, custom_produk_deskripsi,
                ukuran, jumlah, harga_satuan, total_harga, tanggal_pesanan, deadline,
                spesifikasi, catatan, status, sumber_order, status_desain, design_file_meta
            ) VALUES (
                :id, :pid, :np, :hp, :al,
                :prid, :prn, :icp, :cpn, :cpd,
                :uk, :jml, :hs, :th, :tgl, :dl,
                :spk, :cat, :st, :so, :sd, :dfm
            )'
        );
        $insOrd->execute([
            ':id' => $orderId,
            ':pid' => $customerId,
            ':np' => $namaPelanggan,
            ':hp' => $noHp,
            ':al' => $alamat !== '' ? $alamat : null,
            ':prid' => $produkId,
            ':prn' => $resolvedName,
            ':icp' => $isCustomProduk ? 1 : 0,
            ':cpn' => $isCustomProduk ? $customProdukNama : null,
            ':cpd' => $isCustomProduk ? $customProdukDeskripsi : null,
            ':uk' => $ukuran,
            ':jml' => $jumlah,
            ':hs' => $hargaSatuan,
            ':th' => $totalHarga,
            ':tgl' => $today,
            ':dl' => $deadline,
            ':spk' => $spesifikasi !== '' ? $spesifikasi : null,
            ':cat' => $catatan,
            ':st' => 'Menunggu Konfirmasi',
            ':so' => 'Customer Online',
            ':sd' => $statusDesain,
            ':dfm' => $designMetaJson,
        ]);

        $insPay = $pdo->prepare(
            'INSERT INTO pembayaran (
                id, nomor_pesanan, nama_pelanggan, total_tagihan, jumlah_dibayar,
                sisa_pembayaran, metode_pembayaran, status_pembayaran, tanggal_pembayaran, catatan
            ) VALUES (:id, :no, :np, :tt, 0, :sp, :mp, :st, :tgl, :cat)'
        );
        $insPay->execute([
            ':id' => $payId,
            ':no' => $orderId,
            ':np' => $namaPelanggan,
            ':tt' => $totalHarga,
            ':sp' => $totalHarga,
            ':mp' => 'Transfer',
            ':st' => 'Belum Lunas',
            ':tgl' => $today,
            ':cat' => $isCustomProduk
                ? 'Pesanan khusus (Lain-lain) menunggu penetapan biaya oleh Admin'
                : 'Pesanan online menunggu konfirmasi Admin',
        ]);

        $pdo->commit();

        $ordStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id');
        $ordStmt->execute([':id' => $orderId]);
        $payStmt = $pdo->prepare('SELECT * FROM pembayaran WHERE id = :id');
        $payStmt->execute([':id' => $payId]);

        sendJson(201, [
            'order' => formatPesananRow($ordStmt->fetch()),
            'payment' => formatPembayaranRow($payStmt->fetch()),
        ]);
    }

    if ($method === 'POST' && $route === '/public/orders/lookup') {
        $body = readJsonBody();
        $cleanPhone = normalizePhone((string) ($body['noHp'] ?? ''));
        $rawIds = is_array($body['orderIds'] ?? null) ? array_slice($body['orderIds'], 0, 50) : [];
        $orderIds = array_values(array_filter(
            array_map(fn ($v) => is_string($v) ? trim($v) : '', $rawIds),
            fn ($v) => $v !== ''
        ));

        $matchedOrders = [];
        if (strlen($cleanPhone) >= 8) {
            $all = $pdo->query('SELECT * FROM pesanan ORDER BY id ASC')->fetchAll();
            foreach ($all as $o) {
                if (normalizePhone((string) ($o['no_hp_pelanggan'] ?? '')) === $cleanPhone) {
                    $matchedOrders[] = $o;
                }
            }
        } elseif (!empty($orderIds)) {
            $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
            $stmt = $pdo->prepare("SELECT * FROM pesanan WHERE id IN ($placeholders) ORDER BY id ASC");
            $stmt->execute($orderIds);
            $matchedOrders = $stmt->fetchAll();
        }

        if (empty($matchedOrders)) {
            sendJson(200, ['orders' => [], 'payments' => []]);
        }

        $matchedIds = array_column($matchedOrders, 'id');
        $ph = implode(',', array_fill(0, count($matchedIds), '?'));
        $pStmt = $pdo->prepare("SELECT * FROM pembayaran WHERE nomor_pesanan IN ($ph)");
        $pStmt->execute($matchedIds);
        $matchedPayments = $pStmt->fetchAll();

        sendJson(200, [
            'orders' => array_map('formatPesananRow', $matchedOrders),
            'payments' => array_map('formatPembayaranRow', $matchedPayments),
        ]);
    }

    // =========================================================================
    // ENDPOINT KHUSUS ADMIN (WAJIB BEARER TOKEN)
    // =========================================================================
    if (str_starts_with($route, '/admin/')) {
        $currentUser = requireAdminAuth($pdo);

        // Bootstrap seluruh data Admin
        if ($method === 'GET' && $route === '/admin/bootstrap') {
            sendJson(200, fetchBootstrapData($pdo, $currentUser));
        }

        // Reset Data Demo
        if ($method === 'POST' && $route === '/admin/reset-demo') {
            $pdo->beginTransaction();
            $pdo->exec('DELETE FROM design_files');
            $pdo->exec('DELETE FROM produksi');
            $pdo->exec('DELETE FROM pembayaran');
            $pdo->exec('DELETE FROM pesanan');
            $pdo->exec('DELETE FROM produk');
            $pdo->exec('DELETE FROM pelanggan');
            $pdo->exec('DELETE FROM stok_bahan');

            $pdo->exec("INSERT INTO pelanggan (id, nama, no_hp, alamat) VALUES
                ('P001', 'Andi', '081234567890', NULL),
                ('P002', 'Budi', '082345678901', NULL),
                ('P003', 'Siti', '083456789012', NULL),
                ('P004', 'Rina', '084567890123', NULL),
                ('P005', 'Dimas Kurniawan', '085678901234', NULL)");

            $pdo->exec("INSERT INTO produk (id, nama, kategori, satuan, harga, deskripsi) VALUES
                ('PRD001', 'Banner', 'Cetak', 'Meter', 25000, 'Cetak spanduk & banner outdoor bahan Flexi berkualitas tinggi, tahan cuaca dengan opsi ring mata ayam.'),
                ('PRD002', 'Brosur', 'Cetak', 'Lembar', 1500, 'Brosur promosi full colour di atas kertas Art Paper 150gsm dengan hasil warna tajam dan rapi.'),
                ('PRD003', 'Poster', 'Cetak', 'Lembar', 10000, 'Cetak poster ukuran A3+ atau besar untuk kebutuhan acara, seminar, dan promosi toko.'),
                ('PRD004', 'Kartu Nama', 'Cetak', 'Box', 30000, 'Kartu nama profesional bahan Art Carton 260gsm isi 100 lembar per box, tersedia opsi laminasi doff/glossy.'),
                ('PRD005', 'Stiker', 'Cetak', 'A3+', 15000, 'Stiker vinyl atau chromo ukuran A3+ tahan air dengan pilihan potong kiss cut atau die cut.'),
                ('PRD006', 'Undangan', 'Cetak', 'Pcs', 3500, 'Cetak undangan pernikahan, khitanan, atau acara resmi dengan desain custom dan lipat rapi.'),
                ('PRD007', 'Fotokopi', 'Digital Printing', 'Lembar', 300, 'Layanan fotokopi hitam putih kecepatan tinggi untuk dokumen, diktat kuliah, dan arsip kantor.'),
                ('PRD008', 'Print Dokumen', 'Digital Printing', 'Lembar', 1000, 'Print dokumen warna maupun hitam putih di kertas HVS 70/80gsm ukuran A4 dan F4.'),
                ('PRD009', 'Laminasi', 'Finishing', 'Lembar', 2500, 'Laminasi panas atau dingin (doff/glossy) untuk melindungi sertifikat, dokumen, maupun cetakan.'),
                ('PRD010', 'Jilid', 'Finishing', 'Buku', 12000, 'Layanan jilid spiral kawat, lakban, softcover, hingga hardcover skripsi dengan pengerjaan presisi.')");

            $pdo->exec("INSERT INTO pesanan (
                    id, pelanggan_id, nama_pelanggan, no_hp_pelanggan, alamat_pelanggan,
                    produk_id, nama_produk, is_custom_produk, custom_produk_nama, custom_produk_deskripsi,
                    ukuran, jumlah, harga_satuan, total_harga, tanggal_pesanan, deadline,
                    spesifikasi, catatan, status, sumber_order, status_desain, design_file_meta
                ) VALUES
                ('ORD001', 'P001', 'Andi', '081234567890', NULL, 'PRD001', 'Banner', 0, NULL, NULL, '2 x 1 meter', 2, 25000, 100000, '2026-09-24', '2026-09-27', 'Flexi 280gsm outdoor', 'Bahan Flexi 280g, ring mata ayam 4 sudut', 'Dalam Produksi', 'Admin', NULL, NULL),
                ('ORD002', 'P002', 'Budi', '082345678901', NULL, 'PRD002', 'Brosur', 0, NULL, NULL, 'A5 (14.8 x 21 cm)', 100, 1500, 150000, '2026-09-25', '2026-09-28', 'Art paper 150gsm 2 sisi', 'Art paper 150gsm, full colour 2 sisi', 'Diproses', 'Admin', NULL, NULL),
                ('ORD003', 'P003', 'Siti', '083456789012', NULL, 'PRD004', 'Kartu Nama', 0, NULL, NULL, '9 x 5.5 cm', 1, 30000, 30000, '2026-09-22', '2026-09-24', 'Laminasi doff bolak-balik', 'Laminasi doff bolak balik + box mika', 'Selesai', 'Admin', NULL, NULL),
                ('ORD004', 'P004', 'Rina', '084567890123', NULL, 'PRD005', 'Stiker', 0, NULL, NULL, 'A3+ Kiss Cut', 4, 15000, 60000, '2026-09-26', '2026-09-28', 'Vinyl putih glossy + kiss cut', 'Stiker vinyl bontax, potong kiss cut pola bulat', 'Dalam Produksi', 'Admin', NULL, NULL)");

            $pdo->exec("INSERT INTO pembayaran (
                    id, nomor_pesanan, nama_pelanggan, total_tagihan, jumlah_dibayar,
                    sisa_pembayaran, metode_pembayaran, status_pembayaran, tanggal_pembayaran, catatan
                ) VALUES
                ('PAY001', 'ORD001', 'Andi', 100000, 50000, 50000, 'Transfer', 'DP', '2026-09-24', 'DP 50% via BCA'),
                ('PAY002', 'ORD002', 'Budi', 150000, 0, 150000, 'Cash', 'Belum Lunas', '2026-09-25', 'Bayar saat ambil barang'),
                ('PAY003', 'ORD003', 'Siti', 30000, 30000, 0, 'QRIS', 'Lunas', '2026-09-22', 'Lunas QRIS'),
                ('PAY004', 'ORD004', 'Rina', 60000, 60000, 0, 'Cash', 'Lunas', '2026-09-26', 'Lunas tunai')");

            $pdo->exec("INSERT INTO produksi (
                    id, nomor_pesanan, nama_pelanggan, produk, jumlah, ukuran,
                    deadline, status_produksi, petugas, catatan, updated_at
                ) VALUES
                ('PRD-ORD001', 'ORD001', 'Andi', 'Banner (2 x 1 m)', 2, '2 x 1 meter', '2026-09-27', 'Sedang Diproduksi', 'Tim Produksi', 'Proses cetak mesin Flora Outdoor', '2026-09-25 14:30'),
                ('PRD-ORD002', 'ORD002', 'Budi', 'Brosur A5', 100, 'A5', '2026-09-28', 'Menunggu', 'Belum Ditugaskan', 'Menunggu file revisi layout dari pelanggan', '2026-09-25 10:15'),
                ('PRD-ORD003', 'ORD003', 'Siti', 'Kartu Nama', 1, '9 x 5.5 cm', '2026-09-24', 'Selesai', 'Tim Produksi', 'Sudah dipotong dan dikemas dalam box mika', '2026-09-23 16:45'),
                ('PRD-ORD004', 'ORD004', 'Rina', 'Stiker A3+', 4, 'A3+ Kiss Cut', '2026-09-28', 'Finishing', 'Tim Produksi', 'Sedang proses potong cutting sticker', '2026-09-26 11:20')");

            $pdo->exec("INSERT INTO stok_bahan (id, nama_bahan, kategori, jumlah, satuan, status_stok) VALUES
                ('STK001', 'Flexi Frontlite 280gsm (3.2m)', 'Bahan Outdoor', 12, 'Roll', 'Aman'),
                ('STK002', 'Flexi Korea 440gsm (3.2m)', 'Bahan Outdoor', 3, 'Roll', 'Menipis'),
                ('STK003', 'Art Carton 260gsm (A3+)', 'Kertas Digital', 15, 'Rim', 'Aman'),
                ('STK004', 'Art Paper 150gsm (A3+)', 'Kertas Digital', 9, 'Rim', 'Aman'),
                ('STK005', 'Stiker Vinyl Putih Glossy A3+', 'Kertas Digital', 2, 'Rim', 'Menipis'),
                ('STK006', 'Kertas HVS 70gsm (A4)', 'Kertas Fotokopi', 40, 'Rim', 'Aman'),
                ('STK007', 'Tinta Eco-Solvent Cyan / Magenta / Yellow / Black', 'Tinta Percetakan', 8, 'Liter', 'Aman'),
                ('STK008', 'Ring Mata Ayam (Eyelet Besi)', 'Aksesoris Finishing', 450, 'Pcs', 'Aman')");

            $pdo->commit();
            sendJson(200, fetchBootstrapData($pdo, $currentUser));
        }

        // Update Profil Admin Aktif
        if ($method === 'PUT' && $route === '/admin/profile') {
            $body = readJsonBody();
            $name = trim((string) ($body['name'] ?? ''));
            if ($name === '') {
                sendJson(400, ['error' => 'Nama lengkap tidak boleh kosong.']);
            }
            $stmt = $pdo->prepare('UPDATE users SET name = :n WHERE id = :id');
            $stmt->execute([':n' => $name, ':id' => (int) $currentUser['id']]);
            $currentUser['name'] = $name;
            sendJson(200, ['user' => $currentUser]);
        }

        // Tambah Akun Admin
        if ($method === 'POST' && $route === '/admin/users') {
            $body = readJsonBody();
            $email = strtolower(trim((string) ($body['email'] ?? '')));
            $name = trim((string) ($body['name'] ?? ''));
            $password = (string) ($body['password'] ?? '');

            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                sendJson(400, ['error' => 'Masukkan alamat email yang valid.']);
            }
            if ($name === '') {
                sendJson(400, ['error' => 'Nama Admin wajib diisi.']);
            }
            if (strlen($password) < 8) {
                sendJson(400, ['error' => 'Kata sandi Admin baru minimal 8 karakter.']);
            }

            $chk = $pdo->prepare('SELECT id FROM users WHERE email = :e LIMIT 1');
            $chk->execute([':e' => $email]);
            if ($chk->fetch()) {
                sendJson(400, ['error' => 'Email Admin ini sudah terdaftar.']);
            }

            $hash = password_hash($password, PASSWORD_BCRYPT);
            $ins = $pdo->prepare('INSERT INTO users (email, name, password_hash, role) VALUES (:e, :n, :h, :r)');
            $ins->execute([':e' => $email, ':n' => $name, ':h' => $hash, ':r' => 'Admin']);
            $newId = (string) $pdo->lastInsertId();

            sendJson(201, [
                'user' => [
                    'id' => $newId,
                    'email' => $email,
                    'name' => $name,
                    'role' => 'Admin',
                    'badge' => 'Admin',
                ],
            ]);
        }

        // Hapus Akun Admin
        if ($method === 'DELETE' && preg_match('#^/admin/users/(\d+)$#', $route, $m)) {
            $targetId = (int) $m[1];
            if ($targetId === (int) $currentUser['id']) {
                sendJson(400, ['error' => 'Anda tidak dapat menghapus akun yang sedang aktif.']);
            }

            $pdo->beginTransaction();
            $count = (int) $pdo->query('SELECT COUNT(*) FROM users FOR UPDATE')->fetchColumn();
            if ($count <= 1) {
                $pdo->rollBack();
                sendJson(400, ['error' => 'Sistem minimal harus memiliki satu akun Admin.']);
            }

            $chk = $pdo->prepare('SELECT id FROM users WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $targetId]);
            if (!$chk->fetch()) {
                $pdo->rollBack();
                sendJson(404, ['error' => 'Akun Admin tidak ditemukan.']);
            }

            $del = $pdo->prepare('DELETE FROM users WHERE id = :id');
            $del->execute([':id' => $targetId]);
            $pdo->commit();
            sendJson(200, ['success' => true]);
        }

        // =====================================================================
        // PELANGGAN CRUD
        // =====================================================================
        if ($method === 'POST' && $route === '/admin/pelanggan') {
            $body = readJsonBody();
            $nama = trim((string) ($body['nama'] ?? ''));
            $noHp = trim((string) ($body['noHp'] ?? ''));
            $alamat = trim((string) ($body['alamat'] ?? ''));

            if ($nama === '' || $noHp === '') {
                sendJson(400, ['error' => 'Nama dan nomor HP pelanggan wajib diisi.']);
            }

            $pdo->beginTransaction();
            $existingIds = $pdo->query('SELECT id FROM pelanggan')->fetchAll(PDO::FETCH_COLUMN);
            $requestedId = trim((string) ($body['id'] ?? ''));
            $id = ($requestedId !== '' && !in_array($requestedId, $existingIds, true))
                ? $requestedId
                : nextSequentialId($existingIds, 'P');

            $stmt = $pdo->prepare('INSERT INTO pelanggan (id, nama, no_hp, alamat) VALUES (:id, :n, :hp, :al)');
            $stmt->execute([':id' => $id, ':n' => $nama, ':hp' => $noHp, ':al' => $alamat !== '' ? $alamat : null]);
            $pdo->commit();

            sendJson(201, ['pelanggan' => ['id' => $id, 'nama' => $nama, 'noHp' => $noHp, 'alamat' => $alamat !== '' ? $alamat : null]]);
        }

        if ($method === 'PUT' && preg_match('#^/admin/pelanggan/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $id = $m[1];
            $body = readJsonBody();
            $nama = trim((string) ($body['nama'] ?? ''));
            $noHp = trim((string) ($body['noHp'] ?? ''));
            $alamat = trim((string) ($body['alamat'] ?? ''));

            if ($nama === '' || $noHp === '') {
                sendJson(400, ['error' => 'Nama dan nomor HP pelanggan wajib diisi.']);
            }

            $pdo->beginTransaction();
            $chk = $pdo->prepare('SELECT id FROM pelanggan WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $id]);
            if (!$chk->fetch()) {
                $pdo->rollBack();
                sendJson(404, ['error' => 'Pelanggan tidak ditemukan.']);
            }

            $stmt = $pdo->prepare('UPDATE pelanggan SET nama = :n, no_hp = :hp, alamat = :al WHERE id = :id');
            $stmt->execute([':n' => $nama, ':hp' => $noHp, ':al' => $alamat !== '' ? $alamat : null, ':id' => $id]);

            $syncOrd = $pdo->prepare('UPDATE pesanan SET nama_pelanggan = :n, no_hp_pelanggan = :hp WHERE pelanggan_id = :pid');
            $syncOrd->execute([':n' => $nama, ':hp' => $noHp, ':pid' => $id]);
            $pdo->commit();

            sendJson(200, ['pelanggan' => ['id' => $id, 'nama' => $nama, 'noHp' => $noHp, 'alamat' => $alamat !== '' ? $alamat : null]]);
        }

        if ($method === 'DELETE' && preg_match('#^/admin/pelanggan/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $id = $m[1];
            $chkOrd = $pdo->prepare('SELECT COUNT(*) FROM pesanan WHERE pelanggan_id = :id');
            $chkOrd->execute([':id' => $id]);
            if ((int) $chkOrd->fetchColumn() > 0) {
                sendJson(400, ['error' => 'Pelanggan tidak dapat dihapus karena masih memiliki riwayat pesanan.']);
            }
            $del = $pdo->prepare('DELETE FROM pelanggan WHERE id = :id');
            $del->execute([':id' => $id]);
            sendJson(200, ['success' => true]);
        }

        // =====================================================================
        // PRODUK CRUD
        // =====================================================================
        if ($method === 'POST' && $route === '/admin/produk') {
            $body = readJsonBody();
            $nama = trim((string) ($body['nama'] ?? ''));
            $kategori = trim((string) ($body['kategori'] ?? 'Cetak'));
            $satuan = trim((string) ($body['satuan'] ?? 'Pcs'));
            $harga = max(0, (int) ($body['harga'] ?? 0));
            $deskripsi = trim((string) ($body['deskripsi'] ?? ''));

            if ($nama === '') {
                sendJson(400, ['error' => 'Nama produk wajib diisi.']);
            }

            $pdo->beginTransaction();
            $existingIds = $pdo->query('SELECT id FROM produk')->fetchAll(PDO::FETCH_COLUMN);
            $requestedId = trim((string) ($body['id'] ?? ''));
            $id = ($requestedId !== '' && !in_array($requestedId, $existingIds, true))
                ? $requestedId
                : nextSequentialId($existingIds, 'PRD');

            $stmt = $pdo->prepare(
                'INSERT INTO produk (id, nama, kategori, satuan, harga, deskripsi) VALUES (:id, :n, :k, :s, :h, :d)'
            );
            $stmt->execute([
                ':id' => $id,
                ':n' => $nama,
                ':k' => $kategori ?: 'Cetak',
                ':s' => $satuan ?: 'Pcs',
                ':h' => $harga,
                ':d' => $deskripsi !== '' ? $deskripsi : null,
            ]);
            $pdo->commit();

            sendJson(201, [
                'produk' => [
                    'id' => $id,
                    'nama' => $nama,
                    'kategori' => $kategori ?: 'Cetak',
                    'satuan' => $satuan ?: 'Pcs',
                    'harga' => $harga,
                    'deskripsi' => $deskripsi !== '' ? $deskripsi : null,
                ],
            ]);
        }

        if ($method === 'PUT' && preg_match('#^/admin/produk/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $id = $m[1];
            $body = readJsonBody();
            $nama = trim((string) ($body['nama'] ?? ''));
            $kategori = trim((string) ($body['kategori'] ?? 'Cetak'));
            $satuan = trim((string) ($body['satuan'] ?? 'Pcs'));
            $harga = max(0, (int) ($body['harga'] ?? 0));
            $deskripsi = trim((string) ($body['deskripsi'] ?? ''));

            if ($nama === '') {
                sendJson(400, ['error' => 'Nama produk wajib diisi.']);
            }

            $stmt = $pdo->prepare(
                'UPDATE produk SET nama = :n, kategori = :k, satuan = :s, harga = :h, deskripsi = :d WHERE id = :id'
            );
            $stmt->execute([
                ':n' => $nama,
                ':k' => $kategori ?: 'Cetak',
                ':s' => $satuan ?: 'Pcs',
                ':h' => $harga,
                ':d' => $deskripsi !== '' ? $deskripsi : null,
                ':id' => $id,
            ]);
            if ($stmt->rowCount() === 0) {
                $chk = $pdo->prepare('SELECT id FROM produk WHERE id = :id');
                $chk->execute([':id' => $id]);
                if (!$chk->fetch()) {
                    sendJson(404, ['error' => 'Produk tidak ditemukan.']);
                }
            }

            sendJson(200, [
                'produk' => [
                    'id' => $id,
                    'nama' => $nama,
                    'kategori' => $kategori ?: 'Cetak',
                    'satuan' => $satuan ?: 'Pcs',
                    'harga' => $harga,
                    'deskripsi' => $deskripsi !== '' ? $deskripsi : null,
                ],
            ]);
        }

        if ($method === 'DELETE' && preg_match('#^/admin/produk/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $stmt = $pdo->prepare('DELETE FROM produk WHERE id = :id');
            $stmt->execute([':id' => $m[1]]);
            sendJson(200, ['success' => true]);
        }

        // =====================================================================
        // PESANAN ADMIN CRUD + KONFIRMASI + DIAMBIL
        // =====================================================================
        if ($method === 'POST' && $route === '/admin/pesanan') {
            $body = readJsonBody();
            $order = $body['order'] ?? null;
            if (!is_array($order)) {
                sendJson(400, ['error' => 'Data pesanan tidak lengkap.']);
            }

            $status = (string) ($order['status'] ?? 'Baru');
            if (!in_array($status, ALLOWED_STATUS_PESANAN, true)) {
                sendJson(400, ['error' => 'Status pesanan tidak valid.']);
            }
            $metodeBayar = (string) ($body['metodeBayar'] ?? 'Cash');
            if (!in_array($metodeBayar, ALLOWED_METODE_PEMBAYARAN, true)) {
                sendJson(400, ['error' => 'Metode pembayaran tidak valid.']);
            }

            $pelangganId = trim((string) ($order['pelangganId'] ?? ''));
            if ($pelangganId === '') {
                sendJson(400, ['error' => 'Pelanggan wajib dipilih.']);
            }
            $chkPel = $pdo->prepare('SELECT id FROM pelanggan WHERE id = :id LIMIT 1');
            $chkPel->execute([':id' => $pelangganId]);
            if (!$chkPel->fetch()) {
                sendJson(400, ['error' => 'Data pelanggan tidak ditemukan.']);
            }

            $pdo->beginTransaction();
            $existingOrders = $pdo->query('SELECT id FROM pesanan')->fetchAll(PDO::FETCH_COLUMN);
            $requestedOrdId = trim((string) ($order['id'] ?? ''));
            $orderId = ($requestedOrdId !== '' && !in_array($requestedOrdId, $existingOrders, true))
                ? $requestedOrdId
                : nextSequentialId($existingOrders, 'ORD');

            $existingPayIds = $pdo->query('SELECT id FROM pembayaran')->fetchAll(PDO::FETCH_COLUMN);
            $payId = nextSequentialId($existingPayIds, 'PAY');

            $totalHarga = max(0, (int) ($order['totalHarga'] ?? 0));
            $hargaSatuan = max(0, (int) ($order['hargaSatuan'] ?? 0));
            $jumlah = max(1, (int) ($order['jumlah'] ?? 1));
            $tglPesanan = trim((string) ($order['tanggalPesanan'] ?? date('Y-m-d'))) ?: date('Y-m-d');
            $deadline = trim((string) ($order['deadline'] ?? $tglPesanan)) ?: $tglPesanan;
            $ukuran = trim((string) ($order['ukuran'] ?? 'Standar')) ?: 'Standar';
            $namaProduk = trim((string) ($order['namaProduk'] ?? 'Produk Cetak'));
            $namaPelanggan = trim((string) ($order['namaPelanggan'] ?? 'Pelanggan'));
            $designMeta = !empty($order['designFile']) && is_array($order['designFile'])
                ? json_encode($order['designFile'])
                : null;

            $insOrd = $pdo->prepare(
                'INSERT INTO pesanan (
                    id, pelanggan_id, nama_pelanggan, no_hp_pelanggan, alamat_pelanggan,
                    produk_id, nama_produk, is_custom_produk, custom_produk_nama, custom_produk_deskripsi,
                    ukuran, jumlah, harga_satuan, total_harga, tanggal_pesanan, deadline,
                    spesifikasi, catatan, status, sumber_order, status_desain, design_file_meta
                ) VALUES (
                    :id, :pid, :np, :hp, :al,
                    :prid, :prn, :icp, :cpn, :cpd,
                    :uk, :jml, :hs, :th, :tgl, :dl,
                    :spk, :cat, :st, :so, :sd, :dfm
                )'
            );
            $insOrd->execute([
                ':id' => $orderId,
                ':pid' => (string) ($order['pelangganId'] ?? ''),
                ':np' => $namaPelanggan,
                ':hp' => !empty($order['noHpPelanggan']) ? (string) $order['noHpPelanggan'] : null,
                ':al' => !empty($order['alamatPelanggan']) ? (string) $order['alamatPelanggan'] : null,
                ':prid' => (string) ($order['produkId'] ?? ''),
                ':prn' => $namaProduk,
                ':icp' => !empty($order['isCustomProduk']) ? 1 : 0,
                ':cpn' => !empty($order['customProdukNama']) ? (string) $order['customProdukNama'] : null,
                ':cpd' => !empty($order['customProdukDeskripsi']) ? (string) $order['customProdukDeskripsi'] : null,
                ':uk' => $ukuran,
                ':jml' => $jumlah,
                ':hs' => $hargaSatuan,
                ':th' => $totalHarga,
                ':tgl' => $tglPesanan,
                ':dl' => $deadline,
                ':spk' => !empty($order['spesifikasi']) ? (string) $order['spesifikasi'] : null,
                ':cat' => (string) ($order['catatan'] ?? ''),
                ':st' => $status,
                ':so' => 'Admin',
                ':sd' => !empty($order['statusDesain']) ? (string) $order['statusDesain'] : null,
                ':dfm' => $designMeta,
            ]);

            $dpAmount = min($totalHarga, max(0, (int) ($body['dpAmount'] ?? 0)));
            $remaining = max(0, $totalHarga - $dpAmount);
            $payStatus = ($remaining === 0 && $totalHarga > 0) ? 'Lunas' : ($dpAmount > 0 ? 'DP' : 'Belum Lunas');

            $insPay = $pdo->prepare(
                'INSERT INTO pembayaran (
                    id, nomor_pesanan, nama_pelanggan, total_tagihan, jumlah_dibayar,
                    sisa_pembayaran, metode_pembayaran, status_pembayaran, tanggal_pembayaran, catatan
                ) VALUES (:id, :no, :np, :tt, :jd, :sp, :mp, :st, :tgl, :cat)'
            );
            $insPay->execute([
                ':id' => $payId,
                ':no' => $orderId,
                ':np' => $namaPelanggan,
                ':tt' => $totalHarga,
                ':jd' => $dpAmount,
                ':sp' => $remaining,
                ':mp' => $metodeBayar,
                ':st' => $payStatus,
                ':tgl' => $tglPesanan,
                ':cat' => $dpAmount > 0 ? "Pembayaran awal $payStatus" : 'Menunggu pembayaran kasir',
            ]);

            $produksiRow = null;
            if ($status !== 'Menunggu Konfirmasi' && $status !== 'Dibatalkan') {
                $prodId = 'PRD-' . $orderId;
                $insProd = $pdo->prepare(
                    'INSERT INTO produksi (
                        id, nomor_pesanan, nama_pelanggan, produk, jumlah, ukuran,
                        deadline, status_produksi, petugas, catatan, updated_at
                    ) VALUES (:id, :no, :np, :pr, :jml, :uk, :dl, :sp, :pt, :cat, :up)'
                );
                $insProd->execute([
                    ':id' => $prodId,
                    ':no' => $orderId,
                    ':np' => $namaPelanggan,
                    ':pr' => $namaProduk . ($ukuran !== '' ? " ($ukuran)" : ''),
                    ':jml' => $jumlah,
                    ':uk' => $ukuran,
                    ':dl' => $deadline,
                    ':sp' => 'Menunggu',
                    ':pt' => $currentUser['name'],
                    ':cat' => !empty($order['spesifikasi']) ? (string) $order['spesifikasi'] : ((string) ($order['catatan'] ?? 'Pesanan baru masuk')),
                    ':up' => $tglPesanan . ' ' . date('H:i'),
                ]);
                $prStmt = $pdo->prepare('SELECT * FROM produksi WHERE id = :id');
                $prStmt->execute([':id' => $prodId]);
                $produksiRow = $prStmt->fetch();
            }

            $pdo->commit();

            $oStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id');
            $oStmt->execute([':id' => $orderId]);
            $pStmt = $pdo->prepare('SELECT * FROM pembayaran WHERE id = :id');
            $pStmt->execute([':id' => $payId]);

            sendJson(201, [
                'order' => formatPesananRow($oStmt->fetch()),
                'payment' => formatPembayaranRow($pStmt->fetch()),
                'produksiItem' => $produksiRow ? formatProduksiRow($produksiRow) : null,
            ]);
        }

        if ($method === 'PUT' && preg_match('#^/admin/pesanan/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $orderId = $m[1];
            $body = readJsonBody();
            $status = (string) ($body['status'] ?? '');
            if (!in_array($status, ALLOWED_STATUS_PESANAN, true)) {
                sendJson(400, ['error' => 'Status pesanan tidak valid.']);
            }

            $pdo->beginTransaction();
            $chk = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $orderId]);
            if (!$chk->fetch()) {
                $pdo->rollBack();
                sendJson(404, ['error' => 'Pesanan tidak ditemukan.']);
            }

            $totalHarga = max(0, (int) ($body['totalHarga'] ?? 0));
            $hargaSatuan = max(0, (int) ($body['hargaSatuan'] ?? 0));
            $jumlah = max(1, (int) ($body['jumlah'] ?? 1));
            $namaPelanggan = trim((string) ($body['namaPelanggan'] ?? ''));
            $namaProduk = trim((string) ($body['namaProduk'] ?? ''));
            $ukuran = trim((string) ($body['ukuran'] ?? 'Standar'));
            $deadline = trim((string) ($body['deadline'] ?? ''));
            $catatan = (string) ($body['catatan'] ?? '');

            $uOrd = $pdo->prepare(
                'UPDATE pesanan SET
                    pelanggan_id = :pid, nama_pelanggan = :np, no_hp_pelanggan = :hp, alamat_pelanggan = :al,
                    produk_id = :prid, nama_produk = :prn, ukuran = :uk, jumlah = :jml,
                    harga_satuan = :hs, total_harga = :th, tanggal_pesanan = :tgl, deadline = :dl,
                    spesifikasi = :spk, catatan = :cat, status = :st
                 WHERE id = :id'
            );
            $uOrd->execute([
                ':pid' => (string) ($body['pelangganId'] ?? ''),
                ':np' => $namaPelanggan,
                ':hp' => !empty($body['noHpPelanggan']) ? (string) $body['noHpPelanggan'] : null,
                ':al' => !empty($body['alamatPelanggan']) ? (string) $body['alamatPelanggan'] : null,
                ':prid' => (string) ($body['produkId'] ?? ''),
                ':prn' => $namaProduk,
                ':uk' => $ukuran,
                ':jml' => $jumlah,
                ':hs' => $hargaSatuan,
                ':th' => $totalHarga,
                ':tgl' => (string) ($body['tanggalPesanan'] ?? date('Y-m-d')),
                ':dl' => $deadline,
                ':spk' => !empty($body['spesifikasi']) ? (string) $body['spesifikasi'] : null,
                ':cat' => $catatan,
                ':st' => $status,
                ':id' => $orderId,
            ]);

            $pStmt = $pdo->prepare('SELECT * FROM pembayaran WHERE nomor_pesanan = :no LIMIT 1');
            $pStmt->execute([':no' => $orderId]);
            $payRow = $pStmt->fetch();
            if ($payRow) {
                $dibayar = (int) $payRow['jumlah_dibayar'];
                $sisa = max(0, $totalHarga - $dibayar);
                $stBayar = ($sisa === 0 && $totalHarga > 0) ? 'Lunas' : ($dibayar > 0 ? 'DP' : 'Belum Lunas');
                $pdo->prepare(
                    'UPDATE pembayaran SET nama_pelanggan = :np, total_tagihan = :tt, sisa_pembayaran = :sp, status_pembayaran = :sb WHERE id = :id'
                )->execute([
                    ':np' => $namaPelanggan,
                    ':tt' => $totalHarga,
                    ':sp' => $sisa,
                    ':sb' => $stBayar,
                    ':id' => $payRow['id'],
                ]);
                $pStmt->execute([':no' => $orderId]);
                $payRow = $pStmt->fetch();
            }

            $prStmt = $pdo->prepare('SELECT * FROM produksi WHERE nomor_pesanan = :no LIMIT 1');
            $prStmt->execute([':no' => $orderId]);
            $prodRow = $prStmt->fetch();
            if ($prodRow) {
                $pdo->prepare(
                    'UPDATE produksi SET nama_pelanggan = :np, produk = :pr, jumlah = :jml, ukuran = :uk, deadline = :dl, catatan = :cat WHERE id = :id'
                )->execute([
                    ':np' => $namaPelanggan,
                    ':pr' => $namaProduk . ($ukuran !== '' ? " ($ukuran)" : ''),
                    ':jml' => $jumlah,
                    ':uk' => $ukuran,
                    ':dl' => $deadline,
                    ':cat' => $catatan !== '' ? $catatan : $prodRow['catatan'],
                    ':id' => $prodRow['id'],
                ]);
                $prStmt->execute([':no' => $orderId]);
                $prodRow = $prStmt->fetch();
            }

            $pdo->commit();

            $oStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id');
            $oStmt->execute([':id' => $orderId]);
            sendJson(200, [
                'order' => formatPesananRow($oStmt->fetch()),
                'payment' => $payRow ? formatPembayaranRow($payRow) : null,
                'produksiItem' => $prodRow ? formatProduksiRow($prodRow) : null,
            ]);
        }

        // Konfirmasi Pesanan Online -> Masuk Produksi
        if ($method === 'POST' && preg_match('#^/admin/pesanan/([A-Za-z0-9_-]+)/confirm$#', $route, $m)) {
            $orderId = $m[1];
            $body = readJsonBody();
            $totalHarga = max(0, (int) ($body['totalHarga'] ?? 0));
            $deadline = trim((string) ($body['deadline'] ?? ''));
            $catatan = trim((string) ($body['catatan'] ?? ''));

            $pdo->beginTransaction();
            $oStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id LIMIT 1');
            $oStmt->execute([':id' => $orderId]);
            $order = $oStmt->fetch();
            if (!$order) {
                $pdo->rollBack();
                sendJson(404, ['error' => 'Pesanan tidak ditemukan.']);
            }

            $resolvedDeadline = $deadline !== '' ? $deadline : (string) $order['deadline'];
            $uOrd = $pdo->prepare('UPDATE pesanan SET status = :st, total_harga = :th, deadline = :dl, catatan = :cat WHERE id = :id');
            $uOrd->execute([':st' => 'Diproses', ':th' => $totalHarga, ':dl' => $resolvedDeadline, ':cat' => $catatan, ':id' => $orderId]);

            $pStmt = $pdo->prepare('SELECT * FROM pembayaran WHERE nomor_pesanan = :no LIMIT 1');
            $pStmt->execute([':no' => $orderId]);
            if ($pay = $pStmt->fetch()) {
                $sisa = max(0, $totalHarga - (int) $pay['jumlah_dibayar']);
                $stBayar = ($sisa === 0 && $totalHarga > 0) ? 'Lunas' : ((int) $pay['jumlah_dibayar'] > 0 ? 'DP' : 'Belum Lunas');
                $uPay = $pdo->prepare('UPDATE pembayaran SET total_tagihan = :tt, sisa_pembayaran = :sp, status_pembayaran = :sb WHERE id = :id');
                $uPay->execute([':tt' => $totalHarga, ':sp' => $sisa, ':sb' => $stBayar, ':id' => $pay['id']]);
            }

            $prodId = 'PRD-' . $orderId;
            $now = date('Y-m-d H:i');
            $insProd = $pdo->prepare(
                'INSERT INTO produksi (id, nomor_pesanan, nama_pelanggan, produk, jumlah, ukuran, deadline, status_produksi, petugas, catatan, updated_at)
                 VALUES (:id, :no, :np, :pr, :jml, :uk, :dl, :sp, :pt, :cat, :up)
                 ON DUPLICATE KEY UPDATE deadline = VALUES(deadline), catatan = VALUES(catatan), updated_at = VALUES(updated_at)'
            );
            $insProd->execute([
                ':id' => $prodId,
                ':no' => $orderId,
                ':np' => $order['nama_pelanggan'],
                ':pr' => $order['nama_produk'] . ($order['ukuran'] ? ' (' . $order['ukuran'] . ')' : ''),
                ':jml' => (int) $order['jumlah'],
                ':uk' => $order['ukuran'],
                ':dl' => $resolvedDeadline,
                ':sp' => 'Menunggu',
                ':pt' => $currentUser['name'],
                ':cat' => $order['spesifikasi'] ?: $catatan ?: 'Dikonfirmasi Admin',
                ':up' => $now,
            ]);
            $pdo->commit();

            $oStmt->execute([':id' => $orderId]);
            $pStmt->execute([':no' => $orderId]);
            $prStmt = $pdo->prepare('SELECT * FROM produksi WHERE id = :id');
            $prStmt->execute([':id' => $prodId]);
            $payUpdated = $pStmt->fetch();

            sendJson(200, [
                'order' => formatPesananRow($oStmt->fetch()),
                'payment' => $payUpdated ? formatPembayaranRow($payUpdated) : null,
                'produksiItem' => formatProduksiRow($prStmt->fetch()),
            ]);
        }

        // Tandai Pesanan Sudah Diambil
        if ($method === 'POST' && preg_match('#^/admin/pesanan/([A-Za-z0-9_-]+)/diambil$#', $route, $m)) {
            $orderId = $m[1];
            $upd = $pdo->prepare("UPDATE pesanan SET status = 'Diambil' WHERE id = :id");
            $upd->execute([':id' => $orderId]);

            $oStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id LIMIT 1');
            $oStmt->execute([':id' => $orderId]);
            $row = $oStmt->fetch();
            if (!$row) {
                sendJson(404, ['error' => 'Pesanan tidak ditemukan.']);
            }
            sendJson(200, ['order' => formatPesananRow($row)]);
        }

        // Hapus Pesanan + File Desain Terkait
        if ($method === 'DELETE' && preg_match('#^/admin/pesanan/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $orderId = $m[1];
            $pdo->beginTransaction();
            $oStmt = $pdo->prepare('SELECT design_file_meta FROM pesanan WHERE id = :id LIMIT 1');
            $oStmt->execute([':id' => $orderId]);
            $row = $oStmt->fetch();

            $fileId = null;
            if ($row && !empty($row['design_file_meta'])) {
                $meta = json_decode((string) $row['design_file_meta'], true);
                if (is_array($meta) && !empty($meta['fileId'])) {
                    $fileId = (string) $meta['fileId'];
                }
            }

            $pdo->prepare('DELETE FROM pesanan WHERE id = :id')->execute([':id' => $orderId]);
            if ($fileId !== null) {
                $pdo->prepare('DELETE FROM design_files WHERE file_id = :fid')->execute([':fid' => $fileId]);
            }
            $pdo->commit();
            sendJson(200, ['success' => true]);
        }

        // =====================================================================
        // PRODUKSI & PEMBAYARAN
        // =====================================================================
        if ($method === 'PUT' && preg_match('#^/admin/produksi/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $prodId = $m[1];
            $body = readJsonBody();
            $newStatus = trim((string) ($body['statusProduksi'] ?? ''));
            if (!in_array($newStatus, ALLOWED_STATUS_PRODUKSI, true)) {
                sendJson(400, ['error' => 'Status produksi tidak valid.']);
            }
            $petugas = isset($body['petugas']) ? trim((string) $body['petugas']) : null;
            $catatan = array_key_exists('catatan', $body) ? (string) ($body['catatan'] ?? '') : null;

            $pdo->beginTransaction();
            $stmt = $pdo->prepare('SELECT * FROM produksi WHERE id = :id LIMIT 1');
            $stmt->execute([':id' => $prodId]);
            $row = $stmt->fetch();
            if (!$row) {
                $pdo->rollBack();
                sendJson(404, ['error' => 'Data produksi tidak ditemukan.']);
            }

            $upd = $pdo->prepare('UPDATE produksi SET status_produksi = :sp, petugas = :pt, catatan = :cat, updated_at = :up WHERE id = :id');
            $upd->execute([
                ':sp' => $newStatus,
                ':pt' => ($petugas !== null && $petugas !== '') ? $petugas : $row['petugas'],
                ':cat' => $catatan !== null ? $catatan : $row['catatan'],
                ':up' => date('Y-m-d H:i'),
                ':id' => $prodId,
            ]);

            $updatedOrder = null;
            if ($newStatus === 'Selesai') {
                $pdo->prepare('UPDATE pesanan SET status = :st WHERE id = :id')
                    ->execute([':st' => 'Selesai', ':id' => $row['nomor_pesanan']]);
            } elseif ($newStatus === 'Sedang Diproduksi' || $newStatus === 'Finishing') {
                $pdo->prepare("UPDATE pesanan SET status = 'Dalam Produksi' WHERE id = :id AND status NOT IN ('Diambil', 'Dibatalkan')")
                    ->execute([':id' => $row['nomor_pesanan']]);
            }

            $stmt->execute([':id' => $prodId]);
            $prodAfter = $stmt->fetch();
            $oStmt = $pdo->prepare('SELECT * FROM pesanan WHERE id = :id LIMIT 1');
            $oStmt->execute([':id' => $row['nomor_pesanan']]);
            $ordAfter = $oStmt->fetch();
            $pdo->commit();

            sendJson(200, [
                'produksiItem' => formatProduksiRow($prodAfter),
                'order' => $ordAfter ? formatPesananRow($ordAfter) : null,
            ]);
        }

        if ($method === 'PUT' && preg_match('#^/admin/pembayaran/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $payId = $m[1];
            $body = readJsonBody();
            $metode = (string) ($body['metodePembayaran'] ?? 'Cash');
            $status = (string) ($body['statusPembayaran'] ?? 'Belum Lunas');

            if (!in_array($metode, ALLOWED_METODE_PEMBAYARAN, true)) {
                sendJson(400, ['error' => 'Metode pembayaran tidak valid.']);
            }
            if (!in_array($status, ALLOWED_STATUS_PEMBAYARAN, true)) {
                sendJson(400, ['error' => 'Status pembayaran tidak valid.']);
            }

            $chk = $pdo->prepare('SELECT id FROM pembayaran WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $payId]);
            if (!$chk->fetch()) {
                sendJson(404, ['error' => 'Data pembayaran tidak ditemukan.']);
            }

            $stmt = $pdo->prepare(
                'UPDATE pembayaran SET total_tagihan = :tt, jumlah_dibayar = :jd, sisa_pembayaran = :sp,
                 metode_pembayaran = :mp, status_pembayaran = :sb, tanggal_pembayaran = :tp, catatan = :cat
                 WHERE id = :id'
            );
            $stmt->execute([
                ':tt' => max(0, (int) ($body['totalTagihan'] ?? 0)),
                ':jd' => max(0, (int) ($body['jumlahDibayar'] ?? 0)),
                ':sp' => max(0, (int) ($body['sisaPembayaran'] ?? 0)),
                ':mp' => $metode,
                ':sb' => $status,
                ':tp' => (string) ($body['tanggalPembayaran'] ?? date('Y-m-d')),
                ':cat' => isset($body['catatan']) ? (string) $body['catatan'] : null,
                ':id' => $payId,
            ]);

            $pStmt = $pdo->prepare('SELECT * FROM pembayaran WHERE id = :id');
            $pStmt->execute([':id' => $payId]);
            sendJson(200, ['pembayaran' => formatPembayaranRow($pStmt->fetch())]);
        }

        // =====================================================================
        // STOK BAHAN CRUD
        // =====================================================================
        if ($method === 'POST' && $route === '/admin/stok') {
            $body = readJsonBody();
            $namaBahan = trim((string) ($body['namaBahan'] ?? ''));
            $kategori = trim((string) ($body['kategori'] ?? 'Bahan Cetak'));
            $jumlah = max(0, (int) ($body['jumlah'] ?? 0));
            $satuan = trim((string) ($body['satuan'] ?? 'Pcs'));
            $statusStok = (string) ($body['statusStok'] ?? 'Aman');

            if ($namaBahan === '') {
                sendJson(400, ['error' => 'Nama bahan baku wajib diisi.']);
            }
            if (!in_array($statusStok, ALLOWED_STATUS_STOK, true)) {
                sendJson(400, ['error' => 'Status stok tidak valid.']);
            }

            $pdo->beginTransaction();
            $existingIds = $pdo->query('SELECT id FROM stok_bahan')->fetchAll(PDO::FETCH_COLUMN);
            $requestedId = trim((string) ($body['id'] ?? ''));
            $id = ($requestedId !== '' && !in_array($requestedId, $existingIds, true))
                ? $requestedId
                : nextSequentialId($existingIds, 'STK');

            $stmt = $pdo->prepare(
                'INSERT INTO stok_bahan (id, nama_bahan, kategori, jumlah, satuan, status_stok)
                 VALUES (:id, :nb, :kat, :jml, :sat, :st)'
            );
            $stmt->execute([
                ':id' => $id,
                ':nb' => $namaBahan,
                ':kat' => $kategori ?: 'Bahan Cetak',
                ':jml' => $jumlah,
                ':sat' => $satuan ?: 'Pcs',
                ':st' => $statusStok,
            ]);
            $pdo->commit();

            sendJson(201, [
                'stok' => [
                    'id' => $id,
                    'namaBahan' => $namaBahan,
                    'kategori' => $kategori ?: 'Bahan Cetak',
                    'jumlah' => $jumlah,
                    'satuan' => $satuan ?: 'Pcs',
                    'statusStok' => $statusStok,
                ],
            ]);
        }

        if ($method === 'PUT' && preg_match('#^/admin/stok/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $id = $m[1];
            $body = readJsonBody();
            $namaBahan = trim((string) ($body['namaBahan'] ?? ''));
            $kategori = trim((string) ($body['kategori'] ?? 'Bahan Cetak'));
            $jumlah = max(0, (int) ($body['jumlah'] ?? 0));
            $satuan = trim((string) ($body['satuan'] ?? 'Pcs'));
            $statusStok = (string) ($body['statusStok'] ?? 'Aman');

            if ($namaBahan === '') {
                sendJson(400, ['error' => 'Nama bahan baku wajib diisi.']);
            }
            if (!in_array($statusStok, ALLOWED_STATUS_STOK, true)) {
                sendJson(400, ['error' => 'Status stok tidak valid.']);
            }

            $chk = $pdo->prepare('SELECT id FROM stok_bahan WHERE id = :id LIMIT 1');
            $chk->execute([':id' => $id]);
            if (!$chk->fetch()) {
                sendJson(404, ['error' => 'Data stok bahan tidak ditemukan.']);
            }

            $stmt = $pdo->prepare(
                'UPDATE stok_bahan SET nama_bahan = :nb, kategori = :kat, jumlah = :jml, satuan = :sat, status_stok = :st WHERE id = :id'
            );
            $stmt->execute([
                ':nb' => $namaBahan,
                ':kat' => $kategori ?: 'Bahan Cetak',
                ':jml' => $jumlah,
                ':sat' => $satuan ?: 'Pcs',
                ':st' => $statusStok,
                ':id' => $id,
            ]);

            sendJson(200, [
                'stok' => [
                    'id' => $id,
                    'namaBahan' => $namaBahan,
                    'kategori' => $kategori ?: 'Bahan Cetak',
                    'jumlah' => $jumlah,
                    'satuan' => $satuan ?: 'Pcs',
                    'statusStok' => $statusStok,
                ],
            ]);
        }

        if ($method === 'DELETE' && preg_match('#^/admin/stok/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $stmt = $pdo->prepare('DELETE FROM stok_bahan WHERE id = :id');
            $stmt->execute([':id' => $m[1]]);
            sendJson(200, ['success' => true]);
        }

        // =====================================================================
        // DOWNLOAD / PREVIEW FILE DESAIN ADMIN
        // =====================================================================
        if ($method === 'GET' && preg_match('#^/admin/design-files/([A-Za-z0-9_-]+)$#', $route, $m)) {
            $stmt = $pdo->prepare('SELECT * FROM design_files WHERE file_id = :fid LIMIT 1');
            $stmt->execute([':fid' => $m[1]]);
            $row = $stmt->fetch();
            if (!$row) {
                sendJson(404, ['error' => 'File desain tidak ditemukan.']);
            }

            $contentType = getSafeContentType((string) $row['extension']);
            $safeName = sanitizeFileName((string) $row['file_name']);
            $asciiName = preg_replace('/[^\x20-\x7E]/', '_', $safeName) ?: 'desain';

            header("Content-Type: $contentType");
            header('X-Content-Type-Options: nosniff');
            header("Content-Disposition: inline; filename=\"$asciiName\"; filename*=UTF-8''" . rawurlencode($safeName));
            echo $row['data'];
            exit;
        }
    }

    sendJson(404, ['error' => 'Endpoint API tidak ditemukan.']);
} catch (Throwable $e) {
    error_log('API Error: ' . $e->getMessage());
    sendJson(500, ['error' => 'Terjadi kesalahan pada server database.']);
}
