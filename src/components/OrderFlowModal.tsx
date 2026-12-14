import {
  Check,
  Copy,
  FileUp,
  Image as ImageIcon,
  Loader2,
  Printer,
  Upload,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { api, formatBytes, formatRupiah } from '../lib/api';
import type { PesananDetail, ProdukJasa, StoreBankInfo } from '../types/printing';
import { OrderStatusText, PaymentStatusText, ProductionStatusText } from './StatusText';

interface OrderFlowModalProps {
  products: ProdukJasa[];
  initialProduct: ProdukJasa | null;
  storeInfo: StoreBankInfo | null;
  onClose: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onGoToTrack: (kode: string, wa: string) => void;
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT = ['pdf', 'png', 'jpg', 'jpeg', 'svg', 'zip'];

export function OrderFlowModal({
  products,
  initialProduct,
  storeInfo,
  onClose,
  onNotify,
  onGoToTrack,
}: OrderFlowModalProps) {
  const [selectedProductId, setSelectedProductId] = useState<number>(
    initialProduct?.id || products[0]?.id || 0
  );
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || products[0] || null,
    [products, selectedProductId]
  );

  const [nama, setNama] = useState('');
  const [noWhatsapp, setNoWhatsapp] = useState('');
  const [jumlah, setJumlah] = useState<number>(1);
  const [ukuran, setUkuran] = useState(selectedProduct?.opsi_ukuran[0] || 'Standar');
  const [bahan, setBahan] = useState(selectedProduct?.opsi_bahan[0] || 'Standar');
  const [jenisCetakan, setJenisCetakan] = useState('Full Color');
  const [finishing, setFinishing] = useState(selectedProduct?.opsi_finishing[0] || 'Tanpa Finishing');
  const [catatan, setCatatan] = useState('');
  const [designFile, setDesignFile] = useState<File | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Stage 2: Confirmation + Optional Payment Proof
  const [createdOrder, setCreatedOrder] = useState<PesananDetail | null>(null);
  const [submittedWa, setSubmittedWa] = useState('');
  const [copied, setCopied] = useState(false);

  // Payment proof fields
  const [metodeBayar, setMetodeBayar] = useState<'Transfer Bank' | 'QRIS' | 'Tunai di Toko'>('Transfer Bank');
  const [jenisBayar, setJenisBayar] = useState<'DP' | 'Pelunasan'>('Pelunasan');
  const [nominalBayar, setNominalBayar] = useState<number>(0);
  const [namaPengirim, setNamaPengirim] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [proofSent, setProofSent] = useState(false);

  useEffect(() => {
    if (selectedProduct) {
      setUkuran(selectedProduct.opsi_ukuran[0] || 'Standar');
      setBahan(selectedProduct.opsi_bahan[0] || 'Standar');
      setFinishing(selectedProduct.opsi_finishing[0] || 'Tanpa Finishing');
      setImgFailed(false);
    }
  }, [selectedProduct]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!selectedProduct) return null;

  const estimasiTotal = selectedProduct.harga_dasar * Math.max(1, jumlah);

  const handleDesignChange = (file: File | null) => {
    if (!file) {
      setDesignFile(null);
      return;
    }
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!ALLOWED_EXT.includes(ext)) {
      setFormError('Format file desain harus PDF, PNG, JPG, SVG, atau ZIP.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError('Ukuran file desain maksimal 10 MB.');
      return;
    }
    setFormError(null);
    setDesignFile(file);
  };

  const handleSubmitOrder = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (nama.trim().length < 2) {
      setFormError('Nama lengkap minimal 2 karakter.');
      return;
    }
    const digits = noWhatsapp.replace(/\D+/g, '');
    if (digits.length < 10) {
      setFormError('Masukkan nomor WhatsApp aktif (contoh: 081234567890).');
      return;
    }
    if (!Number.isFinite(jumlah) || jumlah < 1) {
      setFormError('Jumlah pesanan minimal 1.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('nama_pelanggan', nama.trim());
      fd.append('no_whatsapp', noWhatsapp.trim());
      fd.append('produk_id', String(selectedProduct.id));
      fd.append('jumlah', String(jumlah));
      fd.append('ukuran', ukuran);
      fd.append('bahan', bahan);
      fd.append('jenis_cetakan', jenisCetakan);
      fd.append('finishing', finishing);
      fd.append('catatan', catatan.trim());
      if (designFile) {
        fd.append('desain', designFile);
      }

      const res = await api.createGuestOrder(fd);
      setCreatedOrder(res.order);
      setSubmittedWa(noWhatsapp.trim());
      setNominalBayar(res.order.total_harga);
      setNamaPengirim(nama.trim());
      onNotify('success', `Pesanan ${res.order.kode_pesanan} berhasil dikirim ke toko.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim pesanan.';
      setFormError(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!createdOrder) return;
    try {
      await navigator.clipboard.writeText(createdOrder.kode_pesanan);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('error', 'Salin kode pesanan secara manual.');
    }
  };

  const handleUploadProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!createdOrder) return;
    if (metodeBayar !== 'Tunai di Toko' && !buktiFile) {
      onNotify('error', 'Silakan pilih foto/PDF bukti transfer terlebih dahulu.');
      return;
    }
    if (nominalBayar <= 0) {
      onNotify('error', 'Nominal pembayaran harus lebih dari 0.');
      return;
    }

    setUploadingProof(true);
    try {
      const fd = new FormData();
      fd.append('kode_pesanan', createdOrder.kode_pesanan);
      fd.append('no_whatsapp', submittedWa);
      fd.append('metode', metodeBayar);
      fd.append('jenis_pembayaran', jenisBayar);
      fd.append('jumlah', String(nominalBayar));
      fd.append('nama_pengirim', namaPengirim.trim() || nama.trim());
      if (buktiFile) {
        fd.append('bukti', buktiFile);
      }
      const res = await api.uploadPaymentProof(fd);
      setCreatedOrder(res.order);
      setProofSent(true);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengunggah bukti pembayaran.');
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Formulir Pemesanan Online"
    >
      <div className="bg-[#FAF9F6] border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 bg-white border-b border-slate-200 shrink-0">
          <div>
            <p className="text-xs text-slate-500">
              {createdOrder ? 'Konfirmasi & Pembayaran' : 'Formulir Pemesanan Tanpa Akun'}
            </p>
            <h2 className="font-display text-lg font-semibold text-[#141619]">
              {createdOrder ? `Pesanan ${createdOrder.kode_pesanan}` : selectedProduct.nama}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir pesanan"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!createdOrder ? (
            <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Product Detail & Live Summary */}
              <div className="lg:col-span-5 space-y-6">
                <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                  <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                    {!imgFailed && selectedProduct.gambar_url ? (
                      <img
                        src={selectedProduct.gambar_url}
                        alt={selectedProduct.nama}
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-4 text-center">
                        <Printer className="w-8 h-8 mb-2" />
                        <span className="text-xs">{selectedProduct.nama}</span>
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{selectedProduct.kategori}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedProduct.estimasi_pengerjaan}</span>
                    </div>
                    <h3 className="font-display font-semibold text-base text-[#141619]">
                      {selectedProduct.nama}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {selectedProduct.deskripsi}
                    </p>
                    <div className="pt-2 border-t border-slate-100 flex items-baseline justify-between">
                      <span className="text-xs text-slate-500">Harga Dasar</span>
                      <span className="font-mono font-semibold text-base text-[#141619] tabular-nums">
                        {formatRupiah(selectedProduct.harga_dasar)}{' '}
                        <span className="text-xs font-sans font-normal text-slate-500">
                          / {selectedProduct.satuan}
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Live Cost Summary */}
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-[#141619]">
                    Ringkasan Estimasi Biaya
                  </h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <span>Layanan</span>
                      <span className="font-medium text-slate-900 text-right max-w-[60%] truncate">
                        {selectedProduct.nama}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Jumlah</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {jumlah} {selectedProduct.satuan}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Spesifikasi</span>
                      <span className="text-slate-900 text-right max-w-[60%]">
                        {ukuran} · {bahan}
                      </span>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <span>Finishing</span>
                      <span className="text-slate-900 text-right max-w-[60%]">{finishing}</span>
                    </div>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex items-baseline justify-between">
                    <span className="text-sm font-medium text-slate-700">Total Tagihan</span>
                    <span className="font-mono text-xl font-bold text-[#1D4ED8] tabular-nums">
                      {formatRupiah(estimasiTotal)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Anda tidak perlu membuat akun. Setelah mengirim pesanan, simpan kode pesanan unik untuk melacak proses produksi.
                  </p>
                </div>
              </div>

              {/* Right Column: Order Inputs */}
              <div className="lg:col-span-7 space-y-5">
                {formError && (
                  <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
                    {formError}
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-[#141619]">
                    1. Identitas Pemesan
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Nama Lengkap <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Nomor WhatsApp <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="tel"
                        required
                        value={noWhatsapp}
                        onChange={(e) => setNoWhatsapp(e.target.value)}
                        placeholder="081234567890"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-[#141619]">
                    2. Spesifikasi Produk &amp; Cetakan
                  </h4>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Produk / Jasa
                    </label>
                    <select
                      value={selectedProduct.id}
                      onChange={(e) => setSelectedProductId(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nama} ({formatRupiah(p.harga_dasar)}/{p.satuan})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Jumlah ({selectedProduct.satuan}) <span className="text-red-600">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        required
                        value={jumlah}
                        onChange={(e) => setJumlah(Math.max(1, Number(e.target.value) || 1))}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Jenis Cetakan
                      </label>
                      <select
                        value={jenisCetakan}
                        onChange={(e) => setJenisCetakan(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                      >
                        <option value="Full Color">Full Color (Berwarna)</option>
                        <option value="Hitam Putih">Hitam Putih (Grayscale)</option>
                        <option value="Cetak + Laminasi">Cetak + Laminasi</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Ukuran
                      </label>
                      <select
                        value={ukuran}
                        onChange={(e) => setUkuran(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                      >
                        {selectedProduct.opsi_ukuran.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Bahan / Kertas
                      </label>
                      <select
                        value={bahan}
                        onChange={(e) => setBahan(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                      >
                        {selectedProduct.opsi_bahan.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Finishing
                    </label>
                    <select
                      value={finishing}
                      onChange={(e) => setFinishing(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    >
                      {selectedProduct.opsi_finishing.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Catatan Tambahan (Opsional)
                    </label>
                    <textarea
                      rows={2}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Contoh: Cetak bolak-balik, margin kiri 4 cm untuk jilid, atau ambil jam 16.00."
                      className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900"
                    />
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#141619]">
                      3. Unggah File Desain / Dokumen
                    </h4>
                    <span className="text-xs text-slate-500">PDF, PNG, JPG, SVG, ZIP · Maks 10 MB</span>
                  </div>

                  <label className="flex flex-col items-center justify-center border border-dashed border-slate-300 rounded-lg p-5 cursor-pointer hover:border-[#1D4ED8] hover:bg-slate-50 transition-colors text-center">
                    <FileUp className="w-6 h-6 text-[#1D4ED8] mb-2" />
                    <span className="text-sm font-medium text-slate-800">
                      {designFile ? designFile.name : 'Pilih file dari perangkat Anda'}
                    </span>
                    <span className="text-xs text-slate-500 mt-1">
                      {designFile
                        ? `${formatBytes(designFile.size)} · Klik untuk mengganti berkas`
                        : 'Opsional jika file akan diserahkan langsung di toko'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.png,.jpg,.jpeg,.svg,.zip"
                      onChange={(e) => handleDesignChange(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                  {designFile && (
                    <button
                      type="button"
                      onClick={() => setDesignFile(null)}
                      className="text-xs text-red-700 hover:underline"
                    >
                      Hapus berkas terlampir
                    </button>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {submitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan'}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            /* Confirmation & Payment Upload Stage */
            <div className="space-y-6 max-w-3xl mx-auto">
              <div className="bg-white border border-emerald-200 rounded-lg p-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                  <div>
                    <p className="text-xs font-medium text-emerald-700 mb-1">
                      Pesanan Berhasil Dibuat
                    </p>
                    <h3 className="font-display text-2xl font-bold text-[#141619] font-mono tabular-nums">
                      {createdOrder.kode_pesanan}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Simpan kode ini dan nomor WhatsApp Anda ({createdOrder.pelanggan_whatsapp}) untuk mengecek status pesanan.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Kode Disalin' : 'Salin Kode Pesanan'}
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 text-sm">
                  <div>
                    <span className="block text-xs text-slate-500">Total Tagihan</span>
                    <span className="font-mono font-semibold text-[#141619] tabular-nums">
                      {formatRupiah(createdOrder.total_harga)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Status Pesanan</span>
                    <OrderStatusText status={createdOrder.status_pesanan} />
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Status Pembayaran</span>
                    <PaymentStatusText status={createdOrder.status_pembayaran} />
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Status Produksi</span>
                    <ProductionStatusText status={createdOrder.produksi.status_produksi} />
                  </div>
                </div>
              </div>

              {/* Payment Instructions & Upload Proof */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                <div className="md:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <h4 className="text-sm font-semibold text-[#141619]">
                    Informasi Rekening Pembayaran
                  </h4>
                  <div className="space-y-3">
                    {(storeInfo?.rekening_bank || []).map((rek, idx) => (
                      <div key={idx} className="pb-3 border-b border-slate-100 last:border-0 last:pb-0">
                        <p className="text-xs font-semibold text-slate-900">{rek.bank}</p>
                        <p className="font-mono text-sm text-[#1D4ED8] tabular-nums mt-0.5">{rek.nomor}</p>
                        <p className="text-xs text-slate-500">a.n. {rek.atas_nama}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Anda dapat membayar penuh (Lunas) atau uang muka (DP), lalu unggah bukti transfer di sebelah kanan agar diverifikasi kasir.
                  </p>
                </div>

                <div className="md:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
                  <h4 className="text-sm font-semibold text-[#141619] mb-4">
                    Unggah Bukti Pembayaran
                  </h4>

                  {proofSent ? (
                    <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 space-y-2">
                      <p className="font-medium">Bukti pembayaran telah diterima sistem.</p>
                      <p className="text-xs text-emerald-800">
                        Status verifikasi saat ini: Menunggu pemeriksaan admin/kasir. Pantau perubahannya di halaman Cek Pesanan.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleUploadProof} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Metode Pembayaran
                          </label>
                          <select
                            value={metodeBayar}
                            onChange={(e) =>
                              setMetodeBayar(e.target.value as 'Transfer Bank' | 'QRIS' | 'Tunai di Toko')
                            }
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="Transfer Bank">Transfer Bank</option>
                            <option value="QRIS">QRIS</option>
                            <option value="Tunai di Toko">Tunai di Toko</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Jenis Pembayaran
                          </label>
                          <select
                            value={jenisBayar}
                            onChange={(e) => setJenisBayar(e.target.value as 'DP' | 'Pelunasan')}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                          >
                            <option value="Pelunasan">Pelunasan Penuh</option>
                            <option value="DP">Uang Muka (DP)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Nominal Dibayar (Rp)
                          </label>
                          <input
                            type="number"
                            min={1000}
                            required
                            value={nominalBayar}
                            onChange={(e) => setNominalBayar(Number(e.target.value) || 0)}
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Nama Pengirim Rekening
                          </label>
                          <input
                            type="text"
                            value={namaPengirim}
                            onChange={(e) => setNamaPengirim(e.target.value)}
                            placeholder="Atas nama pengirim"
                            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                          />
                        </div>
                      </div>

                      {metodeBayar !== 'Tunai di Toko' && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            File Bukti Transfer (JPG, PNG, PDF · Maks 10 MB)
                          </label>
                          <label className="flex items-center gap-3 px-3.5 py-2.5 border border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#1D4ED8] text-sm text-slate-700">
                            <ImageIcon className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                            <span className="truncate">
                              {buktiFile ? buktiFile.name : 'Pilih foto / PDF bukti transfer'}
                            </span>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf"
                              onChange={(e) => setBuktiFile(e.target.files?.[0] || null)}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={uploadingProof}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg whitespace-nowrap"
                      >
                        {uploadingProof ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        {uploadingProof ? 'Mengunggah...' : 'Kirim Bukti Pembayaran'}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onGoToTrack(createdOrder.kode_pesanan, submittedWa)}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-[#1D4ED8] bg-white border border-[#1D4ED8] rounded-lg hover:bg-blue-50 whitespace-nowrap"
                >
                  Buka Halaman Cek Pesanan
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full sm:w-auto px-5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                >
                  Kembali ke Beranda
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
