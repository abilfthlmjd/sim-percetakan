import React, { useState } from 'react';
import {
  Users,
  Package,
  ShoppingBag,
  Clock,
  CheckCircle2,
  DollarSign,
  ArrowRight,
  Eye,
  Plus,
  Printer,
  BellRing,
  Download,
  FileText,
  Palette,
} from 'lucide-react';
import { Pelanggan, Produk, Pesanan, Pembayaran, ProduksiItem, MenuType } from '../types';
import { formatRupiah, getStatusPesananStyle } from '../utils/formatters';
import { downloadAdminDesignFile, formatFileSize, isPreviewSupported } from '../utils/designStorage';
import { DesignPreviewModal } from './DesignPreviewModal';

interface DashboardViewProps {
  pelanggan: Pelanggan[];
  produk: Produk[];
  pesanan: Pesanan[];
  pembayaran: Pembayaran[];
  produksi: ProduksiItem[];
  onNavigate: (menu: MenuType) => void;
  onOpenPesananDetail: (pesanan: Pesanan) => void;
  onQuickNewOrder: () => void;
  getAuthToken: () => Promise<string>;
  onNotify?: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  pelanggan,
  produk,
  pesanan,
  pembayaran,
  produksi,
  onNavigate,
  onOpenPesananDetail,
  onQuickNewOrder,
  getAuthToken,
  onNotify,
}) => {
  const [previewOrder, setPreviewOrder] = useState<Pesanan | null>(null);
  const totalPelanggan = pelanggan.length;
  const totalProduk = produk.length;
  const totalPesanan = pesanan.length;
  const menungguKonfirmasi = pesanan.filter((p) => p.status === 'Menunggu Konfirmasi');
  const pesananDiproses = pesanan.filter(
    (p) => p.status === 'Diproses' || p.status === 'Dalam Produksi'
  ).length;
  const pesananSelesai = pesanan.filter(
    (p) => p.status === 'Selesai' || p.status === 'Diambil'
  ).length;

  const totalPendapatan = pembayaran.reduce((sum, item) => sum + item.jumlahDibayar, 0);
  const totalOmsetPesanan = pesanan
    .filter((p) => p.status !== 'Dibatalkan')
    .reduce((sum, p) => sum + p.totalHarga, 0);
  const totalPiutang = pembayaran.reduce((sum, item) => sum + item.sisaPembayaran, 0);

  const pesananTerbaru = [...pesanan].reverse().slice(0, 6);

  const statCards = [
    {
      title: 'Total Pelanggan',
      value: totalPelanggan,
      suffix: 'pelanggan',
      icon: Users,
      iconClass: 'bg-blue-50 text-blue-700 border-blue-200',
      action: () => onNavigate('pelanggan'),
    },
    {
      title: 'Total Produk & Layanan',
      value: totalProduk,
      suffix: 'layanan',
      icon: Package,
      iconClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      action: () => onNavigate('produk'),
    },
    {
      title: 'Total Pesanan',
      value: totalPesanan,
      suffix: 'transaksi',
      icon: ShoppingBag,
      iconClass: 'bg-sky-50 text-sky-700 border-sky-200',
      action: () => onNavigate('pesanan'),
    },
    {
      title: 'Sedang Diproses / Produksi',
      value: pesananDiproses,
      suffix: 'antrean',
      icon: Clock,
      iconClass: 'bg-amber-50 text-amber-700 border-amber-200',
      action: () => onNavigate('produksi'),
    },
    {
      title: 'Pesanan Selesai',
      value: pesananSelesai,
      suffix: 'order',
      icon: CheckCircle2,
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      action: () => onNavigate('pesanan'),
    },
    {
      title: 'Total Pendapatan Diterima',
      value: formatRupiah(totalPendapatan),
      icon: DollarSign,
      iconClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      subtext: `Total Nilai Order: ${formatRupiah(totalOmsetPesanan)}`,
      action: () => onNavigate('pembayaran'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Overview Banner */}
      <div className="rounded-2xl bg-blue-900 text-white p-6 md:p-7 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-blue-200">
              Panel Admin Terpadu
            </p>
            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
              KANAN COPYING &amp; PRINTING
            </h1>
            <p className="text-sm text-blue-100 max-w-2xl leading-relaxed">
              Kelola pesanan masuk dari pelanggan online maupun toko, pencatatan pembayaran kasir, pemantauan progres produksi, dan laporan keuangan dalam satu dashboard.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onQuickNewOrder}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-blue-900 bg-white hover:bg-blue-50 rounded-xl transition-colors shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Input Pesanan Baru</span>
            </button>
          </div>
        </div>
      </div>

      {/* Incoming Customer Online Orders Alert */}
      {menungguKonfirmasi.length > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                {menungguKonfirmasi.length} Pesanan Online Menunggu Konfirmasi Admin
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Periksa rincian pesanan pelanggan, tentukan atau sesuaikan biaya, lalu konfirmasi agar masuk antrean produksi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pesanan')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shrink-0 cursor-pointer self-start sm:self-center"
          >
            <span>Tinjau Pesanan</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 6 Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <div
              key={idx}
              onClick={card.action}
              className="p-5 rounded-xl bg-white border border-slate-200 hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between group"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-xs font-medium text-slate-500 block">
                    {card.title}
                  </span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold text-slate-900 font-mono tabular-nums tracking-tight">
                      {card.value}
                    </span>
                    {card.suffix && (
                      <span className="text-xs text-slate-500">{card.suffix}</span>
                    )}
                  </div>
                  {card.subtext && (
                    <p className="text-xs text-blue-700 mt-1.5 font-medium font-mono">
                      {card.subtext}
                    </p>
                  )}
                </div>
                <div className={`p-2.5 rounded-xl border shrink-0 ${card.iconClass}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 group-hover:text-blue-600 transition-colors font-medium">
                <span>Buka menu</span>
                <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Row: Pesanan Terbaru Table + Workshop & Cash Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Table Pesanan Terbaru */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                  Pesanan Terbaru
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar transaksi masuk terkini dari toko maupun pemesanan online
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('pesanan')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>Lihat Semua</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <tr>
                    <th className="py-3 px-4">No. Pesanan</th>
                    <th className="py-3 px-4">Pelanggan</th>
                    <th className="py-3 px-4">Produk &amp; Spesifikasi</th>
                    <th className="py-3 px-4">Status &amp; File Desain</th>
                    <th className="py-3 px-4 text-right">Total Harga</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-center">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {pesananTerbaru.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500">
                        Belum ada data pesanan.
                      </td>
                    </tr>
                  ) : (
                    pesananTerbaru.map((item) => {
                      const badge = getStatusPesananStyle(item.status);
                      const canPreview = item.designFile
                        ? isPreviewSupported(item.designFile.extension)
                        : false;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                            {item.id}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-semibold text-slate-900 block">
                              {item.namaPelanggan}
                            </span>
                            {item.sumberOrder === 'Customer Online' && (
                              <span className="text-[10px] font-semibold text-blue-700">
                                Online
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 max-w-[210px]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-slate-900">{item.namaProduk}</span>
                              {item.isCustomProduk && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold whitespace-nowrap">
                                  Lain-lain
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500 block font-mono">
                              Qty: {item.jumlah} &bull; {item.ukuran || 'Standar'}
                            </span>
                            {item.spesifikasi && (
                              <span
                                className="text-[11px] text-slate-600 block truncate mt-0.5"
                                title={item.spesifikasi}
                              >
                                Spek: {item.spesifikasi}
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 min-w-[160px] max-w-[200px]">
                            <div className="space-y-1">
                              {item.statusDesain === 'Butuh Bantuan Desain' ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold whitespace-nowrap">
                                  <Palette className="w-3 h-3" />
                                  Butuh Bantuan
                                </span>
                              ) : item.statusDesain === 'Sudah Memiliki Desain' || item.designFile ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold whitespace-nowrap">
                                  <FileText className="w-3 h-3" />
                                  Desain Sendiri
                                </span>
                              ) : (
                                <span className="text-[11px] text-slate-400">Input Toko</span>
                              )}

                              {item.designFile && (
                                <div className="space-y-1">
                                  <span
                                    className="block text-[11px] text-slate-700 font-medium truncate"
                                    title={`${item.designFile.fileName} (${formatFileSize(item.designFile.fileSize)})`}
                                  >
                                    {item.designFile.fileName}
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    {canPreview && (
                                      <button
                                        type="button"
                                        onClick={() => setPreviewOrder(item)}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer whitespace-nowrap"
                                      >
                                        <Eye className="w-3 h-3" />
                                        Preview
                                      </button>
                                    )}
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            const ok = await downloadAdminDesignFile(
                                              item.designFile!,
                                              getAuthToken
                                            );
                                            if (ok) {
                                              onNotify?.(
                                                `Mengunduh file desain "${item.designFile!.fileName}".`,
                                                'success'
                                              );
                                            } else {
                                              onNotify?.(
                                                'File desain tidak ditemukan di server.',
                                                'error'
                                              );
                                            }
                                          } catch {
                                            onNotify?.(
                                              'Gagal mengunduh file desain dari server.',
                                              'error'
                                            );
                                          }
                                        }}
                                        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer whitespace-nowrap"
                                      >
                                      <Download className="w-3 h-3" />
                                      Unduh
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono font-bold tabular-nums text-slate-900 whitespace-nowrap">
                            {formatRupiah(item.totalHarga)}
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${badge.bg}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                              {item.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-center">
                            <button
                              type="button"
                              onClick={() => onOpenPesananDetail(item)}
                              className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                              title="Lihat Detail Pesanan"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side Panel: Antrean Produksi & Keuangan Kas */}
        <div className="lg:col-span-4 space-y-4">
          {/* Antrean Produksi */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-600" />
                <span>Ringkasan Produksi</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('produksi')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Kelola
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {[
                {
                  label: 'Menunggu Antrean',
                  count: produksi.filter((p) => p.statusProduksi === 'Menunggu').length,
                  badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
                },
                {
                  label: 'Sedang Diproduksi',
                  count: produksi.filter((p) => p.statusProduksi === 'Sedang Diproduksi').length,
                  badgeClass: 'bg-blue-50 text-blue-700 border border-blue-200',
                },
                {
                  label: 'Tahap Finishing',
                  count: produksi.filter((p) => p.statusProduksi === 'Finishing').length,
                  badgeClass: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
                },
                {
                  label: 'Selesai Produksi',
                  count: produksi.filter((p) => p.statusProduksi === 'Selesai').length,
                  badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
                },
              ].map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100"
                >
                  <span className="text-slate-700 font-medium">{item.label}</span>
                  <span className={`px-2.5 py-0.5 rounded-md font-mono font-bold tabular-nums text-xs ${item.badgeClass}`}>
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Ringkasan Pembayaran */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <DollarSign className="w-4 h-4 text-emerald-600" />
                <span>Ringkasan Pembayaran</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('pembayaran')}
                className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Kelola
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between items-center p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-emerald-900 font-medium">Pembayaran Masuk</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {formatRupiah(totalPendapatan)}
                </span>
              </div>
              <div className="flex justify-between items-center p-3 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-amber-900 font-medium">Sisa Belum Dibayar</span>
                <span className="font-mono font-bold text-amber-700 tabular-nums">
                  {formatRupiah(totalPiutang)}
                </span>
              </div>
              <div className="pt-2 flex justify-between items-center text-xs px-1">
                <span className="text-slate-600 font-medium">Total Omset Pesanan</span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {formatRupiah(totalOmsetPesanan)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DesignPreviewModal
        isOpen={Boolean(previewOrder)}
        onClose={() => setPreviewOrder(null)}
        orderId={previewOrder?.id || ''}
        customerName={previewOrder?.namaPelanggan || ''}
        designFile={previewOrder?.designFile || null}
        getAuthToken={getAuthToken}
        onNotify={onNotify}
      />
    </div>
  );
};
