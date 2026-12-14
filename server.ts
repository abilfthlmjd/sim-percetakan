import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  addAdminUser,
  confirmPesananInDb,
  createAdminOrder,
  createCustomerOnlineOrder,
  createPelanggan,
  createProduk,
  createStokInDb,
  deleteAdminUser,
  getAdminBootstrapData,
  getDesignFileRecord,
  getPublicCatalog,
  lookupCustomerOrders,
  markPesananDiambilInDb,
  removePelanggan,
  removePesananInDb,
  removeProduk,
  removeStokInDb,
  resetDemoDataInDb,
  saveDesignFileRecord,
  updateAdminProfile,
  updatePelanggan,
  updatePembayaranInDb,
  updatePesananInDb,
  updateProduk,
  updateProduksiStatusInDb,
  updateStokInDb,
} from './src/db/repository.ts';
import {
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from './src/middleware/auth.ts';
import { initDatabase } from './src/db/index.ts';
import type { StatusDesain, StatusProduksi } from './src/types/index.ts';

const ALLOWED_EXTENSIONS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'ai', 'psd', 'cdr']);
const MAX_FILE_BYTES = 20 * 1024 * 1024;

function getSafeExtension(fileName: string): string {
  const parts = fileName.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase().replace(/[^a-z0-9]/g, '');
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || 'desain').replace(/[\r\n\0"/\\]/g, '_').trim();
  return base || 'desain';
}

function getSafeContentType(ext: string): string {
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    default:
      return 'application/octet-stream';
  }
}

async function startServer() {
  // Siapkan database MySQL (XAMPP/phpMyAdmin): buat database & tabel jika belum ada.
  await initDatabase();

  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // --- Health ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // --- Public Customer Routes ---
  app.get('/api/public/produk', async (_req: Request, res: Response) => {
    try {
      const items = await getPublicCatalog();
      res.json({ produk: items });
    } catch (err) {
      console.error('Error GET /api/public/produk:', err);
      res.status(500).json({ error: 'Gagal memuat daftar layanan percetakan.' });
    }
  });

  app.post(
    '/api/public/design-files',
    express.raw({ type: '*/*', limit: '21mb' }),
    async (req: Request, res: Response) => {
      try {
        if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
          res.status(400).json({ error: 'File desain kosong atau tidak valid.' });
          return;
        }
        if (req.body.length > MAX_FILE_BYTES) {
          res.status(413).json({ error: 'Ukuran file melebihi batas maksimal 20 MB.' });
          return;
        }

        const encodedName = String(req.headers['x-file-name'] || 'desain');
        let decodedName = encodedName;
        try {
          decodedName = decodeURIComponent(encodedName);
        } catch {
          decodedName = encodedName;
        }

        const fileName = sanitizeFileName(decodedName);
        const extension = getSafeExtension(fileName);
        if (!ALLOWED_EXTENSIONS.has(extension)) {
          res.status(400).json({
            error:
              'Format file tidak didukung. Gunakan PDF, JPG, JPEG, PNG, AI, PSD, atau CDR.',
          });
          return;
        }

        const rawType = String(req.headers['x-file-type'] || '').slice(0, 120);
        const fileType = rawType || getSafeContentType(extension);
        const fileId = `DSN-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

        const meta = await saveDesignFileRecord({
          fileId,
          fileName,
          fileSize: req.body.length,
          fileType,
          extension,
          uploadedAt: new Date().toISOString(),
          data: req.body,
        });

        res.status(201).json(meta);
      } catch (err) {
        console.error('Error POST /api/public/design-files:', err);
        res.status(500).json({ error: 'Gagal mengunggah file desain ke server.' });
      }
    }
  );

  app.post('/api/public/orders', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      const namaPelanggan = String(body.namaPelanggan || '').trim();
      const noHp = String(body.noHp || '').trim();
      const cleanPhone = noHp.replace(/\D/g, '');
      const produkId = String(body.produkId || '').trim();
      const isCustomProduk = Boolean(body.isCustomProduk);
      const customProdukNama = body.customProdukNama ? String(body.customProdukNama).trim() : undefined;
      const customProdukDeskripsi = body.customProdukDeskripsi
        ? String(body.customProdukDeskripsi).trim()
        : undefined;
      const ukuran = String(body.ukuran || 'Standar').trim();
      const jumlah = Number(body.jumlah);
      const spesifikasi = String(body.spesifikasi || '').trim();
      const catatan = String(body.catatan || '').trim();
      const deadline = String(body.deadline || '').trim();
      const alamat = body.alamat ? String(body.alamat).trim() : undefined;
      const statusDesain: StatusDesain =
        body.statusDesain === 'Butuh Bantuan Desain'
          ? 'Butuh Bantuan Desain'
          : 'Sudah Memiliki Desain';

      if (!namaPelanggan) {
        res.status(400).json({ error: 'Nama pelanggan wajib diisi.' });
        return;
      }
      if (cleanPhone.length < 9) {
        res.status(400).json({ error: 'Nomor WhatsApp minimal 9 digit.' });
        return;
      }
      if (!produkId) {
        res.status(400).json({ error: 'Jenis produk atau layanan wajib dipilih.' });
        return;
      }
      if (isCustomProduk && (!customProdukNama || !customProdukDeskripsi || !ukuran)) {
        res.status(400).json({
          error: 'Nama produk, deskripsi, dan spesifikasi wajib diisi untuk produk Lain-lain.',
        });
        return;
      }
      if (!Number.isFinite(jumlah) || jumlah < 1) {
        res.status(400).json({ error: 'Jumlah pesanan minimal 1.' });
        return;
      }
      if (!deadline) {
        res.status(400).json({ error: 'Tanggal dibutuhkan wajib diisi.' });
        return;
      }

      const result = await createCustomerOnlineOrder({
        namaPelanggan,
        noHp,
        alamat,
        produkId,
        isCustomProduk,
        customProdukNama,
        customProdukDeskripsi,
        ukuran,
        jumlah: Math.floor(jumlah),
        spesifikasi,
        catatan,
        deadline,
        statusDesain,
        designFile: body.designFile,
      });

      res.status(201).json(result);
    } catch (err) {
      console.error('Error POST /api/public/orders:', err);
      const msg =
        err instanceof Error && err.message === 'Produk yang dipilih tidak ditemukan.'
          ? err.message
          : 'Gagal mengirim pesanan ke server.';
      res.status(400).json({ error: msg });
    }
  });

  app.post('/api/public/orders/lookup', async (req: Request, res: Response) => {
    try {
      const { noHp, orderIds } = req.body || {};
      const result = await lookupCustomerOrders({
        noHp: typeof noHp === 'string' ? noHp : '',
        orderIds: Array.isArray(orderIds) ? orderIds : [],
      });
      res.json(result);
    } catch (err) {
      console.error('Error POST /api/public/orders/lookup:', err);
      res.status(500).json({ error: 'Gagal memuat status pesanan pelanggan.' });
    }
  });

  // --- Admin Protected Routes ---
  app.use('/api/admin', requireAuth, requireAdmin);

  app.get('/api/admin/bootstrap', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const data = await getAdminBootstrapData();
      res.json({ currentUser: req.authUser, ...data });
    } catch (err) {
      console.error('Error GET /api/admin/bootstrap:', err);
      res.status(500).json({ error: 'Gagal memuat data operasional.' });
    }
  });

  app.post('/api/admin/reset-demo', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const data = await resetDemoDataInDb();
      res.json({ currentUser: req.authUser, ...data });
    } catch (err) {
      console.error('Error POST /api/admin/reset-demo:', err);
      res.status(500).json({ error: 'Gagal mereset data contoh.' });
    }
  });

  app.put('/api/admin/profile', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const name = String(req.body?.name || '').trim();
      if (!name) {
        res.status(400).json({ error: 'Nama lengkap tidak boleh kosong.' });
        return;
      }
      const updated = await updateAdminProfile(Number(req.authUser!.id), name);
      res.json({ user: updated });
    } catch (err) {
      console.error('Error PUT /api/admin/profile:', err);
      res.status(500).json({ error: 'Gagal memperbarui profil Admin.' });
    }
  });

  app.post('/api/admin/users', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const name = String(req.body?.name || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Masukkan alamat email Google yang valid.' });
        return;
      }
      if (!name) {
        res.status(400).json({ error: 'Nama Admin wajib diisi.' });
        return;
      }
      const created = await addAdminUser(email, name);
      res.status(201).json({ user: created });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menambahkan Admin baru.';
      res.status(400).json({ error: message });
    }
  });

  app.delete('/api/admin/users/:id', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isInteger(targetId)) {
        res.status(400).json({ error: 'ID akun Admin tidak valid.' });
        return;
      }
      await deleteAdminUser(targetId, Number(req.authUser!.id));
      res.json({ success: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal menghapus akun Admin.';
      res.status(400).json({ error: message });
    }
  });

  // --- Pelanggan ---
  app.post('/api/admin/pelanggan', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      if (!String(body.nama || '').trim() || !String(body.noHp || '').trim()) {
        res.status(400).json({ error: 'Nama dan nomor HP pelanggan wajib diisi.' });
        return;
      }
      const created = await createPelanggan(body);
      res.status(201).json({ pelanggan: created });
    } catch (err) {
      console.error('Error POST /api/admin/pelanggan:', err);
      res.status(500).json({ error: 'Gagal menambah pelanggan.' });
    }
  });

  app.put('/api/admin/pelanggan/:id', async (req: Request, res: Response) => {
    try {
      const updated = await updatePelanggan(String(req.params.id), req.body || {});
      res.json({ pelanggan: updated });
    } catch (err) {
      console.error('Error PUT /api/admin/pelanggan/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui data pelanggan.' });
    }
  });

  app.delete('/api/admin/pelanggan/:id', async (req: Request, res: Response) => {
    try {
      await removePelanggan(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      console.error('Error DELETE /api/admin/pelanggan/:id:', err);
      res.status(500).json({ error: 'Gagal menghapus pelanggan.' });
    }
  });

  // --- Produk ---
  app.post('/api/admin/produk', async (req: Request, res: Response) => {
    try {
      const body = req.body || {};
      if (!String(body.nama || '').trim()) {
        res.status(400).json({ error: 'Nama produk wajib diisi.' });
        return;
      }
      const created = await createProduk(body);
      res.status(201).json({ produk: created });
    } catch (err) {
      console.error('Error POST /api/admin/produk:', err);
      res.status(500).json({ error: 'Gagal menambah produk.' });
    }
  });

  app.put('/api/admin/produk/:id', async (req: Request, res: Response) => {
    try {
      const updated = await updateProduk(String(req.params.id), req.body || {});
      res.json({ produk: updated });
    } catch (err) {
      console.error('Error PUT /api/admin/produk/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui produk.' });
    }
  });

  app.delete('/api/admin/produk/:id', async (req: Request, res: Response) => {
    try {
      await removeProduk(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      console.error('Error DELETE /api/admin/produk/:id:', err);
      res.status(500).json({ error: 'Gagal menghapus produk.' });
    }
  });

  // --- Pesanan ---
  app.post('/api/admin/pesanan', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { order, dpAmount, metodeBayar } = req.body || {};
      if (!order) {
        res.status(400).json({ error: 'Data pesanan tidak lengkap.' });
        return;
      }
      const result = await createAdminOrder({
        order,
        dpAmount: Number(dpAmount) || 0,
        metodeBayar: metodeBayar || 'Cash',
        adminName: req.authUser?.name || 'Admin',
      });
      res.status(201).json(result);
    } catch (err) {
      console.error('Error POST /api/admin/pesanan:', err);
      res.status(500).json({ error: 'Gagal menyimpan pesanan baru.' });
    }
  });

  app.put('/api/admin/pesanan/:id', async (req: Request, res: Response) => {
    try {
      const result = await updatePesananInDb({
        ...(req.body || {}),
        id: String(req.params.id),
      });
      res.json(result);
    } catch (err) {
      console.error('Error PUT /api/admin/pesanan/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui pesanan.' });
    }
  });

  app.post('/api/admin/pesanan/:id/confirm', async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { totalHarga, deadline, catatan } = req.body || {};
      const result = await confirmPesananInDb({
        orderId: String(req.params.id),
        confirmedTotal: Math.max(0, Number(totalHarga) || 0),
        confirmedDeadline: String(deadline || ''),
        confirmedNotes: String(catatan || ''),
        adminName: req.authUser?.name || 'Admin',
      });
      res.json(result);
    } catch (err) {
      console.error('Error POST /api/admin/pesanan/:id/confirm:', err);
      res.status(500).json({ error: 'Gagal mengonfirmasi pesanan.' });
    }
  });

  app.post('/api/admin/pesanan/:id/diambil', async (req: Request, res: Response) => {
    try {
      const order = await markPesananDiambilInDb(String(req.params.id));
      res.json({ order });
    } catch (err) {
      console.error('Error POST /api/admin/pesanan/:id/diambil:', err);
      res.status(500).json({ error: 'Gagal menandai pesanan diambil.' });
    }
  });

  app.delete('/api/admin/pesanan/:id', async (req: Request, res: Response) => {
    try {
      await removePesananInDb(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      console.error('Error DELETE /api/admin/pesanan/:id:', err);
      res.status(500).json({ error: 'Gagal menghapus pesanan.' });
    }
  });

  // --- Pembayaran ---
  app.put('/api/admin/pembayaran/:id', async (req: Request, res: Response) => {
    try {
      const updated = await updatePembayaranInDb(String(req.params.id), req.body || {});
      res.json({ pembayaran: updated });
    } catch (err) {
      console.error('Error PUT /api/admin/pembayaran/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui pembayaran.' });
    }
  });

  // --- Produksi ---
  app.put('/api/admin/produksi/:id', async (req: Request, res: Response) => {
    try {
      const { statusProduksi, petugas, catatan } = req.body || {};
      const result = await updateProduksiStatusInDb({
        id: String(req.params.id),
        newStatus: statusProduksi as StatusProduksi,
        petugasName: petugas,
        notes: catatan,
      });
      res.json(result);
    } catch (err) {
      console.error('Error PUT /api/admin/produksi/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui status produksi.' });
    }
  });

  // --- Stok Bahan ---
  app.post('/api/admin/stok', async (req: Request, res: Response) => {
    try {
      const created = await createStokInDb(req.body || {});
      res.status(201).json({ stok: created });
    } catch (err) {
      console.error('Error POST /api/admin/stok:', err);
      res.status(500).json({ error: 'Gagal menambah stok bahan.' });
    }
  });

  app.put('/api/admin/stok/:id', async (req: Request, res: Response) => {
    try {
      const updated = await updateStokInDb(String(req.params.id), req.body || {});
      res.json({ stok: updated });
    } catch (err) {
      console.error('Error PUT /api/admin/stok/:id:', err);
      res.status(500).json({ error: 'Gagal memperbarui stok bahan.' });
    }
  });

  app.delete('/api/admin/stok/:id', async (req: Request, res: Response) => {
    try {
      await removeStokInDb(String(req.params.id));
      res.json({ success: true });
    } catch (err) {
      console.error('Error DELETE /api/admin/stok/:id:', err);
      res.status(500).json({ error: 'Gagal menghapus stok bahan.' });
    }
  });

  // --- Design File Preview / Download (Admin Only) ---
  app.get('/api/admin/design-files/:fileId', async (req: Request, res: Response) => {
    try {
      const record = await getDesignFileRecord(String(req.params.fileId));
      if (!record) {
        res.status(404).json({ error: 'File desain tidak ditemukan di server.' });
        return;
      }

      const safeName = sanitizeFileName(record.fileName);
      const asciiName = safeName.replace(/[^\x20-\x7E]/g, '_');
      const contentType = getSafeContentType(record.extension);

      res.setHeader('Content-Type', contentType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`
      );
      res.send(record.data);
    } catch (err) {
      console.error('Error GET /api/admin/design-files/:fileId:', err);
      res.status(500).json({ error: 'Gagal mengunduh file desain.' });
    }
  });

  // JSON error handler for malformed payloads / oversized bodies
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type: string }).type === 'entity.too.large') {
      res.status(413).json({ error: 'Ukuran file atau data melebihi batas maksimal 20 MB.' });
      return;
    }
    next(err);
  });

  // --- Vite / Static Frontend Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server KANAN COPYING & PRINTING berjalan di http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server:', err);
  process.exit(1);
});
