<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../helpers/response.php';
require_once __DIR__ . '/../helpers/auth.php';
require_once __DIR__ . '/../helpers/upload.php';

sendCorsHeaders();

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$method = $_SERVER['REQUEST_METHOD'];
$route = trim((string) ($_GET['route'] ?? ''), '/');

if ($route === '') {
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
    $pos = strpos($path, '/api/');
    if ($pos !== false) {
        $route = trim(substr($path, $pos + 5), '/');
    }
}

$segments = $route === '' ? [] : explode('/', $route);

try {
    $pdo = getDB();
} catch (Throwable $e) {
    jsonError('Koneksi database MySQL gagal. Periksa konfigurasi XAMPP/MySQL Anda.', 500);
}

function hydrateOrder(PDO $pdo, array $row): array
{
    $orderId = (int) $row['id'];

    $stmtDesign = $pdo->prepare('SELECT id, pesanan_id, nama_file_asli, mime_type, ukuran_bytes, catatan_desain, uploaded_at FROM desain WHERE pesanan_id = ? ORDER BY id ASC');
    $stmtDesign->execute([$orderId]);
    $designs = $stmtDesign->fetchAll();

    $stmtPay = $pdo->prepare('
        SELECT p.id, p.pesanan_id, p.metode, p.jenis_pembayaran, p.jumlah, p.nama_pengirim,
               (p.stored_bukti_filename IS NOT NULL AND p.stored_bukti_filename <> "") AS has_bukti,
               p.bukti_mime_type, p.status_verifikasi, p.catatan_verifikasi,
               p.verified_by, u.nama AS verified_by_name, p.verified_at, p.created_at
        FROM pembayaran p
        LEFT JOIN users u ON u.id = p.verified_by
        WHERE p.pesanan_id = ?
        ORDER BY p.created_at DESC, p.id DESC
    ');
    $stmtPay->execute([$orderId]);
    $payments = array_map(static function (array $p): array {
        $p['id'] = (int) $p['id'];
        $p['pesanan_id'] = (int) $p['pesanan_id'];
        $p['jumlah'] = (int) $p['jumlah'];
        $p['has_bukti'] = (bool) $p['has_bukti'];
        $p['verified_by'] = $p['verified_by'] !== null ? (int) $p['verified_by'] : null;
        return $p;
    }, $stmtPay->fetchAll());

    $stmtProd = $pdo->prepare('
        SELECT pr.id, pr.pesanan_id, pr.status_produksi, pr.operator_id, u.nama AS operator_nama, pr.catatan_produksi, pr.updated_at
        FROM produksi pr
        LEFT JOIN users u ON u.id = pr.operator_id
        WHERE pr.pesanan_id = ?
        LIMIT 1
    ');
    $stmtProd->execute([$orderId]);
    $prod = $stmtProd->fetch() ?: [
        'id' => 0,
        'pesanan_id' => $orderId,
        'status_produksi' => 'Antrian',
        'operator_id' => null,
        'operator_nama' => null,
        'catatan_produksi' => '',
        'updated_at' => $row['updated_at'],
    ];

    return [
        'id' => $orderId,
        'kode_pesanan' => $row['kode_pesanan'],
        'pelanggan_id' => (int) $row['pelanggan_id'],
        'pelanggan_nama' => $row['pelanggan_nama'],
        'pelanggan_whatsapp' => $row['pelanggan_whatsapp'],
        'produk_id' => (int) $row['produk_id'],
        'nama_produk' => $row['nama_produk_snapshot'],
        'satuan' => $row['satuan_snapshot'],
        'jumlah' => (int) $row['jumlah'],
        'ukuran' => $row['ukuran'],
        'bahan' => $row['bahan'],
        'jenis_cetakan' => $row['jenis_cetakan'],
        'finishing' => $row['finishing'],
        'catatan' => $row['catatan'] ?? '',
        'harga_satuan' => (int) $row['harga_satuan'],
        'total_harga' => (int) $row['total_harga'],
        'status_pesanan' => $row['status_pesanan'],
        'status_pembayaran' => $row['status_pembayaran'],
        'created_at' => $row['created_at'],
        'updated_at' => $row['updated_at'],
        'desain' => array_map(static function (array $d): array {
            $d['id'] = (int) $d['id'];
            $d['pesanan_id'] = (int) $d['pesanan_id'];
            $d['ukuran_bytes'] = (int) $d['ukuran_bytes'];
            return $d;
        }, $designs),
        'pembayaran' => $payments,
        'produksi' => [
            'id' => (int) $prod['id'],
            'pesanan_id' => (int) $prod['pesanan_id'],
            'status_produksi' => $prod['status_produksi'],
            'operator_id' => $prod['operator_id'] !== null ? (int) $prod['operator_id'] : null,
            'operator_nama' => $prod['operator_nama'],
            'catatan_produksi' => $prod['catatan_produksi'] ?? '',
            'updated_at' => $prod['updated_at'],
        ],
    ];
}

function recalculateOrderPaymentStatus(PDO $pdo, int $orderId): string
{
    $stmtOrder = $pdo->prepare('SELECT total_harga FROM pesanan WHERE id = ? LIMIT 1');
    $stmtOrder->execute([$orderId]);
    $order = $stmtOrder->fetch();
    if (!$order) {
        return 'Belum Lunas';
    }
    $total = (int) $order['total_harga'];

    $stmtSum = $pdo->prepare('SELECT COALESCE(SUM(jumlah), 0) AS total_verified FROM pembayaran WHERE pesanan_id = ? AND status_verifikasi = "Terverifikasi"');
    $stmtSum->execute([$orderId]);
    $paid = (int) ($stmtSum->fetch()['total_verified'] ?? 0);

    $newStatus = 'Belum Lunas';
    if ($paid >= $total && $total > 0) {
        $newStatus = 'Lunas';
    } elseif ($paid > 0) {
        $newStatus = 'DP';
    }

    $stmtUpd = $pdo->prepare('UPDATE pesanan SET status_pembayaran = ? WHERE id = ?');
    $stmtUpd->execute([$newStatus, $orderId]);
    return $newStatus;
}

// ============================================================================
// ROUTING REST API
// ============================================================================

// GET /api/health
if ($route === 'health' && $method === 'GET') {
    jsonResponse(['ok' => true, 'engine' => 'php-mysql']);
}

// GET /api/store-info
if ($route === 'store-info' && $method === 'GET') {
    jsonResponse([
        'nama_toko' => 'KANAN COPYING & PRINTING',
        'alamat_toko' => 'Jl. Raya Pendidikan No. 48, Ruko Kanan Blok B, Kota Malang',
        'no_whatsapp_toko' => '6281234567890',
        'jam_operasional' => 'Senin – Sabtu, 07.30 – 21.00 WIB',
        'rekening_bank' => [
            ['bank' => 'BCA', 'nomor' => '123-456-7890', 'atas_nama' => 'KANAN COPYING & PRINTING'],
            ['bank' => 'BRI', 'nomor' => '0051-01-002345-56-7', 'atas_nama' => 'KANAN COPYING & PRINTING'],
            ['bank' => 'QRIS Toko', 'nomor' => 'Scan di kasir / konfirmasi WA setelah pesan', 'atas_nama' => 'KANAN PRINTING'],
        ],
    ]);
}

// AUTH ROUTES
if (($segments[0] ?? '') === 'auth') {
    $action = $segments[1] ?? '';

    if ($action === 'status' && $method === 'GET') {
        $count = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        jsonResponse(['needs_setup' => $count === 0]);
    }

    if ($action === 'claim-admin' && $method === 'POST') {
        $count = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        if ($count > 0) {
            jsonError('Akun admin awal sudah diaktivasi. Silakan login menggunakan akun staf.', 403);
        }
        $body = getJsonBody();
        $nama = trim((string) ($body['nama'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (mb_strlen($nama) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
            jsonError('Isi nama lengkap, email valid, dan password minimal 6 karakter.', 400);
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $pdo->prepare('INSERT INTO users (nama, email, password_hash, role, aktif) VALUES (?, ?, ?, "admin", 1)');
        $stmt->execute([$nama, $email, $hash]);
        $id = (int) $pdo->lastInsertId();

        $user = [
            'id' => $id,
            'nama' => $nama,
            'email' => $email,
            'role' => 'admin',
            'aktif' => true,
            'created_at' => date('Y-m-d H:i:s'),
        ];
        jsonResponse(['token' => issueToken($user), 'user' => $user], 201);
    }

    if ($action === 'login' && $method === 'POST') {
        $body = getJsonBody();
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || $password === '') {
            jsonError('Email dan password wajib diisi.', 400);
        }

        $stmt = $pdo->prepare('SELECT id, nama, email, password_hash, role, aktif, created_at FROM users WHERE email = ? LIMIT 1');
        $stmt->execute([$email]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($password, $row['password_hash'])) {
            jsonError('Email atau password tidak sesuai.', 401);
        }
        if (!(int) $row['aktif']) {
            jsonError('Akun pegawai ini sedang dinonaktifkan oleh admin.', 403);
        }

        $user = [
            'id' => (int) $row['id'],
            'nama' => $row['nama'],
            'email' => $row['email'],
            'role' => $row['role'],
            'aktif' => (bool) $row['aktif'],
            'created_at' => $row['created_at'],
        ];
        jsonResponse(['token' => issueToken($user), 'user' => $user]);
    }

    if ($action === 'me' && $method === 'GET') {
        $user = requireStaff($pdo);
        $user['id'] = (int) $user['id'];
        $user['aktif'] = (bool) $user['aktif'];
        jsonResponse(['user' => $user]);
    }
}

// PRODUCTS ROUTES
if (($segments[0] ?? '') === 'products') {
    $productId = isset($segments[1]) ? (int) $segments[1] : 0;

    if ($method === 'GET' && $productId === 0) {
        $includeAll = ($_GET['all'] ?? '') === '1';
        if ($includeAll) {
            requireStaff($pdo);
            $stmt = $pdo->query('SELECT * FROM produk_jasa ORDER BY id ASC');
        } else {
            $stmt = $pdo->query('SELECT * FROM produk_jasa WHERE aktif = 1 ORDER BY id ASC');
        }
        $items = array_map(static function (array $p): array {
            return [
                'id' => (int) $p['id'],
                'nama' => $p['nama'],
                'kategori' => $p['kategori'],
                'deskripsi' => $p['deskripsi'],
                'satuan' => $p['satuan'],
                'harga_dasar' => (int) $p['harga_dasar'],
                'estimasi_pengerjaan' => $p['estimasi_pengerjaan'],
                'butuh_desain' => (bool) $p['butuh_desain'],
                'opsi_ukuran' => json_decode($p['opsi_ukuran'], true) ?: [],
                'opsi_bahan' => json_decode($p['opsi_bahan'], true) ?: [],
                'opsi_finishing' => json_decode($p['opsi_finishing'], true) ?: [],
                'gambar_url' => $p['gambar_url'],
                'aktif' => (bool) $p['aktif'],
                'created_at' => $p['created_at'],
            ];
        }, $stmt->fetchAll());
        jsonResponse(['products' => $items]);
    }

    if ($method === 'POST' && $productId === 0) {
        requireStaff($pdo, ['admin']);
        $body = getJsonBody();
        $nama = trim((string) ($body['nama'] ?? ''));
        $kategori = trim((string) ($body['kategori'] ?? ''));
        $deskripsi = trim((string) ($body['deskripsi'] ?? ''));
        $satuan = trim((string) ($body['satuan'] ?? 'pcs'));
        $hargaDasar = (int) ($body['harga_dasar'] ?? 0);
        $estimasi = trim((string) ($body['estimasi_pengerjaan'] ?? '1 hari kerja'));

        if ($nama === '' || $kategori === '' || $hargaDasar <= 0) {
            jsonError('Nama produk, kategori, dan harga dasar (> 0) wajib diisi.', 400);
        }

        $stmt = $pdo->prepare('
            INSERT INTO produk_jasa
            (nama, kategori, deskripsi, satuan, harga_dasar, estimasi_pengerjaan, butuh_desain, opsi_ukuran, opsi_bahan, opsi_finishing, gambar_url, aktif)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');
        $stmt->execute([
            $nama,
            $kategori,
            $deskripsi,
            $satuan,
            $hargaDasar,
            $estimasi,
            !empty($body['butuh_desain']) ? 1 : 0,
            json_encode($body['opsi_ukuran'] ?? ['Standar']),
            json_encode($body['opsi_bahan'] ?? ['Standar']),
            json_encode($body['opsi_finishing'] ?? ['Tanpa Finishing']),
            trim((string) ($body['gambar_url'] ?? '/src/assets/images/product_document_printing_1795478651322.jpg')),
            isset($body['aktif']) ? ($body['aktif'] ? 1 : 0) : 1,
        ]);
        jsonResponse(['id' => (int) $pdo->lastInsertId(), 'message' => 'Produk berhasil ditambahkan.'], 201);
    }

    if (($method === 'PUT' || $method === 'PATCH') && $productId > 0) {
        requireStaff($pdo, ['admin']);
        $body = getJsonBody();
        $stmt = $pdo->prepare('
            UPDATE produk_jasa
            SET nama = ?, kategori = ?, deskripsi = ?, satuan = ?, harga_dasar = ?,
                estimasi_pengerjaan = ?, butuh_desain = ?, opsi_ukuran = ?, opsi_bahan = ?,
                opsi_finishing = ?, gambar_url = ?, aktif = ?
            WHERE id = ?
        ');
        $stmt->execute([
            trim((string) ($body['nama'] ?? '')),
            trim((string) ($body['kategori'] ?? '')),
            trim((string) ($body['deskripsi'] ?? '')),
            trim((string) ($body['satuan'] ?? 'pcs')),
            (int) ($body['harga_dasar'] ?? 0),
            trim((string) ($body['estimasi_pengerjaan'] ?? '1 hari kerja')),
            !empty($body['butuh_desain']) ? 1 : 0,
            json_encode($body['opsi_ukuran'] ?? ['Standar']),
            json_encode($body['opsi_bahan'] ?? ['Standar']),
            json_encode($body['opsi_finishing'] ?? ['Tanpa Finishing']),
            trim((string) ($body['gambar_url'] ?? '/src/assets/images/product_document_printing_1795478651322.jpg')),
            !empty($body['aktif']) ? 1 : 0,
            $productId,
        ]);
        jsonResponse(['message' => 'Produk berhasil diperbarui.']);
    }

    if ($method === 'DELETE' && $productId > 0) {
        requireStaff($pdo, ['admin']);
        $stmt = $pdo->prepare('UPDATE produk_jasa SET aktif = 0 WHERE id = ?');
        $stmt->execute([$productId]);
        jsonResponse(['message' => 'Produk dinonaktifkan dari katalog publik.']);
    }
}

// ORDERS ROUTES
if (($segments[0] ?? '') === 'orders') {
    // Public order lookup (requires BOTH kode_pesanan & normalized no_whatsapp)
    if (($segments[1] ?? '') === 'track' && $method === 'POST') {
        $body = getJsonBody();
        $kode = strtoupper(trim((string) ($body['kode_pesanan'] ?? '')));
        $wa = normalizeWhatsApp((string) ($body['no_whatsapp'] ?? ''));

        if ($kode === '' || !isValidWhatsApp($wa)) {
            jsonError('Masukkan kode pesanan dan nomor WhatsApp yang valid.', 400);
        }

        $stmt = $pdo->prepare('
            SELECT p.*, pl.nama AS pelanggan_nama, pl.no_whatsapp AS pelanggan_whatsapp
            FROM pesanan p
            INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
            WHERE UPPER(p.kode_pesanan) = ? AND pl.no_whatsapp = ?
            LIMIT 1
        ');
        $stmt->execute([$kode, $wa]);
        $row = $stmt->fetch();

        if (!$row) {
            jsonError('Pesanan tidak ditemukan. Pastikan kode pesanan dan nomor WhatsApp sesuai.', 404);
        }

        jsonResponse(['order' => hydrateOrder($pdo, $row)]);
    }

    // Public create order (no login required)
    if ($method === 'POST' && count($segments) === 1) {
        $data = $_POST ?: getJsonBody();

        $nama = trim((string) ($data['nama_pelanggan'] ?? ''));
        $wa = normalizeWhatsApp((string) ($data['no_whatsapp'] ?? ''));
        $produkId = (int) ($data['produk_id'] ?? 0);
        $jumlah = (int) ($data['jumlah'] ?? 0);
        $ukuran = trim((string) ($data['ukuran'] ?? 'Standar'));
        $bahan = trim((string) ($data['bahan'] ?? 'Standar'));
        $jenisCetakan = trim((string) ($data['jenis_cetakan'] ?? 'Full Color'));
        $finishing = trim((string) ($data['finishing'] ?? 'Tanpa Finishing'));
        $catatan = trim((string) ($data['catatan'] ?? ''));

        if (mb_strlen($nama) < 2) {
            jsonError('Nama pelanggan minimal 2 karakter.', 400);
        }
        if (!isValidWhatsApp($wa)) {
            jsonError('Nomor WhatsApp tidak valid. Gunakan format 08xx atau 628xx.', 400);
        }
        if ($produkId <= 0 || $jumlah <= 0 || $jumlah > 100000) {
            jsonError('Pilih produk yang valid dan isi jumlah pesanan minimal 1.', 400);
        }

        $stmtProd = $pdo->prepare('SELECT * FROM produk_jasa WHERE id = ? AND aktif = 1 LIMIT 1');
        $stmtProd->execute([$produkId]);
        $produk = $stmtProd->fetch();
        if (!$produk) {
            jsonError('Produk atau jasa tidak tersedia.', 404);
        }

        $hargaSatuan = (int) $produk['harga_dasar'];
        $totalHarga = $hargaSatuan * $jumlah;

        $pdo->beginTransaction();
        try {
            // Upsert pelanggan by no_whatsapp
            $stmtCust = $pdo->prepare('SELECT id FROM pelanggan WHERE no_whatsapp = ? LIMIT 1');
            $stmtCust->execute([$wa]);
            $existingCust = $stmtCust->fetch();

            if ($existingCust) {
                $pelangganId = (int) $existingCust['id'];
                $stmtUpdCust = $pdo->prepare('UPDATE pelanggan SET nama = ? WHERE id = ?');
                $stmtUpdCust->execute([$nama, $pelangganId]);
            } else {
                $stmtInsCust = $pdo->prepare('INSERT INTO pelanggan (nama, no_whatsapp) VALUES (?, ?)');
                $stmtInsCust->execute([$nama, $wa]);
                $pelangganId = (int) $pdo->lastInsertId();
            }

            $kode = 'KCP-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(2)));

            $stmtOrder = $pdo->prepare('
                INSERT INTO pesanan
                (kode_pesanan, pelanggan_id, produk_id, nama_produk_snapshot, satuan_snapshot, jumlah, ukuran, bahan, jenis_cetakan, finishing, catatan, harga_satuan, total_harga, status_pesanan, status_pembayaran)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, "Baru", "Belum Lunas")
            ');
            $stmtOrder->execute([
                $kode,
                $pelangganId,
                $produkId,
                $produk['nama'],
                $produk['satuan'],
                $jumlah,
                $ukuran,
                $bahan,
                $jenisCetakan,
                $finishing,
                $catatan,
                $hargaSatuan,
                $totalHarga,
            ]);
            $orderId = (int) $pdo->lastInsertId();

            // Create initial production row
            $stmtProdRow = $pdo->prepare('INSERT INTO produksi (pesanan_id, status_produksi, catatan_produksi) VALUES (?, "Antrian", "Pesanan baru masuk ke antrian produksi.")');
            $stmtProdRow->execute([$orderId]);

            // Handle optional uploaded design file
            if (!empty($_FILES['desain']) && ($_FILES['desain']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
                $saved = saveSecureUpload($_FILES['desain'], ALLOWED_DESIGN_MIME, 'dsn');
                $stmtDesign = $pdo->prepare('
                    INSERT INTO desain (pesanan_id, nama_file_asli, stored_filename, mime_type, ukuran_bytes, catatan_desain)
                    VALUES (?, ?, ?, ?, ?, ?)
                ');
                $stmtDesign->execute([
                    $orderId,
                    $saved['original_name'],
                    $saved['stored_filename'],
                    $saved['mime_type'],
                    $saved['size_bytes'],
                    $catatan !== '' ? mb_substr($catatan, 0, 240) : null,
                ]);
            }

            $pdo->commit();

            $stmtFetch = $pdo->prepare('
                SELECT p.*, pl.nama AS pelanggan_nama, pl.no_whatsapp AS pelanggan_whatsapp
                FROM pesanan p
                INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
                WHERE p.id = ? LIMIT 1
            ');
            $stmtFetch->execute([$orderId]);
            $created = $stmtFetch->fetch();

            jsonResponse(['order' => hydrateOrder($pdo, $created)], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            jsonError('Gagal menyimpan pesanan ke database.', 500);
        }
    }

    // Staff list orders
    if ($method === 'GET' && count($segments) === 1) {
        requireStaff($pdo, ['admin', 'kasir', 'produksi']);
        $status = trim((string) ($_GET['status'] ?? ''));
        $q = trim((string) ($_GET['q'] ?? ''));

        $sql = '
            SELECT p.*, pl.nama AS pelanggan_nama, pl.no_whatsapp AS pelanggan_whatsapp
            FROM pesanan p
            INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
            WHERE 1=1
        ';
        $params = [];

        if ($status !== '' && $status !== 'Semua') {
            $sql .= ' AND p.status_pesanan = ?';
            $params[] = $status;
        }
        if ($q !== '') {
            $sql .= ' AND (p.kode_pesanan LIKE ? OR pl.nama LIKE ? OR pl.no_whatsapp LIKE ? OR p.nama_produk_snapshot LIKE ?)';
            $like = '%' . $q . '%';
            array_push($params, $like, $like, $like, $like);
        }
        $sql .= ' ORDER BY p.created_at DESC, p.id DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $orders = array_map(static fn (array $r): array => hydrateOrder($pdo, $r), $stmt->fetchAll());
        jsonResponse(['orders' => $orders]);
    }

    // Staff update order status
    if ($method === 'PATCH' && isset($segments[1]) && ($segments[2] ?? '') === 'status') {
        requireStaff($pdo, ['admin', 'kasir']);
        $orderId = (int) $segments[1];
        $body = getJsonBody();
        $newStatus = (string) ($body['status_pesanan'] ?? '');
        $valid = ['Baru', 'Diproses', 'Selesai', 'Dibatalkan'];
        if (!in_array($newStatus, $valid, true)) {
            jsonError('Status pesanan tidak valid.', 400);
        }
        $stmt = $pdo->prepare('UPDATE pesanan SET status_pesanan = ? WHERE id = ?');
        $stmt->execute([$newStatus, $orderId]);
        jsonResponse(['message' => 'Status pesanan berhasil diperbarui.']);
    }
}

// PAYMENTS ROUTES
if (($segments[0] ?? '') === 'payments') {
    // Public upload payment proof (verified against kode_pesanan + no_whatsapp)
    if (($segments[1] ?? '') === 'proof' && $method === 'POST') {
        $kode = strtoupper(trim((string) ($_POST['kode_pesanan'] ?? '')));
        $wa = normalizeWhatsApp((string) ($_POST['no_whatsapp'] ?? ''));
        $metode = trim((string) ($_POST['metode'] ?? 'Transfer Bank'));
        $jenis = trim((string) ($_POST['jenis_pembayaran'] ?? 'Pelunasan'));
        $jumlah = (int) ($_POST['jumlah'] ?? 0);
        $pengirim = trim((string) ($_POST['nama_pengirim'] ?? ''));

        if ($kode === '' || !isValidWhatsApp($wa) || $jumlah <= 0) {
            jsonError('Kode pesanan, nomor WhatsApp, dan nominal pembayaran wajib valid.', 400);
        }
        if (!in_array($metode, ['Transfer Bank', 'QRIS', 'Tunai di Toko'], true)) {
            jsonError('Metode pembayaran tidak valid.', 400);
        }
        if (!in_array($jenis, ['DP', 'Pelunasan'], true)) {
            jsonError('Jenis pembayaran tidak valid.', 400);
        }

        $stmt = $pdo->prepare('
            SELECT p.id FROM pesanan p
            INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
            WHERE UPPER(p.kode_pesanan) = ? AND pl.no_whatsapp = ?
            LIMIT 1
        ');
        $stmt->execute([$kode, $wa]);
        $order = $stmt->fetch();
        if (!$order) {
            jsonError('Pesanan tidak ditemukan atau nomor WhatsApp tidak cocok.', 404);
        }

        $storedProof = null;
        $proofMime = null;
        if (!empty($_FILES['bukti']) && ($_FILES['bukti']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $saved = saveSecureUpload($_FILES['bukti'], ALLOWED_PROOF_MIME, 'pay');
            $storedProof = $saved['stored_filename'];
            $proofMime = $saved['mime_type'];
        } elseif ($metode !== 'Tunai di Toko') {
            jsonError('Unggah foto/PDF bukti transfer atau QRIS terlebih dahulu.', 400);
        }

        $stmtIns = $pdo->prepare('
            INSERT INTO pembayaran (pesanan_id, metode, jenis_pembayaran, jumlah, nama_pengirim, stored_bukti_filename, bukti_mime_type, status_verifikasi)
            VALUES (?, ?, ?, ?, ?, ?, ?, "Menunggu")
        ');
        $stmtIns->execute([
            (int) $order['id'],
            $metode,
            $jenis,
            $jumlah,
            $pengirim !== '' ? $pengirim : null,
            $storedProof,
            $proofMime,
        ]);

        jsonResponse(['message' => 'Bukti pembayaran berhasil dikirim dan menunggu verifikasi kasir/admin.'], 201);
    }

    // Staff record in-store payment
    if (($segments[1] ?? '') === 'record' && $method === 'POST') {
        $staff = requireStaff($pdo, ['admin', 'kasir']);
        $body = getJsonBody();
        $orderId = (int) ($body['pesanan_id'] ?? 0);
        $metode = (string) ($body['metode'] ?? 'Tunai di Toko');
        $jenis = (string) ($body['jenis_pembayaran'] ?? 'Pelunasan');
        $jumlah = (int) ($body['jumlah'] ?? 0);
        $catatan = trim((string) ($body['catatan_verifikasi'] ?? 'Pembayaran diterima langsung di toko.'));

        if ($orderId <= 0 || $jumlah <= 0) {
            jsonError('Pesanan dan nominal pembayaran harus valid.', 400);
        }

        $stmtIns = $pdo->prepare('
            INSERT INTO pembayaran (pesanan_id, metode, jenis_pembayaran, jumlah, nama_pengirim, status_verifikasi, catatan_verifikasi, verified_by, verified_at)
            VALUES (?, ?, ?, ?, "Pembayaran Langsung", "Terverifikasi", ?, ?, NOW())
        ');
        $stmtIns->execute([$orderId, $metode, $jenis, $jumlah, $catatan, $staff['id']]);
        $statusPembayaran = recalculateOrderPaymentStatus($pdo, $orderId);
        jsonResponse(['status_pembayaran' => $statusPembayaran, 'message' => 'Pembayaran tercatat & terverifikasi.'], 201);
    }

    // Staff verify payment proof
    if (isset($segments[1]) && ($segments[2] ?? '') === 'verify' && $method === 'PATCH') {
        $staff = requireStaff($pdo, ['admin', 'kasir']);
        $paymentId = (int) $segments[1];
        $body = getJsonBody();
        $statusVerif = (string) ($body['status_verifikasi'] ?? '');
        $catatan = trim((string) ($body['catatan_verifikasi'] ?? ''));

        if (!in_array($statusVerif, ['Terverifikasi', 'Ditolak'], true)) {
            jsonError('Status verifikasi harus Terverifikasi atau Ditolak.', 400);
        }

        $stmtFind = $pdo->prepare('SELECT pesanan_id FROM pembayaran WHERE id = ? LIMIT 1');
        $stmtFind->execute([$paymentId]);
        $pay = $stmtFind->fetch();
        if (!$pay) {
            jsonError('Data pembayaran tidak ditemukan.', 404);
        }

        $stmtUpd = $pdo->prepare('
            UPDATE pembayaran
            SET status_verifikasi = ?, catatan_verifikasi = ?, verified_by = ?, verified_at = NOW()
            WHERE id = ?
        ');
        $stmtUpd->execute([$statusVerif, $catatan !== '' ? $catatan : null, $staff['id'], $paymentId]);

        $statusPembayaran = recalculateOrderPaymentStatus($pdo, (int) $pay['pesanan_id']);
        jsonResponse(['status_pembayaran' => $statusPembayaran, 'message' => 'Verifikasi pembayaran berhasil disimpan.']);
    }
}

// PRODUCTION ROUTES
if (($segments[0] ?? '') === 'production' && isset($segments[1]) && $method === 'PATCH') {
    $staff = requireStaff($pdo, ['admin', 'produksi']);
    $orderId = (int) $segments[1];
    $body = getJsonBody();
    $statusProd = (string) ($body['status_produksi'] ?? '');
    $catatan = trim((string) ($body['catatan_produksi'] ?? ''));

    $valid = ['Antrian', 'Sedang Dikerjakan', 'Finishing', 'Siap Diambil'];
    if (!in_array($statusProd, $valid, true)) {
        jsonError('Status produksi tidak valid.', 400);
    }

    $stmtUpd = $pdo->prepare('
        UPDATE produksi
        SET status_produksi = ?, operator_id = ?, catatan_produksi = ?
        WHERE pesanan_id = ?
    ');
    $stmtUpd->execute([$statusProd, $staff['id'], $catatan, $orderId]);

    // Sinkronkan status_pesanan tanpa mengubah status_pembayaran
    if ($statusProd === 'Sedang Dikerjakan' || $statusProd === 'Finishing') {
        $pdo->prepare('UPDATE pesanan SET status_pesanan = "Diproses" WHERE id = ? AND status_pesanan = "Baru"')->execute([$orderId]);
    } elseif ($statusProd === 'Siap Diambil') {
        $pdo->prepare('UPDATE pesanan SET status_pesanan = "Selesai" WHERE id = ? AND status_pesanan IN ("Baru", "Diproses")')->execute([$orderId]);
    }

    jsonResponse(['message' => 'Status produksi berhasil diperbarui.']);
}

// CUSTOMERS ROUTE
if (($segments[0] ?? '') === 'customers' && $method === 'GET') {
    requireStaff($pdo, ['admin', 'kasir']);
    $stmt = $pdo->query('
        SELECT pl.id, pl.nama, pl.no_whatsapp, pl.alamat, pl.created_at,
               COUNT(p.id) AS total_pesanan,
               COALESCE(SUM(CASE WHEN p.status_pesanan <> "Dibatalkan" THEN p.total_harga ELSE 0 END), 0) AS total_belanja
        FROM pelanggan pl
        LEFT JOIN pesanan p ON p.pelanggan_id = pl.id
        GROUP BY pl.id
        ORDER BY pl.created_at DESC
    ');
    $customers = array_map(static function (array $c): array {
        $c['id'] = (int) $c['id'];
        $c['total_pesanan'] = (int) $c['total_pesanan'];
        $c['total_belanja'] = (int) $c['total_belanja'];
        return $c;
    }, $stmt->fetchAll());
    jsonResponse(['customers' => $customers]);
}

// USERS MANAGEMENT ROUTES (Admin Only)
if (($segments[0] ?? '') === 'users') {
    $admin = requireStaff($pdo, ['admin']);
    $targetId = isset($segments[1]) ? (int) $segments[1] : 0;

    if ($method === 'GET' && $targetId === 0) {
        $stmt = $pdo->query('SELECT id, nama, email, role, aktif, created_at FROM users ORDER BY id ASC');
        $users = array_map(static function (array $u): array {
            $u['id'] = (int) $u['id'];
            $u['aktif'] = (bool) $u['aktif'];
            return $u;
        }, $stmt->fetchAll());
        jsonResponse(['users' => $users]);
    }

    if ($method === 'POST' && $targetId === 0) {
        $body = getJsonBody();
        $nama = trim((string) ($body['nama'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $role = (string) ($body['role'] ?? 'kasir');

        if (mb_strlen($nama) < 2 || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($password) < 6) {
            jsonError('Nama, email valid, dan password minimal 6 karakter wajib diisi.', 400);
        }
        if (!in_array($role, ['admin', 'kasir', 'produksi'], true)) {
            jsonError('Peran pegawai tidak valid.', 400);
        }

        $check = $pdo->prepare('SELECT id FROM users WHERE email = ? LIMIT 1');
        $check->execute([$email]);
        if ($check->fetch()) {
            jsonError('Email tersebut sudah terdaftar.', 409);
        }

        $stmt = $pdo->prepare('INSERT INTO users (nama, email, password_hash, role, aktif) VALUES (?, ?, ?, ?, 1)');
        $stmt->execute([$nama, $email, password_hash($password, PASSWORD_DEFAULT), $role]);
        jsonResponse(['id' => (int) $pdo->lastInsertId(), 'message' => 'Akun pegawai berhasil dibuat.'], 201);
    }

    if ($method === 'PATCH' && $targetId > 0) {
        $body = getJsonBody();
        $role = (string) ($body['role'] ?? '');
        $aktif = isset($body['aktif']) ? (bool) $body['aktif'] : null;

        if ($targetId === (int) $admin['id'] && $aktif === false) {
            jsonError('Anda tidak dapat menonaktifkan akun Anda sendiri.', 400);
        }

        $fields = [];
        $params = [];
        if ($role !== '' && in_array($role, ['admin', 'kasir', 'produksi'], true)) {
            $fields[] = 'role = ?';
            $params[] = $role;
        }
        if ($aktif !== null) {
            $fields[] = 'aktif = ?';
            $params[] = $aktif ? 1 : 0;
        }
        if (!empty($body['password']) && strlen((string) $body['password']) >= 6) {
            $fields[] = 'password_hash = ?';
            $params[] = password_hash((string) $body['password'], PASSWORD_DEFAULT);
        }

        if (empty($fields)) {
            jsonError('Tidak ada perubahan yang dikirim.', 400);
        }

        $params[] = $targetId;
        $stmt = $pdo->prepare('UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = ?');
        $stmt->execute($params);
        jsonResponse(['message' => 'Akun pegawai diperbarui.']);
    }
}

// REPORTS ROUTE
if (($segments[0] ?? '') === 'reports' && ($segments[1] ?? '') === 'summary' && $method === 'GET') {
    requireStaff($pdo, ['admin', 'kasir', 'produksi']);

    $orders = $pdo->query('SELECT id, total_harga, status_pesanan, status_pembayaran FROM pesanan')->fetchAll();
    $verifiedSum = (int) $pdo->query('SELECT COALESCE(SUM(jumlah), 0) FROM pembayaran WHERE status_verifikasi = "Terverifikasi"')->fetchColumn();
    $pendingPayments = (int) $pdo->query('SELECT COUNT(*) FROM pembayaran WHERE status_verifikasi = "Menunggu"')->fetchColumn();
    $prodCounts = $pdo->query('SELECT status_produksi, COUNT(*) AS cnt FROM produksi GROUP BY status_produksi')->fetchAll();

    $prodMap = [];
    foreach ($prodCounts as $pc) {
        $prodMap[$pc['status_produksi']] = (int) $pc['cnt'];
    }

    $catRows = $pdo->query('
        SELECT pj.kategori, COUNT(p.id) AS jumlah_pesanan, COALESCE(SUM(p.total_harga), 0) AS total_nilai
        FROM pesanan p
        INNER JOIN produk_jasa pj ON pj.id = p.produk_id
        WHERE p.status_pesanan <> "Dibatalkan"
        GROUP BY pj.kategori
    ')->fetchAll();

    $baru = 0; $diproses = 0; $selesai = 0; $batal = 0; $belumLunasTotal = 0;
    foreach ($orders as $o) {
        match ($o['status_pesanan']) {
            'Baru' => $baru++,
            'Diproses' => $diproses++,
            'Selesai' => $selesai++,
            'Dibatalkan' => $batal++,
            default => null,
        };
        if ($o['status_pesanan'] !== 'Dibatalkan' && $o['status_pembayaran'] !== 'Lunas') {
            $belumLunasTotal += (int) $o['total_harga'];
        }
    }

    jsonResponse([
        'total_pesanan' => count($orders),
        'pesanan_baru' => $baru,
        'pesanan_diproses' => $diproses,
        'pesanan_selesai' => $selesai,
        'pesanan_dibatalkan' => $batal,
        'total_omzet_terverifikasi' => $verifiedSum,
        'total_tagihan_belum_lunas' => $belumLunasTotal,
        'pembayaran_menunggu_verifikasi' => $pendingPayments,
        'produksi_antrian' => $prodMap['Antrian'] ?? 0,
        'produksi_dikerjakan' => ($prodMap['Sedang Dikerjakan'] ?? 0) + ($prodMap['Finishing'] ?? 0),
        'produksi_siap_diambil' => $prodMap['Siap Diambil'] ?? 0,
        'ringkasan_kategori' => array_map(static fn (array $r): array => [
            'kategori' => $r['kategori'],
            'jumlah_pesanan' => (int) $r['jumlah_pesanan'],
            'total_nilai' => (int) $r['total_nilai'],
        ], $catRows),
    ]);
}

// PROTECTED FILE DOWNLOAD ROUTE
if (($segments[0] ?? '') === 'files' && isset($segments[1], $segments[2]) && $method === 'GET') {
    $type = $segments[1]; // 'design' | 'payment'
    $fileId = (int) $segments[2];

    $claims = verifyToken(getBearerToken());
    $isStaff = $claims !== null;

    if ($type === 'design') {
        $stmt = $pdo->prepare('
            SELECT d.*, p.kode_pesanan, pl.no_whatsapp
            FROM desain d
            INNER JOIN pesanan p ON p.id = d.pesanan_id
            INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
            WHERE d.id = ? LIMIT 1
        ');
        $stmt->execute([$fileId]);
        $row = $stmt->fetch();
        if (!$row) {
            jsonError('File desain tidak ditemukan.', 404);
        }
        if (!$isStaff) {
            $kode = strtoupper(trim((string) ($_GET['kode'] ?? '')));
            $wa = normalizeWhatsApp((string) ($_GET['wa'] ?? ''));
            if ($kode !== strtoupper($row['kode_pesanan']) || $wa !== $row['no_whatsapp']) {
                jsonError('Akses berkas ditolak.', 403);
            }
        }
        streamProtectedFile($row['stored_filename'], $row['mime_type'], $row['nama_file_asli']);
    }

    if ($type === 'payment') {
        $stmt = $pdo->prepare('
            SELECT pay.*, p.kode_pesanan, pl.no_whatsapp
            FROM pembayaran pay
            INNER JOIN pesanan p ON p.id = pay.pesanan_id
            INNER JOIN pelanggan pl ON pl.id = p.pelanggan_id
            WHERE pay.id = ? LIMIT 1
        ');
        $stmt->execute([$fileId]);
        $row = $stmt->fetch();
        if (!$row || empty($row['stored_bukti_filename'])) {
            jsonError('Bukti pembayaran tidak ditemukan.', 404);
        }
        if (!$isStaff) {
            $kode = strtoupper(trim((string) ($_GET['kode'] ?? '')));
            $wa = normalizeWhatsApp((string) ($_GET['wa'] ?? ''));
            if ($kode !== strtoupper($row['kode_pesanan']) || $wa !== $row['no_whatsapp']) {
                jsonError('Akses berkas ditolak.', 403);
            }
        }
        streamProtectedFile($row['stored_bukti_filename'], $row['bukti_mime_type'] ?: 'application/octet-stream', 'bukti_' . $row['kode_pesanan']);
    }
}

jsonError('Endpoint API tidak ditemukan.', 404);
