import React, { useState, useMemo } from 'react';
import { Printer, Download } from 'lucide-react';
import { Pesanan, Pembayaran } from '../types';
import { formatRupiah, formatTanggal, exportToCSV, getStatusPesananStyle } from '../utils/formatters';

interface LaporanViewProps {
  pesanan: Pesanan[];
  pembayaran: Pembayaran[];
}

export const LaporanView: React.FC<LaporanViewProps> = ({ pesanan, pembayaran }) => {
  const [activeTab, setActiveTab] = useState<'pesanan' | 'pendapatan'>('pesanan');
  const [filterPeriod, setFilterPeriod] = useState<'hari' | 'minggu' | 'bulan' | 'semua'>('semua');

  const filteredData = useMemo(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 7);

    const currentMonthPrefix = todayStr.substring(0, 7);

    const filterFn = (dateStr: string) => {
      if (filterPeriod === 'semua') return true;
      if (filterPeriod === 'hari') return dateStr === todayStr;
      if (filterPeriod === 'minggu') {
        const itemDate = new Date(dateStr);
        return itemDate >= sevenDaysAgo && itemDate <= today;
      }
      if (filterPeriod === 'bulan') {
        return dateStr.startsWith(currentMonthPrefix);
      }
      return true;
    };

    const filteredPesanan = pesanan.filter((p) => filterFn(p.tanggalPesanan));
    const filteredPembayaran = pembayaran.filter((p) => filterFn(p.tanggalPembayaran));

    return { filteredPesanan, filteredPembayaran };
  }, [pesanan, pembayaran, filterPeriod]);

  const { filteredPesanan, filteredPembayaran } = filteredData;

  const totalNilaiPesanan = filteredPesanan
    .filter((p) => p.status !== 'Dibatalkan')
    .reduce((sum, p) => sum + p.totalHarga, 0);

  const totalKasMasuk = filteredPembayaran.reduce((sum, p) => sum + p.jumlahDibayar, 0);
  const totalSisaTagihan = filteredPembayaran.reduce((sum, p) => sum + p.sisaPembayaran, 0);

  const handleExportCSV = () => {
    if (activeTab === 'pesanan') {
      const headers = [
        'Nomor Pesanan',
        'Tanggal',
        'Nama Pelanggan',
        'No. HP',
        'Produk',
        'Ukuran',
        'Jumlah',
        'Harga Satuan',
        'Total Harga',
        'Deadline',
        'Status Pesanan',
        'Catatan',
      ];
      const rows = filteredPesanan.map((p) => [
        p.id,
        p.tanggalPesanan,
        p.namaPelanggan,
        p.noHpPelanggan || '',
        p.namaProduk,
        p.ukuran || '',
        p.jumlah,
        p.hargaSatuan,
        p.totalHarga,
        p.deadline,
        p.status,
        p.catatan || '',
      ]);
      exportToCSV(`Laporan_Pesanan_KANAN_Printing_${filterPeriod}`, headers, rows);
    } else {
      const headers = [
        'ID Pembayaran',
        'Nomor Pesanan',
        'Tanggal Pembayaran',
        'Nama Pelanggan',
        'Total Tagihan',
        'Jumlah Dibayar',
        'Sisa Pembayaran',
        'Metode Pembayaran',
        'Status Pembayaran',
        'Catatan',
      ];
      const rows = filteredPembayaran.map((p) => [
        p.id,
        p.nomorPesanan,
        p.tanggalPembayaran,
        p.namaPelanggan,
        p.totalTagihan,
        p.jumlahDibayar,
        p.sisaPembayaran,
        p.metodePembayaran,
        p.statusPembayaran,
        p.catatan || '',
      ]);
      exportToCSV(`Laporan_Pendapatan_KANAN_Printing_${filterPeriod}`, headers, rows);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const getPeriodLabel = () => {
    switch (filterPeriod) {
      case 'hari':
        return 'Hari Ini';
      case 'minggu':
        return '7 Hari Terakhir';
      case 'bulan':
        return 'Bulan Ini';
      case 'semua':
        return 'Seluruh Periode';
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Filter & Action Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs no-print">
        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('pesanan')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'pesanan'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan Pesanan
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pendapatan')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              activeTab === 'pendapatan'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Laporan Pendapatan
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
            {(['hari', 'minggu', 'bulan', 'semua'] as const).map((p) => {
              const labels = {
                hari: 'Hari Ini',
                minggu: '7 Hari',
                bulan: 'Bulan Ini',
                semua: 'Semua',
              };
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setFilterPeriod(p)}
                  className={`px-2.5 py-1 text-xs rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    filterPeriod === p
                      ? 'bg-white text-blue-700 font-semibold shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {labels[p]}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Printable Area Report */}
      <div className="bg-white text-slate-900 rounded-xl border border-slate-200 shadow-xs p-6 sm:p-8 printable-area">
        <div className="border-b-2 border-blue-900 pb-5 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-semibold text-blue-700 block mb-1">
                Sistem Informasi Manajemen Percetakan
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 uppercase">
                KANAN COPYING &amp; PRINTING
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Jl. Raya Kampus No. 12B, Kota &bull; Telp / WA: 0812-9988-7766
              </p>
            </div>
            <div className="sm:text-right text-xs">
              <span className="font-bold text-blue-900 block text-sm uppercase">
                {activeTab === 'pesanan' ? 'Laporan Rekapitulasi Pesanan' : 'Laporan Pendapatan & Pembayaran'}
              </span>
              <p className="text-slate-700 mt-0.5">
                Periode: <span className="font-semibold">{getPeriodLabel()}</span>
              </p>
              <p className="text-slate-500 text-[11px] font-mono">
                Dicetak: {formatTanggal(new Date().toISOString().split('T')[0])}
              </p>
            </div>
          </div>
        </div>

        {/* Summary Metric Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-slate-500 font-medium">Jumlah Pesanan</span>
            <p className="text-xl font-extrabold font-mono text-slate-900 mt-0.5 tabular-nums">
              {filteredPesanan.length} pesanan
            </p>
          </div>
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
            <span className="text-emerald-800 font-medium">Pendapatan Masuk</span>
            <p className="text-xl font-extrabold font-mono text-emerald-700 mt-0.5 tabular-nums">
              {formatRupiah(totalKasMasuk)}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
            <span className="text-blue-800 font-medium">Total Nilai Pesanan</span>
            <p className="text-xl font-extrabold font-mono text-blue-900 mt-0.5 tabular-nums">
              {formatRupiah(totalNilaiPesanan)}
            </p>
          </div>
        </div>

        {/* Tab 1: Laporan Pesanan Table */}
        {activeTab === 'pesanan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">No. Pesanan</th>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Pelanggan</th>
                  <th className="py-2.5 px-3">Produk / Layanan</th>
                  <th className="py-2.5 px-3 text-center">Jumlah</th>
                  <th className="py-2.5 px-3 text-right">Total Harga</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {filteredPesanan.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Tidak ada data pesanan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredPesanan.map((item) => {
                    const badge = getStatusPesananStyle(item.status);
                    return (
                      <tr key={item.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono font-bold text-blue-700">
                          {item.id}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {formatTanggal(item.tanggalPesanan)}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {item.namaPelanggan}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">
                          {item.namaProduk} {item.ukuran ? `(${item.ukuran})` : ''}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold tabular-nums">
                          {item.jumlah}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                          {formatRupiah(item.totalHarga)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${badge.bg}`}
                          >
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 font-bold text-xs bg-slate-50">
                <tr>
                  <td colSpan={5} className="py-3 px-3 text-right text-slate-900">
                    TOTAL NILAI PESANAN:
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-extrabold text-blue-900 tabular-nums text-sm">
                    {formatRupiah(totalNilaiPesanan)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Tab 2: Laporan Pendapatan Table */}
        {activeTab === 'pendapatan' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-y border-slate-200 text-slate-700 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">ID Bayar</th>
                  <th className="py-2.5 px-3">No. Pesanan</th>
                  <th className="py-2.5 px-3">Tanggal</th>
                  <th className="py-2.5 px-3">Pelanggan</th>
                  <th className="py-2.5 px-3 text-right">Tagihan</th>
                  <th className="py-2.5 px-3 text-right">Dibayar</th>
                  <th className="py-2.5 px-3 text-right">Sisa</th>
                  <th className="py-2.5 px-3 text-center">Metode</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-800">
                {filteredPembayaran.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-slate-500">
                      Tidak ada catatan pembayaran pada periode ini.
                    </td>
                  </tr>
                ) : (
                  filteredPembayaran.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700">
                        {item.id}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-700 font-bold">
                        {item.nomorPesanan}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600">
                        {formatTanggal(item.tanggalPembayaran)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {item.namaPelanggan}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(item.totalTagihan)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {formatRupiah(item.jumlahDibayar)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-700 font-semibold">
                        {item.sisaPembayaran > 0 ? formatRupiah(item.sisaPembayaran) : 'Rp 0'}
                      </td>
                      <td className="py-2.5 px-3 text-center font-medium">
                        {item.metodePembayaran}
                      </td>
                      <td className="py-2.5 px-3 text-center font-semibold">
                        <span className="px-2 py-0.5 rounded-md text-[10px] bg-slate-100 text-slate-800 font-mono">
                          {item.statusPembayaran}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="border-t-2 border-slate-300 font-bold text-xs bg-slate-50">
                <tr>
                  <td colSpan={4} className="py-3 px-3 text-right text-slate-900">
                    TOTAL PENDAPATAN:
                  </td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatRupiah(filteredPembayaran.reduce((s, p) => s + p.totalTagihan, 0))}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-extrabold text-emerald-700 tabular-nums text-sm">
                    {formatRupiah(totalKasMasuk)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-rose-700 tabular-nums">
                    {formatRupiah(totalSisaTagihan)}
                  </td>
                  <td colSpan={2}></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Signature Area */}
        <div className="mt-10 pt-6 border-t border-slate-200 flex justify-end text-xs text-slate-700 text-center">
          <div className="w-60">
            <p>Mengetahui,</p>
            <p className="font-bold text-slate-900 mt-1">Admin KANAN COPYING &amp; PRINTING</p>
            <div className="h-14" />
            <p className="font-semibold border-t border-slate-300 pt-1 text-slate-900">
              Manajemen Percetakan
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
