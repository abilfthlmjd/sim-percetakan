import { asc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appMeta,
  designFiles,
  pelanggan,
  pembayaran,
  pesanan,
  produk,
  produksi,
  stokBahan,
  users,
} from './schema.ts';
import {
  OWNER_ADMIN_EMAIL,
  seedPelanggan,
  seedPembayaran,
  seedPesanan,
  seedProduk,
  seedProduksi,
  seedStokBahan,
} from './seedData.ts';
import type {
  AuthUser,
  DesignFileMeta,
  MetodePembayaran,
  Pelanggan,
  Pembayaran,
  Pesanan,
  Produk,
  ProduksiItem,
  StatusDesain,
  StatusPembayaran,
  StatusPesanan,
  StatusProduksi,
  StokBahan,
  UserAccount,
} from '../types/index.ts';

const normalizePhone = (phone: string) => phone.replace(/\D/g, '');

const getNextSequentialId = (ids: string[], prefix: string) => {
  const nums = ids
    .map((id) => {
      const match = id.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n));
  const maxNum = nums.length > 0 ? Math.max(...nums) : 0;
  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
};

const toUserAccount = (row: typeof users.$inferSelect): UserAccount => ({
  id: String(row.id),
  uid: row.uid ?? null,
  email: row.email,
  name: row.name,
  role: row.role || 'Admin',
  badge: 'Admin',
  createdAt: row.createdAt ? row.createdAt.toISOString() : undefined,
});

const toPelanggan = (row: typeof pelanggan.$inferSelect): Pelanggan => ({
  id: row.id,
  nama: row.nama,
  noHp: row.noHp,
  alamat: row.alamat ?? undefined,
});

const toProduk = (row: typeof produk.$inferSelect): Produk => ({
  id: row.id,
  nama: row.nama,
  kategori: row.kategori,
  satuan: row.satuan,
  harga: row.harga,
  deskripsi: row.deskripsi ?? undefined,
});

const toPesanan = (row: typeof pesanan.$inferSelect): Pesanan => ({
  id: row.id,
  pelangganId: row.pelangganId,
  namaPelanggan: row.namaPelanggan,
  noHpPelanggan: row.noHpPelanggan ?? undefined,
  alamatPelanggan: row.alamatPelanggan ?? undefined,
  produkId: row.produkId,
  namaProduk: row.namaProduk,
  isCustomProduk: row.isCustomProduk,
  customProdukNama: row.customProdukNama ?? undefined,
  customProdukDeskripsi: row.customProdukDeskripsi ?? undefined,
  ukuran: row.ukuran,
  jumlah: row.jumlah,
  hargaSatuan: row.hargaSatuan,
  totalHarga: row.totalHarga,
  tanggalPesanan: row.tanggalPesanan,
  deadline: row.deadline,
  spesifikasi: row.spesifikasi ?? undefined,
  catatan: row.catatan,
  status: row.status as StatusPesanan,
  sumberOrder: (row.sumberOrder as Pesanan['sumberOrder']) ?? undefined,
  statusDesain: (row.statusDesain as StatusDesain) ?? undefined,
  designFile: row.designFileMeta ?? undefined,
});

const toPembayaran = (row: typeof pembayaran.$inferSelect): Pembayaran => ({
  id: row.id,
  nomorPesanan: row.nomorPesanan,
  namaPelanggan: row.namaPelanggan,
  totalTagihan: row.totalTagihan,
  jumlahDibayar: row.jumlahDibayar,
  sisaPembayaran: row.sisaPembayaran,
  metodePembayaran: row.metodePembayaran as MetodePembayaran,
  statusPembayaran: row.statusPembayaran as StatusPembayaran,
  tanggalPembayaran: row.tanggalPembayaran,
  catatan: row.catatan ?? undefined,
});

const toProduksi = (row: typeof produksi.$inferSelect): ProduksiItem => ({
  id: row.id,
  nomorPesanan: row.nomorPesanan,
  namaPelanggan: row.namaPelanggan,
  produk: row.produk,
  jumlah: row.jumlah,
  ukuran: row.ukuran,
  deadline: row.deadline,
  statusProduksi: row.statusProduksi as StatusProduksi,
  petugas: row.petugas ?? undefined,
  catatan: row.catatan ?? undefined,
  updatedAt: row.updatedAt,
});

const toStokBahan = (row: typeof stokBahan.$inferSelect): StokBahan => ({
  id: row.id,
  namaBahan: row.namaBahan,
  kategori: row.kategori,
  jumlah: row.jumlah,
  satuan: row.satuan,
  statusStok: row.statusStok as StokBahan['statusStok'],
});

export function getInitialAdminEmails(): string[] {
  const envEmail = (process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase();
  const list = [OWNER_ADMIN_EMAIL.toLowerCase()];
  if (envEmail && !list.includes(envEmail)) {
    list.push(envEmail);
  }
  return list;
}

export async function ensureSeeded(): Promise<void> {
  try {
    const existingFlag = await db
      .select()
      .from(appMeta)
      .where(eq(appMeta.key, 'seeded_v1'))
      .limit(1);

    if (existingFlag.length > 0) return;

    await db.transaction(async (tx) => {
      const checkInTx = await tx
        .select()
        .from(appMeta)
        .where(eq(appMeta.key, 'seeded_v1'))
        .limit(1);
      if (checkInTx.length > 0) return;

      for (const email of getInitialAdminEmails()) {
        await tx
          .insert(users).ignore()
          .values({
            email,
            name: email === OWNER_ADMIN_EMAIL.toLowerCase() ? 'Admin Utama' : 'Admin Percetakan',
            role: 'Admin',
          });
      }

      if (seedPelanggan.length > 0) {
        await tx.insert(pelanggan).ignore().values(seedPelanggan);
      }
      if (seedProduk.length > 0) {
        await tx.insert(produk).ignore().values(seedProduk);
      }
      if (seedPesanan.length > 0) {
        await tx
          .insert(pesanan).ignore()
          .values(
            seedPesanan.map((o) => ({
              id: o.id,
              pelangganId: o.pelangganId,
              namaPelanggan: o.namaPelanggan,
              noHpPelanggan: o.noHpPelanggan ?? null,
              alamatPelanggan: o.alamatPelanggan ?? null,
              produkId: o.produkId,
              namaProduk: o.namaProduk,
              isCustomProduk: Boolean(o.isCustomProduk),
              customProdukNama: o.customProdukNama ?? null,
              customProdukDeskripsi: o.customProdukDeskripsi ?? null,
              ukuran: o.ukuran,
              jumlah: o.jumlah,
              hargaSatuan: o.hargaSatuan,
              totalHarga: o.totalHarga,
              tanggalPesanan: o.tanggalPesanan,
              deadline: o.deadline,
              spesifikasi: o.spesifikasi ?? null,
              catatan: o.catatan || '',
              status: o.status,
              sumberOrder: o.sumberOrder ?? null,
              statusDesain: o.statusDesain ?? null,
              designFileMeta: o.designFile ?? null,
            }))
          );
      }
      if (seedPembayaran.length > 0) {
        await tx.insert(pembayaran).ignore().values(seedPembayaran);
      }
      if (seedProduksi.length > 0) {
        await tx.insert(produksi).ignore().values(seedProduksi);
      }
      if (seedStokBahan.length > 0) {
        await tx.insert(stokBahan).ignore().values(seedStokBahan);
      }

      await tx
        .insert(appMeta).ignore()
        .values({ key: 'seeded_v1', value: new Date().toISOString() });
    });
  } catch (error) {
    throw new Error('Gagal menyiapkan data awal database', { cause: error });
  }
}

export async function authorizeAndUpsertAdmin(params: {
  uid: string;
  email: string;
  displayName?: string;
}): Promise<AuthUser | null> {
  try {
    await ensureSeeded();
    const normalizedEmail = params.email.trim().toLowerCase();
    const allowedDefaultEmails = getInitialAdminEmails();

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    const isAllowed = existing.length > 0 || allowedDefaultEmails.includes(normalizedEmail);
    if (!isAllowed) {
      return null;
    }

    const resolvedName =
      existing[0]?.name || params.displayName?.trim() || normalizedEmail.split('@')[0] || 'Admin';

    await db
      .insert(users)
      .values({
        uid: params.uid,
        email: normalizedEmail,
        name: resolvedName,
        role: 'Admin',
      })
      .onDuplicateKeyUpdate({
        set: {
          uid: params.uid,
        },
      });
    const [upserted] = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);

    return {
      id: String(upserted.id),
      uid: upserted.uid,
      email: upserted.email,
      name: upserted.name,
      role: 'Admin',
      badge: 'Admin',
    };
  } catch (error) {
    throw new Error('Gagal memverifikasi akses Admin di database', { cause: error });
  }
}

export async function getPublicCatalog(): Promise<Produk[]> {
  try {
    await ensureSeeded();
    const rows = await db.select().from(produk).orderBy(asc(produk.id));
    return rows.map(toProduk);
  } catch (error) {
    throw new Error('Gagal memuat katalog produk', { cause: error });
  }
}

export async function saveDesignFileRecord(record: {
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  extension: string;
  uploadedAt: string;
  data: Buffer;
}): Promise<DesignFileMeta> {
  try {
    await db.insert(designFiles).values({
      fileId: record.fileId,
      fileName: record.fileName,
      fileSize: record.fileSize,
      fileType: record.fileType,
      extension: record.extension,
      uploadedAt: record.uploadedAt,
      data: record.data,
    });

    return {
      fileId: record.fileId,
      fileName: record.fileName,
      fileSize: record.fileSize,
      fileType: record.fileType,
      extension: record.extension,
      uploadedAt: record.uploadedAt,
    };
  } catch (error) {
    throw new Error('Gagal menyimpan file desain ke database', { cause: error });
  }
}

export async function getDesignFileRecord(fileId: string) {
  try {
    const rows = await db
      .select()
      .from(designFiles)
      .where(eq(designFiles.fileId, fileId))
      .limit(1);
    return rows[0] || null;
  } catch (error) {
    throw new Error('Gagal mengambil file desain dari database', { cause: error });
  }
}

export async function createCustomerOnlineOrder(input: {
  namaPelanggan: string;
  noHp: string;
  alamat?: string;
  produkId: string;
  isCustomProduk?: boolean;
  customProdukNama?: string;
  customProdukDeskripsi?: string;
  ukuran: string;
  jumlah: number;
  spesifikasi: string;
  catatan: string;
  deadline: string;
  statusDesain: StatusDesain;
  designFile?: DesignFileMeta;
}): Promise<{ order: Pesanan; payment: Pembayaran }> {
  try {
    await ensureSeeded();

    return await db.transaction(async (tx) => {
      const cleanInputPhone = normalizePhone(input.noHp);
      const allCustomers = await tx.select().from(pelanggan);
      const existingCustomer = allCustomers.find(
        (c) => normalizePhone(c.noHp) === cleanInputPhone && cleanInputPhone.length >= 8
      );

      let customerId = existingCustomer?.id || '';
      if (existingCustomer) {
        if (input.alamat && !existingCustomer.alamat) {
          await tx
            .update(pelanggan)
            .set({ alamat: input.alamat })
            .where(eq(pelanggan.id, existingCustomer.id));
        }
      } else {
        customerId = getNextSequentialId(
          allCustomers.map((c) => c.id),
          'P'
        );
        await tx.insert(pelanggan).values({
          id: customerId,
          nama: input.namaPelanggan,
          noHp: input.noHp,
          alamat: input.alamat || null,
        });
      }

      let selectedProd: typeof produk.$inferSelect | undefined;
      if (!input.isCustomProduk) {
        const prodRows = await tx
          .select()
          .from(produk)
          .where(eq(produk.id, input.produkId))
          .limit(1);
        selectedProd = prodRows[0];
        if (!selectedProd) {
          throw new Error('Produk yang dipilih tidak ditemukan.');
        }
      }

      // Verify uploaded file exists in design_files if referenced
      let verifiedDesignMeta: DesignFileMeta | null = null;
      if (input.designFile?.fileId) {
        const fileRows = await tx
          .select({
            fileId: designFiles.fileId,
            fileName: designFiles.fileName,
            fileSize: designFiles.fileSize,
            fileType: designFiles.fileType,
            extension: designFiles.extension,
            uploadedAt: designFiles.uploadedAt,
          })
          .from(designFiles)
          .where(eq(designFiles.fileId, input.designFile.fileId))
          .limit(1);
        if (fileRows[0]) {
          verifiedDesignMeta = fileRows[0];
        }
      }

      const existingOrders = await tx.select({ id: pesanan.id }).from(pesanan);
      const orderId = getNextSequentialId(
        existingOrders.map((o) => o.id),
        'ORD'
      );

      const existingPayments = await tx.select({ id: pembayaran.id }).from(pembayaran);
      const payId = getNextSequentialId(
        existingPayments.map((p) => p.id),
        'PAY'
      );

      const today = new Date().toISOString().split('T')[0];
      const hargaSatuan = input.isCustomProduk ? 0 : selectedProd?.harga || 0;
      const totalHarga = input.isCustomProduk ? 0 : Math.max(0, input.jumlah * hargaSatuan);
      const resolvedProductName = input.isCustomProduk
        ? input.customProdukNama?.trim() || 'Produk Khusus (Lain-lain)'
        : selectedProd?.nama || 'Layanan Cetak';

      await tx.insert(pesanan).values({
          id: orderId,
          pelangganId: customerId,
          namaPelanggan: input.namaPelanggan,
          noHpPelanggan: input.noHp,
          alamatPelanggan: input.alamat || null,
          produkId: input.produkId,
          namaProduk: resolvedProductName,
          isCustomProduk: Boolean(input.isCustomProduk),
          customProdukNama: input.isCustomProduk ? input.customProdukNama?.trim() || null : null,
          customProdukDeskripsi: input.isCustomProduk
            ? input.customProdukDeskripsi?.trim() || null
            : null,
          ukuran: input.ukuran || 'Standar',
          jumlah: input.jumlah,
          hargaSatuan,
          totalHarga,
          tanggalPesanan: today,
          deadline: input.deadline,
          spesifikasi: input.spesifikasi || null,
          catatan: input.catatan || '',
          status: 'Menunggu Konfirmasi',
          sumberOrder: 'Customer Online',
          statusDesain: input.statusDesain,
          designFileMeta: verifiedDesignMeta,
        });
      const [insertedOrder] = await tx.select().from(pesanan).where(eq(pesanan.id, orderId)).limit(1);

      await tx.insert(pembayaran).values({
          id: payId,
          nomorPesanan: orderId,
          namaPelanggan: input.namaPelanggan,
          totalTagihan: totalHarga,
          jumlahDibayar: 0,
          sisaPembayaran: totalHarga,
          metodePembayaran: 'Transfer',
          statusPembayaran: 'Belum Lunas',
          tanggalPembayaran: today,
          catatan: input.isCustomProduk
            ? 'Pesanan khusus (Lain-lain) menunggu penetapan biaya oleh Admin'
            : 'Pesanan online menunggu konfirmasi Admin',
        });
      const [insertedPayment] = await tx.select().from(pembayaran).where(eq(pembayaran.id, payId)).limit(1);

      return {
        order: toPesanan(insertedOrder),
        payment: toPembayaran(insertedPayment),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Produk yang dipilih tidak ditemukan.') {
      throw error;
    }
    throw new Error('Gagal menyimpan pesanan online ke database', { cause: error });
  }
}

export async function lookupCustomerOrders(params: {
  noHp?: string;
  orderIds?: string[];
}): Promise<{ orders: Pesanan[]; payments: Pembayaran[] }> {
  try {
    await ensureSeeded();
    const cleanPhone = normalizePhone(params.noHp || '');
    const safeOrderIds = Array.isArray(params.orderIds)
      ? params.orderIds.filter((id) => typeof id === 'string' && id.trim().length > 0).slice(0, 50)
      : [];

    if (cleanPhone.length < 8 && safeOrderIds.length === 0) {
      return { orders: [], payments: [] };
    }

    let matchedOrders: (typeof pesanan.$inferSelect)[] = [];
    if (cleanPhone.length >= 8) {
      const allOrders = await db.select().from(pesanan).orderBy(asc(pesanan.id));
      matchedOrders = allOrders.filter(
        (o) => normalizePhone(o.noHpPelanggan || '') === cleanPhone
      );
    } else if (safeOrderIds.length > 0) {
      matchedOrders = await db
        .select()
        .from(pesanan)
        .where(inArray(pesanan.id, safeOrderIds))
        .orderBy(asc(pesanan.id));
    }

    if (matchedOrders.length === 0) {
      return { orders: [], payments: [] };
    }

    const matchedIds = matchedOrders.map((o) => o.id);
    const matchedPayments = await db
      .select()
      .from(pembayaran)
      .where(inArray(pembayaran.nomorPesanan, matchedIds));

    return {
      orders: matchedOrders.map(toPesanan),
      payments: matchedPayments.map(toPembayaran),
    };
  } catch (error) {
    throw new Error('Gagal mencari status pesanan pelanggan', { cause: error });
  }
}

export async function getAdminBootstrapData() {
  try {
    await ensureSeeded();
    const [
      userRows,
      pelangganRows,
      produkRows,
      pesananRows,
      pembayaranRows,
      produksiRows,
      stokRows,
    ] = await Promise.all([
      db.select().from(users).orderBy(asc(users.id)),
      db.select().from(pelanggan).orderBy(asc(pelanggan.id)),
      db.select().from(produk).orderBy(asc(produk.id)),
      db.select().from(pesanan).orderBy(asc(pesanan.id)),
      db.select().from(pembayaran).orderBy(asc(pembayaran.id)),
      db.select().from(produksi).orderBy(asc(produksi.id)),
      db.select().from(stokBahan).orderBy(asc(stokBahan.id)),
    ]);

    return {
      users: userRows.map(toUserAccount),
      pelanggan: pelangganRows.map(toPelanggan),
      produk: produkRows.map(toProduk),
      pesanan: pesananRows.map(toPesanan),
      pembayaran: pembayaranRows.map(toPembayaran),
      produksi: produksiRows.map(toProduksi),
      stokBahan: stokRows.map(toStokBahan),
    };
  } catch (error) {
    throw new Error('Gagal memuat data operasional Admin', { cause: error });
  }
}

export async function resetDemoDataInDb() {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(designFiles);
      await tx.delete(produksi);
      await tx.delete(pembayaran);
      await tx.delete(pesanan);
      await tx.delete(produk);
      await tx.delete(pelanggan);
      await tx.delete(stokBahan);

      await tx.insert(pelanggan).values(seedPelanggan);
      await tx.insert(produk).values(seedProduk);
      await tx.insert(pesanan).values(
        seedPesanan.map((o) => ({
          id: o.id,
          pelangganId: o.pelangganId,
          namaPelanggan: o.namaPelanggan,
          noHpPelanggan: o.noHpPelanggan ?? null,
          alamatPelanggan: o.alamatPelanggan ?? null,
          produkId: o.produkId,
          namaProduk: o.namaProduk,
          isCustomProduk: Boolean(o.isCustomProduk),
          customProdukNama: o.customProdukNama ?? null,
          customProdukDeskripsi: o.customProdukDeskripsi ?? null,
          ukuran: o.ukuran,
          jumlah: o.jumlah,
          hargaSatuan: o.hargaSatuan,
          totalHarga: o.totalHarga,
          tanggalPesanan: o.tanggalPesanan,
          deadline: o.deadline,
          spesifikasi: o.spesifikasi ?? null,
          catatan: o.catatan || '',
          status: o.status,
          sumberOrder: o.sumberOrder ?? null,
          statusDesain: o.statusDesain ?? null,
          designFileMeta: o.designFile ?? null,
        }))
      );
      await tx.insert(pembayaran).values(seedPembayaran);
      await tx.insert(produksi).values(seedProduksi);
      await tx.insert(stokBahan).values(seedStokBahan);
    });

    return await getAdminBootstrapData();
  } catch (error) {
    throw new Error('Gagal mereset data contoh database', { cause: error });
  }
}

// --- Users (Admin accounts) ---
export async function updateAdminProfile(userId: number, name: string): Promise<UserAccount> {
  try {
    await db
      .update(users)
      .set({ name: name.trim() })
      .where(eq(users.id, userId));
    const [updated] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
    if (!updated) throw new Error('Akun Admin tidak ditemukan');
    return toUserAccount(updated);
  } catch (error) {
    throw new Error('Gagal memperbarui profil Admin', { cause: error });
  }
}

export async function addAdminUser(email: string, name: string): Promise<UserAccount> {
  try {
    const normalizedEmail = email.trim().toLowerCase();
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, normalizedEmail))
      .limit(1);
    if (existing.length > 0) {
      throw new Error('Email Admin ini sudah terdaftar.');
    }

    const [insertResult] = await db.insert(users).values({
      email: normalizedEmail,
      name: name.trim(),
      role: 'Admin',
    });
    const [created] = await db
      .select()
      .from(users)
      .where(eq(users.id, Number(insertResult.insertId)))
      .limit(1);

    return toUserAccount(created);
  } catch (error) {
    if (error instanceof Error && error.message === 'Email Admin ini sudah terdaftar.') {
      throw error;
    }
    throw new Error('Gagal menambahkan akun Admin baru', { cause: error });
  }
}

export async function deleteAdminUser(targetId: number, currentUserId: number): Promise<void> {
  try {
    if (targetId === currentUserId) {
      throw new Error('Anda tidak dapat menghapus akun yang sedang aktif.');
    }
    const allAdmins = await db.select().from(users);
    if (allAdmins.length <= 1) {
      throw new Error('Sistem minimal harus memiliki satu akun Admin.');
    }
    const target = allAdmins.find((u) => u.id === targetId);
    if (!target) {
      throw new Error('Akun Admin tidak ditemukan.');
    }
    if (target.email.toLowerCase() === OWNER_ADMIN_EMAIL.toLowerCase()) {
      throw new Error('Akun Admin utama tidak dapat dihapus.');
    }

    await db.delete(users).where(eq(users.id, targetId));
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'Anda tidak dapat menghapus akun yang sedang aktif.',
        'Sistem minimal harus memiliki satu akun Admin.',
        'Akun Admin tidak ditemukan.',
        'Akun Admin utama tidak dapat dihapus.',
      ].includes(error.message)
    ) {
      throw error;
    }
    throw new Error('Gagal menghapus akun Admin', { cause: error });
  }
}

// --- Pelanggan CRUD ---
export async function createPelanggan(data: Pelanggan): Promise<Pelanggan> {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx.select({ id: pelanggan.id }).from(pelanggan);
      const id =
        data.id && !existing.some((c) => c.id === data.id)
          ? data.id
          : getNextSequentialId(
              existing.map((c) => c.id),
              'P'
            );
      await tx.insert(pelanggan).values({
          id,
          nama: data.nama.trim(),
          noHp: data.noHp.trim(),
          alamat: data.alamat?.trim() || null,
        });
      const [inserted] = await tx.select().from(pelanggan).where(eq(pelanggan.id, id)).limit(1);
      return toPelanggan(inserted);
    });
  } catch (error) {
    throw new Error('Gagal menambahkan pelanggan', { cause: error });
  }
}

export async function updatePelanggan(id: string, data: Pelanggan): Promise<Pelanggan> {
  try {
    return await db.transaction(async (tx) => {
      await tx
        .update(pelanggan)
        .set({
          nama: data.nama.trim(),
          noHp: data.noHp.trim(),
          alamat: data.alamat?.trim() || null,
        })
        .where(eq(pelanggan.id, id));
      const [updated] = await tx.select().from(pelanggan).where(eq(pelanggan.id, id)).limit(1);
      if (!updated) throw new Error('Pelanggan tidak ditemukan');

      await tx
        .update(pesanan)
        .set({
          namaPelanggan: data.nama.trim(),
          noHpPelanggan: data.noHp.trim(),
        })
        .where(eq(pesanan.pelangganId, id));

      return toPelanggan(updated);
    });
  } catch (error) {
    throw new Error('Gagal memperbarui data pelanggan', { cause: error });
  }
}

export async function removePelanggan(id: string): Promise<void> {
  try {
    await db.delete(pelanggan).where(eq(pelanggan.id, id));
  } catch (error) {
    throw new Error('Gagal menghapus pelanggan', { cause: error });
  }
}

// --- Produk CRUD ---
export async function createProduk(data: Produk): Promise<Produk> {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx.select({ id: produk.id }).from(produk);
      const id =
        data.id && !existing.some((p) => p.id === data.id)
          ? data.id
          : getNextSequentialId(
              existing.map((p) => p.id),
              'PRD'
            );
      await tx.insert(produk).values({
          id,
          nama: data.nama.trim(),
          kategori: data.kategori.trim(),
          satuan: data.satuan.trim(),
          harga: Math.max(0, Number(data.harga) || 0),
          deskripsi: data.deskripsi?.trim() || null,
        });
      const [inserted] = await tx.select().from(produk).where(eq(produk.id, id)).limit(1);
      return toProduk(inserted);
    });
  } catch (error) {
    throw new Error('Gagal menambahkan produk', { cause: error });
  }
}

export async function updateProduk(id: string, data: Produk): Promise<Produk> {
  try {
    await db
      .update(produk)
      .set({
        nama: data.nama.trim(),
        kategori: data.kategori.trim(),
        satuan: data.satuan.trim(),
        harga: Math.max(0, Number(data.harga) || 0),
        deskripsi: data.deskripsi?.trim() || null,
      })
      .where(eq(produk.id, id));
    const [updated] = await db.select().from(produk).where(eq(produk.id, id)).limit(1);
    if (!updated) throw new Error('Produk tidak ditemukan');
    return toProduk(updated);
  } catch (error) {
    throw new Error('Gagal memperbarui produk', { cause: error });
  }
}

export async function removeProduk(id: string): Promise<void> {
  try {
    await db.delete(produk).where(eq(produk.id, id));
  } catch (error) {
    throw new Error('Gagal menghapus produk', { cause: error });
  }
}

// --- Pesanan + Sync Pembayaran & Produksi ---
export async function createAdminOrder(params: {
  order: Pesanan;
  dpAmount: number;
  metodeBayar: MetodePembayaran;
  adminName: string;
}): Promise<{ order: Pesanan; payment: Pembayaran; produksiItem: ProduksiItem | null }> {
  try {
    return await db.transaction(async (tx) => {
      const existingOrders = await tx.select({ id: pesanan.id }).from(pesanan);
      const orderId =
        params.order.id && !existingOrders.some((o) => o.id === params.order.id)
          ? params.order.id
          : getNextSequentialId(
              existingOrders.map((o) => o.id),
              'ORD'
            );

      const existingPayments = await tx.select({ id: pembayaran.id }).from(pembayaran);
      const payId = getNextSequentialId(
        existingPayments.map((p) => p.id),
        'PAY'
      );

      await tx.insert(pesanan).values({
          id: orderId,
          pelangganId: params.order.pelangganId,
          namaPelanggan: params.order.namaPelanggan,
          noHpPelanggan: params.order.noHpPelanggan ?? null,
          alamatPelanggan: params.order.alamatPelanggan ?? null,
          produkId: params.order.produkId,
          namaProduk: params.order.namaProduk,
          isCustomProduk: Boolean(params.order.isCustomProduk),
          customProdukNama: params.order.customProdukNama ?? null,
          customProdukDeskripsi: params.order.customProdukDeskripsi ?? null,
          ukuran: params.order.ukuran,
          jumlah: params.order.jumlah,
          hargaSatuan: params.order.hargaSatuan,
          totalHarga: params.order.totalHarga,
          tanggalPesanan: params.order.tanggalPesanan,
          deadline: params.order.deadline,
          spesifikasi: params.order.spesifikasi ?? null,
          catatan: params.order.catatan || '',
          status: params.order.status,
          sumberOrder: 'Admin',
          statusDesain: params.order.statusDesain ?? null,
          designFileMeta: params.order.designFile ?? null,
        });
      const [insertedOrder] = await tx.select().from(pesanan).where(eq(pesanan.id, orderId)).limit(1);

      const amountPaid = Math.min(params.order.totalHarga, Math.max(0, Number(params.dpAmount) || 0));
      const remaining = Math.max(0, params.order.totalHarga - amountPaid);
      let payStatus: StatusPembayaran = 'Belum Lunas';
      if (remaining === 0 && params.order.totalHarga > 0) {
        payStatus = 'Lunas';
      } else if (amountPaid > 0) {
        payStatus = 'DP';
      }

      await tx.insert(pembayaran).values({
          id: payId,
          nomorPesanan: orderId,
          namaPelanggan: params.order.namaPelanggan,
          totalTagihan: params.order.totalHarga,
          jumlahDibayar: amountPaid,
          sisaPembayaran: remaining,
          metodePembayaran: params.metodeBayar || 'Cash',
          statusPembayaran: payStatus,
          tanggalPembayaran: params.order.tanggalPesanan,
          catatan: amountPaid > 0 ? `Pembayaran awal ${payStatus}` : 'Menunggu pembayaran kasir',
        });
      const [insertedPayment] = await tx.select().from(pembayaran).where(eq(pembayaran.id, payId)).limit(1);

      let insertedProduksi: typeof produksi.$inferSelect | null = null;
      if (params.order.status !== 'Menunggu Konfirmasi' && params.order.status !== 'Dibatalkan') {
        const nowTime = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
        });
        await tx.insert(produksi).values({
            id: `PRD-${orderId}`,
            nomorPesanan: orderId,
            namaPelanggan: params.order.namaPelanggan,
            produk: `${params.order.namaProduk}${params.order.ukuran ? ` (${params.order.ukuran})` : ''}`,
            jumlah: params.order.jumlah,
            ukuran: params.order.ukuran,
            deadline: params.order.deadline,
            statusProduksi: 'Menunggu',
            petugas: params.adminName || 'Admin',
            catatan: params.order.spesifikasi || params.order.catatan || 'Pesanan baru masuk',
            updatedAt: `${params.order.tanggalPesanan} ${nowTime}`,
          });
        const [prodRow] = await tx.select().from(produksi).where(eq(produksi.id, `PRD-${orderId}`)).limit(1);
        insertedProduksi = prodRow;
      }

      return {
        order: toPesanan(insertedOrder),
        payment: toPembayaran(insertedPayment),
        produksiItem: insertedProduksi ? toProduksi(insertedProduksi) : null,
      };
    });
  } catch (error) {
    throw new Error('Gagal membuat pesanan baru', { cause: error });
  }
}

export async function confirmPesananInDb(params: {
  orderId: string;
  confirmedTotal: number;
  confirmedDeadline: string;
  confirmedNotes: string;
  adminName: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(pesanan)
        .where(eq(pesanan.id, params.orderId))
        .limit(1);
      const targetOrder = existingRows[0];
      if (!targetOrder) {
        throw new Error('Pesanan tidak ditemukan');
      }

      await tx
        .update(pesanan)
        .set({
          status: 'Diproses',
          totalHarga: params.confirmedTotal,
          deadline: params.confirmedDeadline,
          catatan: params.confirmedNotes,
        })
        .where(eq(pesanan.id, params.orderId));
      const [updatedOrder] = await tx.select().from(pesanan).where(eq(pesanan.id, params.orderId)).limit(1);

      const payRows = await tx
        .select()
        .from(pembayaran)
        .where(eq(pembayaran.nomorPesanan, params.orderId));

      let updatedPaymentRow: typeof pembayaran.$inferSelect | null = null;
      if (payRows[0]) {
        const pay = payRows[0];
        const newRemaining = Math.max(0, params.confirmedTotal - pay.jumlahDibayar);
        const newStatus: StatusPembayaran =
          newRemaining === 0 && params.confirmedTotal > 0
            ? 'Lunas'
            : pay.jumlahDibayar > 0
            ? 'DP'
            : 'Belum Lunas';

        await tx
          .update(pembayaran)
          .set({
            totalTagihan: params.confirmedTotal,
            sisaPembayaran: newRemaining,
            statusPembayaran: newStatus,
          })
          .where(eq(pembayaran.id, pay.id));
        const [updatedPay] = await tx.select().from(pembayaran).where(eq(pembayaran.id, pay.id)).limit(1);
        updatedPaymentRow = updatedPay;
      }

      const todayStr = new Date().toISOString().split('T')[0];
      const nowTime = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });

      const existingProd = await tx
        .select()
        .from(produksi)
        .where(eq(produksi.nomorPesanan, params.orderId))
        .limit(1);

      let syncedProduksi: typeof produksi.$inferSelect;
      if (existingProd[0]) {
        await tx
          .update(produksi)
          .set({
            deadline: params.confirmedDeadline,
            catatan: params.confirmedNotes || existingProd[0].catatan,
            updatedAt: `${todayStr} ${nowTime}`,
          })
          .where(eq(produksi.id, existingProd[0].id));
        const [updatedProd] = await tx.select().from(produksi).where(eq(produksi.id, existingProd[0].id)).limit(1);
        syncedProduksi = updatedProd;
      } else {
        await tx.insert(produksi).values({
            id: `PRD-${params.orderId}`,
            nomorPesanan: params.orderId,
            namaPelanggan: targetOrder.namaPelanggan,
            produk: `${targetOrder.namaProduk}${targetOrder.ukuran ? ` (${targetOrder.ukuran})` : ''}`,
            jumlah: targetOrder.jumlah,
            ukuran: targetOrder.ukuran,
            deadline: params.confirmedDeadline,
            statusProduksi: 'Menunggu',
            petugas: params.adminName || 'Admin',
            catatan: targetOrder.spesifikasi || params.confirmedNotes || 'Dikonfirmasi Admin',
            updatedAt: `${todayStr} ${nowTime}`,
          });
        const [createdProd] = await tx.select().from(produksi).where(eq(produksi.id, `PRD-${params.orderId}`)).limit(1);
        syncedProduksi = createdProd;
      }

      return {
        order: toPesanan(updatedOrder),
        payment: updatedPaymentRow ? toPembayaran(updatedPaymentRow) : null,
        produksiItem: toProduksi(syncedProduksi),
      };
    });
  } catch (error) {
    throw new Error('Gagal mengonfirmasi pesanan', { cause: error });
  }
}

export async function markPesananDiambilInDb(orderId: string): Promise<Pesanan> {
  try {
    await db
      .update(pesanan)
      .set({ status: 'Diambil' })
      .where(eq(pesanan.id, orderId));
    const [updated] = await db.select().from(pesanan).where(eq(pesanan.id, orderId)).limit(1);
    if (!updated) throw new Error('Pesanan tidak ditemukan');
    return toPesanan(updated);
  } catch (error) {
    throw new Error('Gagal memperbarui status pengambilan pesanan', { cause: error });
  }
}

export async function updatePesananInDb(updatedOrder: Pesanan) {
  try {
    return await db.transaction(async (tx) => {
      await tx
        .update(pesanan)
        .set({
          pelangganId: updatedOrder.pelangganId,
          namaPelanggan: updatedOrder.namaPelanggan,
          noHpPelanggan: updatedOrder.noHpPelanggan ?? null,
          alamatPelanggan: updatedOrder.alamatPelanggan ?? null,
          produkId: updatedOrder.produkId,
          namaProduk: updatedOrder.namaProduk,
          ukuran: updatedOrder.ukuran,
          jumlah: updatedOrder.jumlah,
          hargaSatuan: updatedOrder.hargaSatuan,
          totalHarga: updatedOrder.totalHarga,
          tanggalPesanan: updatedOrder.tanggalPesanan,
          deadline: updatedOrder.deadline,
          spesifikasi: updatedOrder.spesifikasi ?? null,
          catatan: updatedOrder.catatan || '',
          status: updatedOrder.status,
        })
        .where(eq(pesanan.id, updatedOrder.id));
      const [savedOrder] = await tx.select().from(pesanan).where(eq(pesanan.id, updatedOrder.id)).limit(1);

      if (!savedOrder) throw new Error('Pesanan tidak ditemukan');

      const payRows = await tx
        .select()
        .from(pembayaran)
        .where(eq(pembayaran.nomorPesanan, updatedOrder.id));

      let updatedPaymentRow: typeof pembayaran.$inferSelect | null = null;
      if (payRows[0]) {
        const pay = payRows[0];
        const newRemaining = Math.max(0, updatedOrder.totalHarga - pay.jumlahDibayar);
        const newStatus: StatusPembayaran =
          newRemaining === 0 && updatedOrder.totalHarga > 0
            ? 'Lunas'
            : pay.jumlahDibayar > 0
            ? 'DP'
            : 'Belum Lunas';
        await tx
          .update(pembayaran)
          .set({
            namaPelanggan: updatedOrder.namaPelanggan,
            totalTagihan: updatedOrder.totalHarga,
            sisaPembayaran: newRemaining,
            statusPembayaran: newStatus,
          })
          .where(eq(pembayaran.id, pay.id));
        const [savedPay] = await tx.select().from(pembayaran).where(eq(pembayaran.id, pay.id)).limit(1);
        updatedPaymentRow = savedPay;
      }

      const prodRows = await tx
        .select()
        .from(produksi)
        .where(eq(produksi.nomorPesanan, updatedOrder.id));

      let updatedProduksiRow: typeof produksi.$inferSelect | null = null;
      if (prodRows[0]) {
        await tx
          .update(produksi)
          .set({
            namaPelanggan: updatedOrder.namaPelanggan,
            produk: `${updatedOrder.namaProduk}${updatedOrder.ukuran ? ` (${updatedOrder.ukuran})` : ''}`,
            jumlah: updatedOrder.jumlah,
            ukuran: updatedOrder.ukuran,
            deadline: updatedOrder.deadline,
            catatan: updatedOrder.catatan || prodRows[0].catatan,
          })
          .where(eq(produksi.id, prodRows[0].id));
        const [savedProd] = await tx.select().from(produksi).where(eq(produksi.id, prodRows[0].id)).limit(1);
        updatedProduksiRow = savedProd;
      }

      return {
        order: toPesanan(savedOrder),
        payment: updatedPaymentRow ? toPembayaran(updatedPaymentRow) : null,
        produksiItem: updatedProduksiRow ? toProduksi(updatedProduksiRow) : null,
      };
    });
  } catch (error) {
    throw new Error('Gagal memperbarui pesanan', { cause: error });
  }
}

export async function removePesananInDb(id: string): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const existing = await tx.select().from(pesanan).where(eq(pesanan.id, id)).limit(1);
      const fileId = existing[0]?.designFileMeta?.fileId;

      await tx.delete(pesanan).where(eq(pesanan.id, id));
      await tx.delete(pembayaran).where(eq(pembayaran.nomorPesanan, id));
      await tx.delete(produksi).where(eq(produksi.nomorPesanan, id));

      if (fileId) {
        await tx.delete(designFiles).where(eq(designFiles.fileId, fileId));
      }
    });
  } catch (error) {
    throw new Error('Gagal menghapus pesanan', { cause: error });
  }
}

// --- Pembayaran ---
export async function updatePembayaranInDb(id: string, data: Pembayaran): Promise<Pembayaran> {
  try {
    await db
      .update(pembayaran)
      .set({
        totalTagihan: data.totalTagihan,
        jumlahDibayar: data.jumlahDibayar,
        sisaPembayaran: data.sisaPembayaran,
        metodePembayaran: data.metodePembayaran,
        statusPembayaran: data.statusPembayaran,
        tanggalPembayaran: data.tanggalPembayaran,
        catatan: data.catatan ?? null,
      })
      .where(eq(pembayaran.id, id));
    const [updated] = await db.select().from(pembayaran).where(eq(pembayaran.id, id)).limit(1);
    if (!updated) throw new Error('Data pembayaran tidak ditemukan');
    return toPembayaran(updated);
  } catch (error) {
    throw new Error('Gagal memperbarui data pembayaran', { cause: error });
  }
}

// --- Produksi ---
export async function updateProduksiStatusInDb(params: {
  id: string;
  newStatus: StatusProduksi;
  petugasName?: string;
  notes?: string;
}) {
  try {
    return await db.transaction(async (tx) => {
      const existingRows = await tx
        .select()
        .from(produksi)
        .where(eq(produksi.id, params.id))
        .limit(1);
      const existing = existingRows[0];
      if (!existing) throw new Error('Data produksi tidak ditemukan');

      const nowStr = new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const todayStr = new Date().toISOString().split('T')[0];

      await tx
        .update(produksi)
        .set({
          statusProduksi: params.newStatus,
          petugas: params.petugasName || existing.petugas,
          catatan: params.notes !== undefined ? params.notes : existing.catatan,
          updatedAt: `${todayStr} ${nowStr}`,
        })
        .where(eq(produksi.id, params.id));
      const [updatedProduksi] = await tx.select().from(produksi).where(eq(produksi.id, params.id)).limit(1);

      let updatedOrder: typeof pesanan.$inferSelect | null = null;
      const orderRows = await tx
        .select()
        .from(pesanan)
        .where(eq(pesanan.id, existing.nomorPesanan))
        .limit(1);

      const targetOrder = orderRows[0];
      if (targetOrder) {
        if (params.newStatus === 'Selesai') {
          await tx
            .update(pesanan)
            .set({ status: 'Selesai' })
            .where(eq(pesanan.id, targetOrder.id));
          const [saved] = await tx.select().from(pesanan).where(eq(pesanan.id, targetOrder.id)).limit(1);
          updatedOrder = saved;
        } else if (
          (params.newStatus === 'Sedang Diproduksi' || params.newStatus === 'Finishing') &&
          targetOrder.status !== 'Diambil' &&
          targetOrder.status !== 'Dibatalkan'
        ) {
          await tx
            .update(pesanan)
            .set({ status: 'Dalam Produksi' })
            .where(eq(pesanan.id, targetOrder.id));
          const [saved] = await tx.select().from(pesanan).where(eq(pesanan.id, targetOrder.id)).limit(1);
          updatedOrder = saved;
        }
      }

      return {
        produksiItem: toProduksi(updatedProduksi),
        order: updatedOrder ? toPesanan(updatedOrder) : null,
      };
    });
  } catch (error) {
    throw new Error('Gagal memperbarui status produksi', { cause: error });
  }
}

// --- Stok Bahan CRUD ---
export async function createStokInDb(data: StokBahan): Promise<StokBahan> {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx.select({ id: stokBahan.id }).from(stokBahan);
      const id =
        data.id && !existing.some((s) => s.id === data.id)
          ? data.id
          : getNextSequentialId(
              existing.map((s) => s.id),
              'STK'
            );
      await tx.insert(stokBahan).values({
          id,
          namaBahan: data.namaBahan.trim(),
          kategori: data.kategori.trim(),
          jumlah: Math.max(0, Number(data.jumlah) || 0),
          satuan: data.satuan.trim(),
          statusStok: data.statusStok,
        });
      const [inserted] = await tx.select().from(stokBahan).where(eq(stokBahan.id, id)).limit(1);
      return toStokBahan(inserted);
    });
  } catch (error) {
    throw new Error('Gagal menambahkan stok bahan baku', { cause: error });
  }
}

export async function updateStokInDb(id: string, data: StokBahan): Promise<StokBahan> {
  try {
    await db
      .update(stokBahan)
      .set({
        namaBahan: data.namaBahan.trim(),
        kategori: data.kategori.trim(),
        jumlah: Math.max(0, Number(data.jumlah) || 0),
        satuan: data.satuan.trim(),
        statusStok: data.statusStok,
      })
      .where(eq(stokBahan.id, id));
    const [updated] = await db.select().from(stokBahan).where(eq(stokBahan.id, id)).limit(1);
    if (!updated) throw new Error('Stok bahan tidak ditemukan');
    return toStokBahan(updated);
  } catch (error) {
    throw new Error('Gagal memperbarui stok bahan baku', { cause: error });
  }
}

export async function removeStokInDb(id: string): Promise<void> {
  try {
    await db.delete(stokBahan).where(eq(stokBahan.id, id));
  } catch (error) {
    throw new Error('Gagal menghapus stok bahan baku', { cause: error });
  }
}
