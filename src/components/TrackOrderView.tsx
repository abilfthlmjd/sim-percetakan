import {
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Search,
  Upload,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { api, formatBytes, formatDateTime, formatRupiah } from '../lib/api';
import type { PesananDetail, StoreBankInfo } from '../types/printing';
import { FilePreviewModal } from './FilePreviewModal';
import {
  OrderStatusText,
  PaymentStatusText,
  ProductionStatusText,
  VerificationStatusText,
} from './StatusText';

interface TrackOrderViewProps {
  initialKode?: string;
  initialWa?: string;
  storeInfo: StoreBankInfo | null;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function TrackOrderView({
  initialKode = '',
  initialWa = '',
  storeInfo,
  onNotify,
}: TrackOrderViewProps) {
  const [kode, setKode] = useState(initialKode);
  const [wa, setWa] = useState(initialWa);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [order, setOrder] = useState<PesananDetail | null>(null);

  // Payment proof upload inside track page
  const [metodeBayar, setMetodeBayar] = useState<'Transfer Bank' | 'QRIS'>('Transfer Bank');
  const [jenisBayar, setJenisBayar] = useState<'DP' | 'Pelunasan'>('Pelunasan');
  const [nominalBayar, setNominalBayar] = useState<number>(0);
  const [namaPengirim, setNamaPengirim] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // File preview modal state
  const [previewData, setPreviewData] = useState<{
    title: string;
    blobUrl: string | null;
    mimeType: string;
  } | null>(null);

  const performLookup = async (lookupKode: string, lookupWa: string) => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await api.trackGuestOrder(lookupKode.trim(), lookupWa.trim());
      setOrder(res.order);
      const verifiedPaid = res.order.pembayaran
        .filter((p) => p.status_verifikasi === 'Terverifikasi')
        .reduce((acc, p) => acc + p.jumlah, 0);
      const sisa = Math.max(0, res.order.total_harga - verifiedPaid);
      setNominalBayar(sisa > 0 ? sisa : res.order.total_harga);
      setNamaPengirim(res.order.pelanggan_nama);
    } catch (err) {
      setOrder(null);
      setErrorMsg(err instanceof Error ? err.message : 'Pesanan tidak ditemukan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialKode && initialWa) {
      setKode(initialKode);
      setWa(initialWa);
      performLookup(initialKode, initialWa);
    }
  }, [initialKode, initialWa]);

  const handleSubmitLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!kode.trim() || !wa.trim()) {
      setErrorMsg('Masukkan kode pesanan dan nomor WhatsApp Anda.');
      return;
    }
    await performLookup(kode, wa);
  };

  const handleUploadProof = async (e: FormEvent) => {
    e.preventDefault();
    if (!order) return;
    if (!buktiFile) {
      onNotify('error', 'Pilih file bukti transfer terlebih dahulu.');
      return;
    }
    if (nominalBayar <= 0) {
      onNotify('error', 'Nominal pembayaran harus lebih dari 0.');
      return;
    }

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('kode_pesanan', order.kode_pesanan);
      fd.append('no_whatsapp', wa);
      fd.append('metode', metodeBayar);
      fd.append('jenis_pembayaran', jenisBayar);
      fd.append('jumlah', String(nominalBayar));
      fd.append('nama_pengirim', namaPengirim.trim() || order.pelanggan_nama);
      fd.append('bukti', buktiFile);

      const res = await api.uploadPaymentProof(fd);
      setOrder(res.order);
      setBuktiFile(null);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengirim bukti pembayaran.');
    } finally {
      setUploading(false);
    }
  };

  const handlePreviewFile = async (type: 'design' | 'payment', fileId: number, title: string) => {
    try {
      const res = await api.fetchProtectedFileBlob(type, fileId, {
        kode: order?.kode_pesanan || kode,
        wa,
      });
      setPreviewData({ title, blobUrl: res.url, mimeType: res.mimeType });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuka berkas.');
    }
  };

  const closePreview = () => {
    if (previewData?.blobUrl) {
      URL.revokeObjectURL(previewData.blobUrl);
    }
    setPreviewData(null);
  };

  const prodSteps = ['Antrian', 'Sedang Dikerjakan', 'Finishing', 'Siap Diambil'] as const;
  const currentProdIdx = order ? prodSteps.indexOf(order.produksi.status_produksi) : -1;

  const verifiedTotal = order
    ? order.pembayaran
        .filter((p) => p.status_verifikasi === 'Terverifikasi')
        .reduce((acc, p) => acc + p.jumlah, 0)
    : 0;
  const sisaTagihan = order ? Math.max(0, order.total_harga - verifiedTotal) : 0;

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="max-w-2xl">
        <p className="text-xs font-medium text-[#1D4ED8] mb-2">Pelacakan Pesanan Pelanggan</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#141619] tracking-tight text-balance">
          Cek Status Pesanan &amp; Pembayaran
        </h1>
        <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
          Masukkan kode pesanan unik dan nomor WhatsApp yang Anda gunakan saat memesan. Sistem hanya menampilkan rincian pesanan yang cocok dengan kedua data tersebut.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleSubmitLookup}
        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
      >
        <div className="md:col-span-5">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Kode Pesanan
          </label>
          <input
            type="text"
            required
            value={kode}
            onChange={(e) => setKode(e.target.value.toUpperCase())}
            placeholder="Contoh: KCP-20261123-A1B2"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono uppercase bg-white text-slate-900"
          />
        </div>
        <div className="md:col-span-4">
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Nomor WhatsApp
          </label>
          <input
            type="tel"
            required
            value={wa}
            onChange={(e) => setWa(e.target.value)}
            placeholder="081234567890"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg font-mono bg-white text-slate-900"
          />
        </div>
        <div className="md:col-span-3">
          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            {loading ? 'Memeriksa...' : 'Cek Pesanan'}
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {order && (
        <div className="space-y-6">
          {/* Header & Status Grid */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">
                  Dipesan pada {formatDateTime(order.created_at)} · {order.pelanggan_nama}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#141619] font-mono tabular-nums mt-1">
                  {order.kode_pesanan}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <span className="block text-xs text-slate-500">Total Tagihan</span>
                <span className="font-mono text-2xl font-bold text-[#141619] tabular-nums">
                  {formatRupiah(order.total_harga)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <span className="block text-xs text-slate-500 mb-1">Status Pesanan</span>
                <OrderStatusText status={order.status_pesanan} />
              </div>
              <div>
                <span className="block text-xs text-slate-500 mb-1">Status Pembayaran</span>
                <PaymentStatusText status={order.status_pembayaran} />
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  Terverifikasi: {formatRupiah(verifiedTotal)} · Sisa: {formatRupiah(sisaTagihan)}
                </p>
              </div>
              <div>
                <span className="block text-xs text-slate-500 mb-1">Status Produksi</span>
                <ProductionStatusText status={order.produksi.status_produksi} />
                {order.produksi.catatan_produksi && (
                  <p className="text-xs text-slate-600 mt-1">{order.produksi.catatan_produksi}</p>
                )}
              </div>
            </div>

            {/* Production Progress Bar */}
            {order.status_pesanan !== 'Dibatalkan' && (
              <div className="pt-4 border-t border-slate-100">
                <p className="text-xs font-medium text-slate-700 mb-3">
                  Tahap Pengerjaan Produksi
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {prodSteps.map((step, index) => {
                    const active = index <= currentProdIdx;
                    return (
                      <div
                        key={step}
                        className={`p-3 rounded-lg border text-xs ${
                          active
                            ? 'border-[#1D4ED8] bg-blue-50/60 text-[#141619] font-medium'
                            : 'border-slate-200 bg-slate-50 text-slate-500'
                        }`}
                      >
                        <span className="font-mono text-[11px] block mb-0.5">0{index + 1}</span>
                        {step}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Detail Spesifikasi & Desain */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h3 className="font-display font-semibold text-base text-[#141619]">
                Rincian Spesifikasi Pesanan
              </h3>
              <dl className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
                <dt className="text-slate-500">Produk / Jasa</dt>
                <dd className="font-medium text-slate-900">{order.nama_produk}</dd>

                <dt className="text-slate-500">Jumlah</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {order.jumlah} {order.satuan}
                </dd>

                <dt className="text-slate-500">Ukuran</dt>
                <dd className="text-slate-900">{order.ukuran}</dd>

                <dt className="text-slate-500">Bahan / Kertas</dt>
                <dd className="text-slate-900">{order.bahan}</dd>

                <dt className="text-slate-500">Jenis Cetakan</dt>
                <dd className="text-slate-900">{order.jenis_cetakan}</dd>

                <dt className="text-slate-500">Finishing</dt>
                <dd className="text-slate-900">{order.finishing}</dd>

                <dt className="text-slate-500">Catatan</dt>
                <dd className="text-slate-900">{order.catatan || '—'}</dd>
              </dl>

              <div className="pt-4 border-t border-slate-100 space-y-2.5">
                <h4 className="text-xs font-semibold text-slate-700">
                  File Desain Terlampir
                </h4>
                {order.desain.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Tidak ada file desain yang diunggah saat pemesanan.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {order.desain.map((d) => (
                      <li
                        key={d.id}
                        className="flex items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-4 h-4 text-[#1D4ED8] shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{d.nama_file_asli}</p>
                            <p className="text-slate-500 font-mono tabular-nums">
                              {formatBytes(d.ukuran_bytes)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePreviewFile('design', d.id, d.nama_file_asli)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Lihat
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Riwayat & Upload Bukti Pembayaran */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-semibold text-base text-[#141619]">
                  Riwayat &amp; Bukti Pembayaran
                </h3>
                <PaymentStatusText status={order.status_pembayaran} />
              </div>

              {order.pembayaran.length === 0 ? (
                <p className="text-sm text-slate-500 py-2">
                  Belum ada catatan pembayaran yang masuk.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {order.pembayaran.map((pay) => (
                    <div key={pay.id} className="p-3.5 flex items-start justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {pay.jenis_pembayaran} · {pay.metode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <VerificationStatusText status={pay.status_verifikasi} />
                        </div>
                        <p className="font-mono font-medium text-slate-900 tabular-nums text-sm">
                          {formatRupiah(pay.jumlah)}
                        </p>
                        <p className="text-slate-500">
                          {formatDateTime(pay.created_at)}
                          {pay.catatan_verifikasi ? ` — ${pay.catatan_verifikasi}` : ''}
                        </p>
                      </div>
                      {pay.has_bukti && (
                        <button
                          type="button"
                          onClick={() =>
                            handlePreviewFile('payment', pay.id, `bukti_${order.kode_pesanan}_${pay.id}`)
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Bukti
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {order.status_pembayaran !== 'Lunas' && order.status_pesanan !== 'Dibatalkan' && (
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div>
                    <h4 className="text-sm font-semibold text-[#141619]">
                      Unggah Bukti Transfer / Pembayaran
                    </h4>
                    {storeInfo && (
                      <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs bg-[#FAF9F6] p-3 rounded-lg border border-slate-200">
                        {storeInfo.rekening_bank.slice(0, 2).map((r, i) => (
                          <div key={i}>
                            <span className="font-semibold text-slate-800">{r.bank}: </span>
                            <span className="font-mono text-[#1D4ED8]">{r.nomor}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleUploadProof} className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Metode</label>
                        <select
                          value={metodeBayar}
                          onChange={(e) => setMetodeBayar(e.target.value as 'Transfer Bank' | 'QRIS')}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="Transfer Bank">Transfer Bank</option>
                          <option value="QRIS">QRIS</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">Jenis</label>
                        <select
                          value={jenisBayar}
                          onChange={(e) => setJenisBayar(e.target.value as 'DP' | 'Pelunasan')}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="Pelunasan">Pelunasan</option>
                          <option value="DP">Uang Muka (DP)</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nominal (Rp)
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
                          Nama Pengirim
                        </label>
                        <input
                          type="text"
                          value={namaPengirim}
                          onChange={(e) => setNamaPengirim(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>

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

                    <button
                      type="submit"
                      disabled={uploading}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg whitespace-nowrap"
                    >
                      {uploading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      {uploading ? 'Mengunggah...' : 'Kirim Bukti Pembayaran'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {previewData && (
        <FilePreviewModal
          title={previewData.title}
          blobUrl={previewData.blobUrl}
          mimeType={previewData.mimeType}
          onClose={closePreview}
        />
      )}
    </section>
  );
}
