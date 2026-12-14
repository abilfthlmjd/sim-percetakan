export type UserRole = 'admin' | 'kasir' | 'produksi';

export type StatusPesanan = 'Baru' | 'Diproses' | 'Selesai' | 'Dibatalkan';
export type StatusPembayaran = 'Belum Lunas' | 'DP' | 'Lunas';
export type StatusProduksi = 'Antrian' | 'Sedang Dikerjakan' | 'Finishing' | 'Siap Diambil';
export type StatusVerifikasiPembayaran = 'Menunggu' | 'Terverifikasi' | 'Ditolak';

export interface StaffUser {
  id: number;
  nama: string;
  email: string;
  role: UserRole;
  aktif: boolean;
  created_at: string;
}

export interface Pelanggan {
  id: number;
  nama: string;
  no_whatsapp: string;
  alamat?: string;
  total_pesanan?: number;
  total_belanja?: number;
  created_at: string;
}

export interface ProdukJasa {
  id: number;
  nama: string;
  kategori: string;
  deskripsi: string;
  satuan: string;
  harga_dasar: number;
  estimasi_pengerjaan: string;
  butuh_desain: boolean;
  opsi_ukuran: string[];
  opsi_bahan: string[];
  opsi_finishing: string[];
  gambar_url: string;
  aktif: boolean;
  created_at: string;
}

export interface DesainFile {
  id: number;
  pesanan_id: number;
  nama_file_asli: string;
  mime_type: string;
  ukuran_bytes: number;
  catatan_desain?: string;
  uploaded_at: string;
}

export interface PembayaranRecord {
  id: number;
  pesanan_id: number;
  metode: 'Transfer Bank' | 'QRIS' | 'Tunai di Toko';
  jenis_pembayaran: 'DP' | 'Pelunasan';
  jumlah: number;
  nama_pengirim?: string;
  has_bukti: boolean;
  bukti_mime_type?: string;
  status_verifikasi: StatusVerifikasiPembayaran;
  catatan_verifikasi?: string;
  verified_by?: number | null;
  verified_by_name?: string | null;
  verified_at?: string | null;
  created_at: string;
}

export interface ProduksiRecord {
  id: number;
  pesanan_id: number;
  status_produksi: StatusProduksi;
  operator_id?: number | null;
  operator_nama?: string | null;
  catatan_produksi?: string;
  updated_at: string;
}

export interface PesananDetail {
  id: number;
  kode_pesanan: string;
  pelanggan_id: number;
  pelanggan_nama: string;
  pelanggan_whatsapp: string;
  produk_id: number;
  nama_produk: string;
  satuan: string;
  jumlah: number;
  ukuran: string;
  bahan: string;
  jenis_cetakan: string;
  finishing: string;
  catatan: string;
  harga_satuan: number;
  total_harga: number;
  status_pesanan: StatusPesanan;
  status_pembayaran: StatusPembayaran;
  created_at: string;
  updated_at: string;
  desain: DesainFile[];
  pembayaran: PembayaranRecord[];
  produksi: ProduksiRecord;
}

export interface StoreBankInfo {
  nama_toko: string;
  alamat_toko: string;
  no_whatsapp_toko: string;
  jam_operasional: string;
  rekening_bank: Array<{
    bank: string;
    nomor: string;
    atas_nama: string;
  }>;
}

export interface ReportSummary {
  total_pesanan: number;
  pesanan_baru: number;
  pesanan_diproses: number;
  pesanan_selesai: number;
  pesanan_dibatalkan: number;
  total_omzet_terverifikasi: number;
  total_tagihan_belum_lunas: number;
  pembayaran_menunggu_verifikasi: number;
  produksi_antrian: number;
  produksi_dikerjakan: number;
  produksi_siap_diambil: number;
  ringkasan_kategori: Array<{
    kategori: string;
    jumlah_pesanan: number;
    total_nilai: number;
  }>;
}
