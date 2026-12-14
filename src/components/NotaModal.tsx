import React from 'react';
import { X, Printer } from 'lucide-react';
import { Pesanan, Pembayaran } from '../types';
import { formatRupiah, formatTanggal } from '../utils/formatters';

interface NotaModalProps {
  isOpen: boolean;
  onClose: () => void;
  pesanan: Pesanan | null;
  pembayaran: Pembayaran | null;
}

export const NotaModal: React.FC<NotaModalProps> = ({
  isOpen,
  onClose,
  pesanan,
  pembayaran,
}) => {
  if (!isOpen || !pesanan) return null;

  const handlePrint = () => {
    window.print();
  };

  const paymentStatus = pembayaran?.statusPembayaran || 'Belum Lunas';
  const tagihan = pembayaran?.totalTagihan ?? pesanan.totalHarga;
  const dibayar = pembayaran?.jumlahDibayar ?? 0;
  const sisa = tagihan - dibayar;
  const metode = pembayaran?.metodePembayaran || 'Cash';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden flex flex-col text-slate-900">
        {/* Top bar controls (hidden in print) */}
        <div className="flex items-center justify-between px-6 py-4 bg-blue-900 text-white border-b border-blue-800 no-print">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-blue-200" />
            <span className="text-xs font-bold tracking-wide uppercase">
              Pratinjau Nota Transaksi
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Sekarang</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-blue-200 hover:text-white rounded-lg transition-colors cursor-pointer"
              aria-label="Tutup"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Area */}
        <div className="p-8 print:p-0 printable-area text-slate-900 bg-white">
          <div className="text-center pb-4 border-b-2 border-slate-900">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 uppercase">
              KANAN COPYING &amp; PRINTING
            </h1>
            <p className="text-xs text-slate-600 mt-0.5 font-medium">
              Digital Printing &bull; Fotokopi &bull; Large Format &bull; Jilid &amp; Finishing
            </p>
            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
              Jl. Raya Kampus No. 12B, Kota &bull; Telp / WA: 0812-9988-7766
            </p>
          </div>

          <div className="py-4 border-b border-dashed border-slate-300">
            <div className="flex justify-between items-start text-xs">
              <div>
                <span className="font-bold text-slate-900 font-mono tracking-wider">
                  BUKTI TRANSAKSI
                </span>
                <p className="font-mono font-bold text-slate-900 mt-0.5">
                  No. Order: {pesanan.id}
                </p>
                <p className="text-slate-600">
                  Tanggal: {formatTanggal(pesanan.tanggalPesanan)}
                </p>
              </div>
              <div className="text-right">
                <span className="text-slate-500 text-[11px]">Pelanggan:</span>
                <p className="font-bold text-slate-950 text-sm">{pesanan.namaPelanggan}</p>
                {pesanan.noHpPelanggan && (
                  <p className="font-mono text-slate-700">{pesanan.noHpPelanggan}</p>
                )}
              </div>
            </div>
          </div>

          <div className="py-4">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b-2 border-slate-300 text-slate-700">
                  <th className="py-2 text-left font-bold uppercase tracking-wider">Item</th>
                  <th className="py-2 text-center font-bold uppercase tracking-wider">Qty</th>
                  <th className="py-2 text-right font-bold uppercase tracking-wider">Harga</th>
                  <th className="py-2 text-right font-bold uppercase tracking-wider">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                <tr>
                  <td className="py-3">
                    <p className="font-bold text-slate-950">{pesanan.namaProduk}</p>
                    <p className="text-[11px] text-slate-600">Ukuran: {pesanan.ukuran || '-'}</p>
                    {(pesanan.spesifikasi || pesanan.catatan) && (
                      <p className="text-[11px] text-slate-500 italic mt-0.5">
                        {pesanan.spesifikasi || pesanan.catatan}
                      </p>
                    )}
                  </td>
                  <td className="py-3 text-center font-mono font-bold tabular-nums">{pesanan.jumlah}</td>
                  <td className="py-3 text-right font-mono tabular-nums">
                    {formatRupiah(pesanan.hargaSatuan)}
                  </td>
                  <td className="py-3 text-right font-mono font-bold text-slate-950 tabular-nums">
                    {formatRupiah(pesanan.totalHarga)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="border-t-2 border-slate-900 pt-3 space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-700">
              <span className="font-medium">Total Tagihan:</span>
              <span className="font-mono font-bold text-slate-950 text-sm tabular-nums">
                {formatRupiah(tagihan)}
              </span>
            </div>
            <div className="flex justify-between text-slate-700">
              <span className="font-medium">
                Sudah Dibayar ({metode}):
              </span>
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                {formatRupiah(dibayar)}
              </span>
            </div>
            <div className="flex justify-between pt-1 border-t border-dashed border-slate-300 text-xs font-bold">
              <span>SISA PEMBAYARAN:</span>
              <span className={`font-mono text-sm tabular-nums ${sisa > 0 ? 'text-rose-700' : 'text-slate-950'}`}>
                {sisa > 0 ? formatRupiah(sisa) : 'LUNAS (Rp 0)'}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-[11px]">
              <span className="text-slate-500">Status Pembayaran:</span>
              <span className="font-bold uppercase tracking-wider font-mono text-slate-900">
                [{paymentStatus}]
              </span>
            </div>
            <div className="flex justify-between text-[11px]">
              <span className="text-slate-500">Estimasi Selesai:</span>
              <span className="font-bold font-mono text-slate-900">
                {formatTanggal(pesanan.deadline)}
              </span>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-300">
            <p className="text-[10px] text-slate-500 text-center italic">
              * Nota ini adalah bukti sah transaksi &amp; pengambilan pesanan di KANAN COPYING &amp; PRINTING.
            </p>

            <div className="mt-8 flex justify-between text-[11px] text-slate-800 text-center font-medium">
              <div>
                <p className="mb-14">Pelanggan,</p>
                <p className="font-bold underline">({pesanan.namaPelanggan})</p>
              </div>
              <div>
                <p className="mb-14">Admin KANAN Printing,</p>
                <p className="font-bold underline">( ............................ )</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer controls */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-2.5 no-print">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Nota</span>
          </button>
        </div>
      </div>
    </div>
  );
};
