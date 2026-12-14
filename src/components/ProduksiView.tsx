import React, { useState, useMemo } from 'react';
import {
  Cog,
  Search,
  ArrowRight,
  Edit2,
  X,
  Check,
  Printer,
} from 'lucide-react';
import { ProduksiItem, StatusProduksi } from '../types';
import { formatTanggal, getStatusProduksiStyle } from '../utils/formatters';

interface ProduksiViewProps {
  produksi: ProduksiItem[];
  onUpdateStatusProduksi: (
    id: string,
    newStatus: StatusProduksi,
    petugas?: string,
    catatan?: string
  ) => void;
}

export const ProduksiView: React.FC<ProduksiViewProps> = ({
  produksi,
  onUpdateStatusProduksi,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<ProduksiItem | null>(null);
  const [petugas, setPetugas] = useState('');
  const [catatan, setCatatan] = useState('');
  const [modalStatus, setModalStatus] = useState<StatusProduksi>('Menunggu');

  const getItemPetugas = (item: ProduksiItem) =>
    item.petugas || (item as ProduksiItem & { operator?: string }).operator || '';

  const filteredProduksi = useMemo(() => {
    return produksi
      .filter((item) => {
        const assignee = getItemPetugas(item);
        const matchQuery =
          item.nomorPesanan.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.namaPelanggan.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.produk.toLowerCase().includes(searchQuery.toLowerCase()) ||
          assignee.toLowerCase().includes(searchQuery.toLowerCase());

        const matchStatus = filterStatus === 'Semua' || item.statusProduksi === filterStatus;
        return matchQuery && matchStatus;
      })
      .slice()
      .reverse();
  }, [produksi, searchQuery, filterStatus]);

  const handleOpenEdit = (item: ProduksiItem) => {
    setSelectedItem(item);
    setPetugas(getItemPetugas(item));
    setCatatan(item.catatan || '');
    setModalStatus(item.statusProduksi);
    setIsEditModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;
    onUpdateStatusProduksi(selectedItem.id, modalStatus, petugas, catatan);
    setIsEditModalOpen(false);
  };

  const getNextStatus = (current: StatusProduksi): StatusProduksi | null => {
    switch (current) {
      case 'Menunggu':
        return 'Sedang Diproduksi';
      case 'Sedang Diproduksi':
        return 'Finishing';
      case 'Finishing':
        return 'Selesai';
      default:
        return null;
    }
  };

  const getNextStatusLabel = (next: StatusProduksi | null): string => {
    switch (next) {
      case 'Sedang Diproduksi':
        return 'Mulai Produksi';
      case 'Finishing':
        return 'Ke Finishing';
      case 'Selesai':
        return 'Selesaikan';
      default:
        return '';
    }
  };

  return (
    <div className="space-y-4">
      {/* Visual Workflow Pipeline Banner */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Cog className="w-4 h-4 text-blue-600" />
            <span>Alur Pengerjaan Produksi</span>
          </h3>
          <span className="text-xs text-slate-500">
            Menunggu &rarr; Sedang Diproduksi &rarr; Finishing &rarr; Selesai
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {[
            {
              step: '01',
              title: 'Menunggu',
              desc: 'Antre desain & persiapan cetak',
              count: produksi.filter((p) => p.statusProduksi === 'Menunggu').length,
              cardClass: 'bg-amber-50/70 border-amber-200 text-amber-900',
              badgeClass: 'bg-amber-100 text-amber-800',
            },
            {
              step: '02',
              title: 'Sedang Diproduksi',
              desc: 'Proses cetak di mesin',
              count: produksi.filter((p) => p.statusProduksi === 'Sedang Diproduksi').length,
              cardClass: 'bg-blue-50/70 border-blue-200 text-blue-900',
              badgeClass: 'bg-blue-100 text-blue-800',
            },
            {
              step: '03',
              title: 'Finishing',
              desc: 'Potong, laminasi, mata ayam, jilid',
              count: produksi.filter((p) => p.statusProduksi === 'Finishing').length,
              cardClass: 'bg-indigo-50/70 border-indigo-200 text-indigo-900',
              badgeClass: 'bg-indigo-100 text-indigo-800',
            },
            {
              step: '04',
              title: 'Selesai',
              desc: 'Siap diambil pelanggan',
              count: produksi.filter((p) => p.statusProduksi === 'Selesai').length,
              cardClass: 'bg-emerald-50/70 border-emerald-200 text-emerald-900',
              badgeClass: 'bg-emerald-100 text-emerald-800',
            },
          ].map((s) => (
            <div
              key={s.step}
              className={`p-3.5 rounded-xl border ${s.cardClass} flex flex-col justify-between`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono font-bold opacity-80">
                  Tahap {s.step}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-mono font-bold tabular-nums ${s.badgeClass}`}
                >
                  {s.count}
                </span>
              </div>
              <div className="mt-2.5">
                <p className="font-bold text-xs text-slate-900">{s.title}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari no. pesanan, pelanggan, produk, penanggung jawab..."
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
          {['Semua', 'Menunggu', 'Sedang Diproduksi', 'Finishing', 'Selesai'].map((st) => (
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

      {/* Produksi Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Printer className="w-4 h-4 text-blue-600" />
            <span>Antrean Pekerjaan Produksi</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total: {filteredProduksi.length} pekerjaan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4 w-28">No. Pesanan</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Produk &amp; Ukuran</th>
                <th className="py-3 px-4 text-center">Jumlah</th>
                <th className="py-3 px-4 text-center">Deadline</th>
                <th className="py-3 px-4">Penanggung Jawab &amp; Catatan</th>
                <th className="py-3 px-4 text-center">Status Produksi</th>
                <th className="py-3 px-4 text-center w-44">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredProduksi.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    Tidak ada pekerjaan produksi yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredProduksi.map((item) => {
                  const statusStyle = getStatusProduksiStyle(item.statusProduksi);
                  const next = getNextStatus(item.statusProduksi);
                  const nextLabel = getNextStatusLabel(next);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {item.nomorPesanan}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900">
                        {item.namaPelanggan}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 block">{item.produk}</span>
                        {item.ukuran && (
                          <span className="text-[11px] text-slate-500 font-mono">
                            {item.ukuran}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900 tabular-nums">
                        {item.jumlah}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {formatTanggal(item.deadline)}
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="font-semibold text-slate-900 text-[11px]">
                          {getItemPetugas(item) || 'Belum Ditugaskan'}
                        </p>
                        {item.catatan && (
                          <p className="text-[11px] text-slate-500 truncate" title={item.catatan}>
                            {item.catatan}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${statusStyle.bg}`}
                        >
                          {item.statusProduksi}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {next ? (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateStatusProduksi(
                                  item.id,
                                  next,
                                  getItemPetugas(item),
                                  item.catatan
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                              title={`Ubah status ke ${next}`}
                            >
                              <span>{nextLabel}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold px-2.5 py-1 bg-emerald-50 rounded-md border border-emerald-200 whitespace-nowrap">
                              <Check className="w-3 h-3" />
                              <span>Selesai</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Ubah Status / Penanggung Jawab / Catatan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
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

      {/* Modal Edit Status & Catatan Produksi */}
      {isEditModalOpen && selectedItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-blue-900 text-white">
              <h3 className="text-sm font-bold">
                Update Produksi #{selectedItem.nomorPesanan}
              </h3>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-1 text-blue-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5 font-mono">
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Pelanggan</span>
                  <span className="font-bold text-slate-900 font-sans">
                    {selectedItem.namaPelanggan}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Produk &amp; Jumlah</span>
                  <span className="font-bold text-slate-900">
                    {selectedItem.produk} &times; {selectedItem.jumlah}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 font-sans">Deadline</span>
                  <span className="text-blue-700 font-bold">
                    {formatTanggal(selectedItem.deadline)}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Status Produksi
                </label>
                <select
                  value={modalStatus}
                  onChange={(e) => setModalStatus(e.target.value as StatusProduksi)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                >
                  <option value="Menunggu">Menunggu</option>
                  <option value="Sedang Diproduksi">Sedang Diproduksi</option>
                  <option value="Finishing">Finishing</option>
                  <option value="Selesai">Selesai</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Penanggung Jawab Produksi
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Tim Produksi / Admin"
                  value={petugas}
                  onChange={(e) => setPetugas(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan Pengerjaan
                </label>
                <textarea
                  rows={2}
                  placeholder="Instruksi mesin atau catatan finishing..."
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600 resize-none"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer"
                >
                  Simpan Status Produksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
