import React, { useState, useMemo } from 'react';
import { CreditCard, Search, Printer, X } from 'lucide-react';
import { Pembayaran, Pesanan } from '../types';
import { formatRupiah, getStatusPembayaranStyle } from '../utils/formatters';

interface PembayaranViewProps {
  pembayaran: Pembayaran[];
  pesanan: Pesanan[];
  onUpdatePembayaran: (updated: Pembayaran) => void;
  onOpenNota: (pesanan: Pesanan) => void;
}

export const PembayaranView: React.FC<PembayaranViewProps> = ({
  pembayaran,
  pesanan,
  onUpdatePembayaran,
  onOpenNota,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');

  // Modal catat pembayaran
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [selectedPay, setSelectedPay] = useState<Pembayaran | null>(null);
  const [additionalPayment, setAdditionalPayment] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<'Cash' | 'Transfer' | 'QRIS'>('Cash');
  const [payNotes, setPayNotes] = useState('');

  const totalOmset = pembayaran.reduce((sum, p) => sum + p.totalTagihan, 0);
  const totalTerkumpul = pembayaran.reduce((sum, p) => sum + p.jumlahDibayar, 0);
  const totalSisaPiutang = pembayaran.reduce((sum, p) => sum + p.sisaPembayaran, 0);

  const filteredPembayaran = useMemo(() => {
    return pembayaran
      .filter((item) => {
        const matchQuery =
          item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.nomorPesanan.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.namaPelanggan.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.metodePembayaran.toLowerCase().includes(searchQuery.toLowerCase());

        const matchStatus = filterStatus === 'Semua' || item.statusPembayaran === filterStatus;
        return matchQuery && matchStatus;
      })
      .slice()
      .reverse();
  }, [pembayaran, searchQuery, filterStatus]);

  const handleOpenPayModal = (item: Pembayaran) => {
    setSelectedPay(item);
    setAdditionalPayment(item.sisaPembayaran);
    setPayMethod(item.metodePembayaran);
    setPayNotes('');
    setIsPayModalOpen(true);
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPay) return;

    const newAmountPaid = Math.min(
      selectedPay.totalTagihan,
      selectedPay.jumlahDibayar + Number(additionalPayment)
    );
    const newRemaining = Math.max(0, selectedPay.totalTagihan - newAmountPaid);

    let newStatus: 'Belum Lunas' | 'DP' | 'Lunas' = 'Belum Lunas';
    if (newRemaining === 0 && selectedPay.totalTagihan > 0) {
      newStatus = 'Lunas';
    } else if (newAmountPaid > 0) {
      newStatus = 'DP';
    }

    const today = new Date().toISOString().split('T')[0];

    onUpdatePembayaran({
      ...selectedPay,
      jumlahDibayar: newAmountPaid,
      sisaPembayaran: newRemaining,
      metodePembayaran: payMethod,
      statusPembayaran: newStatus,
      tanggalPembayaran: today,
      catatan: payNotes
        ? `${selectedPay.catatan ? selectedPay.catatan + ' | ' : ''}${payNotes}`
        : selectedPay.catatan,
    });

    setIsPayModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Financial Metrics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Total Tagihan</span>
          <p className="text-2xl font-extrabold font-mono text-slate-900 mt-1 tabular-nums">
            {formatRupiah(totalOmset)}
          </p>
          <span className="text-xs text-slate-500">Dari {pembayaran.length} transaksi pesanan</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-emerald-200 shadow-xs">
          <span className="text-xs text-emerald-700 font-semibold">Total Pembayaran Masuk</span>
          <p className="text-2xl font-extrabold font-mono text-emerald-700 mt-1 tabular-nums">
            {formatRupiah(totalTerkumpul)}
          </p>
          <span className="text-xs text-slate-500">Tunai, transfer &amp; QRIS diterima</span>
        </div>

        <div className="bg-white p-5 rounded-xl border border-amber-200 shadow-xs">
          <span className="text-xs text-amber-700 font-semibold">Sisa Belum Dibayar</span>
          <p className="text-2xl font-extrabold font-mono text-amber-700 mt-1 tabular-nums">
            {formatRupiah(totalSisaPiutang)}
          </p>
          <span className="text-xs text-slate-500">Tagihan DP atau belum lunas</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari ID bayar, no. pesanan, nama pelanggan, metode..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-8 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {['Semua', 'Belum Lunas', 'DP', 'Lunas'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                filterStatus === st
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Payment Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CreditCard className="w-4 h-4 text-blue-600" />
            <span>Catatan Pembayaran Pesanan</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total: {filteredPembayaran.length} transaksi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4 w-24">ID Bayar</th>
                <th className="py-3 px-4">No. Pesanan</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4 text-right">Total Tagihan</th>
                <th className="py-3 px-4 text-right">Jumlah Dibayar</th>
                <th className="py-3 px-4 text-right">Sisa Pembayaran</th>
                <th className="py-3 px-4 text-center">Metode</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center w-36">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredPembayaran.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    Tidak ditemukan catatan pembayaran.
                  </td>
                </tr>
              ) : (
                filteredPembayaran.map((item) => {
                  const statusStyle = getStatusPembayaranStyle(item.statusPembayaran);
                  const linkedOrder = pesanan.find((p) => p.id === item.nomorPesanan);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-semibold text-slate-500">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                        {item.nomorPesanan}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {item.namaPelanggan}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(item.totalTagihan)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatRupiah(item.jumlahDibayar)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            item.sisaPembayaran > 0
                              ? 'text-rose-700 font-bold'
                              : 'text-slate-400'
                          }
                        >
                          {item.sisaPembayaran > 0 ? formatRupiah(item.sisaPembayaran) : 'Rp 0'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="px-2 py-0.5 rounded-md text-[11px] bg-slate-100 border border-slate-200 text-slate-700 font-mono">
                          {item.metodePembayaran}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${statusStyle.bg}`}
                        >
                          {item.statusPembayaran}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {item.sisaPembayaran > 0 && (
                            <button
                              type="button"
                              onClick={() => handleOpenPayModal(item)}
                              className="px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                              title="Catat Pembayaran / Pelunasan"
                            >
                              Bayar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              if (linkedOrder) {
                                onOpenNota(linkedOrder);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Cetak Nota / Kwitansi"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Input Pembayaran / Pelunasan */}
      {isPayModalOpen && selectedPay && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-blue-900 text-white">
              <h3 className="text-sm font-bold">
                Catat Pembayaran #{selectedPay.nomorPesanan}
              </h3>
              <button
                type="button"
                onClick={() => setIsPayModalOpen(false)}
                className="p-1 text-blue-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Pelanggan</span>
                  <span className="font-bold text-slate-900 font-sans">
                    {selectedPay.namaPelanggan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Total Tagihan</span>
                  <span className="font-bold text-slate-900">
                    {formatRupiah(selectedPay.totalTagihan)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Sudah Dibayar</span>
                  <span className="text-emerald-700 font-bold">
                    {formatRupiah(selectedPay.jumlahDibayar)}
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200 font-bold">
                  <span className="text-slate-700 font-sans">Sisa Tagihan</span>
                  <span className="text-rose-700">{formatRupiah(selectedPay.sisaPembayaran)}</span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nominal Pembayaran Diterima (Rp) <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    Rp
                  </span>
                  <input
                    type="number"
                    min="1"
                    max={selectedPay.sisaPembayaran}
                    value={additionalPayment || ''}
                    onChange={(e) => setAdditionalPayment(Number(e.target.value) || 0)}
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                    autoFocus
                  />
                </div>
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => setAdditionalPayment(selectedPay.sisaPembayaran)}
                    className="px-2.5 py-1 text-[11px] font-semibold bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-md transition-colors cursor-pointer"
                  >
                    Bayar Lunas ({formatRupiah(selectedPay.sisaPembayaran)})
                  </button>
                  {selectedPay.sisaPembayaran > 10000 && (
                    <button
                      type="button"
                      onClick={() => setAdditionalPayment(Math.round(selectedPay.sisaPembayaran / 2))}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md transition-colors cursor-pointer"
                    >
                      Bayar 50%
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Metode Pembayaran
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as 'Cash' | 'Transfer' | 'QRIS')}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                >
                  <option value="Cash">Cash / Tunai</option>
                  <option value="Transfer">Transfer Bank</option>
                  <option value="QRIS">QRIS</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan Pembayaran (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Pelunasan saat ambil barang"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPayModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer"
                >
                  Konfirmasi Pembayaran
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
