export interface Pelanggan {
  id: string;
  nama: string;
  noHp: string;
  alamat?: string;
}

export interface Produk {
  id: string;
  nama: string;
  kategori: string;
  satuan: string;
  harga: number;
  deskripsi?: string;
}

export type StatusPesanan =
  | 'Menunggu Konfirmasi'
  | 'Baru'
  | 'Diproses'
  | 'Dalam Produksi'
  | 'Selesai'
  | 'Diambil'
  | 'Dibatalkan';

export type StatusDesain = 'Sudah Memiliki Desain' | 'Butuh Bantuan Desain';

export interface DesignFileMeta {
  fileId: string;
  fileName: string;
  fileSize: number;
  fileType: string;
  extension: string;
  uploadedAt: string;
}

export interface Pesanan {
  id: string; // e.g. ORD001
  pelangganId: string;
  namaPelanggan: string;
  noHpPelanggan?: string;
  alamatPelanggan?: string;
  produkId: string;
  namaProduk: string;
  isCustomProduk?: boolean;
  customProdukNama?: string;
  customProdukDeskripsi?: string;
  ukuran: string;
  jumlah: number;
  hargaSatuan: number;
  totalHarga: number;
  tanggalPesanan: string;
  deadline: string;
  spesifikasi?: string;
  catatan: string;
  status: StatusPesanan;
  sumberOrder?: 'Admin' | 'Customer Online';
  statusDesain?: StatusDesain;
  designFile?: DesignFileMeta;
}

export type MetodePembayaran = 'Cash' | 'Transfer' | 'QRIS';
export type StatusPembayaran = 'Belum Lunas' | 'DP' | 'Lunas';

export interface Pembayaran {
  id: string; // PAY001
  nomorPesanan: string;
  namaPelanggan: string;
  totalTagihan: number;
  jumlahDibayar: number;
  sisaPembayaran: number;
  metodePembayaran: MetodePembayaran;
  statusPembayaran: StatusPembayaran;
  tanggalPembayaran: string;
  catatan?: string;
}

export type StatusProduksi = 'Menunggu' | 'Sedang Diproduksi' | 'Finishing' | 'Selesai';

export interface ProduksiItem {
  id: string;
  nomorPesanan: string;
  namaPelanggan: string;
  produk: string;
  jumlah: number;
  ukuran: string;
  deadline: string;
  statusProduksi: StatusProduksi;
  petugas?: string;
  catatan?: string;
  updatedAt: string;
}

export interface StokBahan {
  id: string;
  namaBahan: string;
  kategori: string;
  jumlah: number;
  satuan: string;
  statusStok: 'Aman' | 'Menipis' | 'Habis';
}

export type MenuType =
  | 'dashboard'
  | 'pelanggan'
  | 'produk'
  | 'pesanan'
  | 'pembayaran'
  | 'produksi'
  | 'laporan'
  | 'stok'
  | 'pengaturan'
  | 'logout';

export type CustomerTab = 'beranda' | 'produk' | 'pesan' | 'status';

export type UserRoleType = 'Admin';

export interface UserAccount {
  id: string;
  uid?: string | null;
  email: string;
  name: string;
  role: string;
  badge: UserRoleType;
  createdAt?: string;
}

export interface AuthUser {
  id: string;
  uid?: string | null;
  email: string;
  name: string;
  role: string;
  badge?: UserRoleType;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}
