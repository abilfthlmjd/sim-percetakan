import React, { useState, useMemo } from 'react';
import { Layers, Plus, Search, Edit2, Trash2, X } from 'lucide-react';
import { StokBahan } from '../types';

interface StokBahanViewProps {
  stokBahan: StokBahan[];
  onAddStok: (newItem: StokBahan) => void;
  onUpdateStok: (updatedItem: StokBahan) => void;
  onDeleteStok: (id: string) => void;
}

export const StokBahanView: React.FC<StokBahanViewProps> = ({
  stokBahan,
  onAddStok,
  onUpdateStok,
  onDeleteStok,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StokBahan | null>(null);

  const [namaBahan, setNamaBahan] = useState('');
  const [kategori, setKategori] = useState('Bahan Outdoor');
  const [jumlah, setJumlah] = useState<number>(10);
  const [satuan, setSatuan] = useState('Roll');
  const [errorMsg, setErrorMsg] = useState('');

  const nextId = useMemo(() => {
    const existingNums = stokBahan
      .map((s) => {
        const match = s.id.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter((n) => !isNaN(n));
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return `STK${String(maxNum + 1).padStart(3, '0')}`;
  }, [stokBahan]);

  const filteredStok = useMemo(() => {
    return stokBahan.filter((item) => {
      return (
        item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.namaBahan.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.kategori.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.satuan.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  }, [stokBahan, searchQuery]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setNamaBahan('');
    setKategori('Bahan Outdoor');
    setJumlah(10);
    setSatuan('Roll');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: StokBahan) => {
    setEditingItem(item);
    setNamaBahan(item.namaBahan);
    setKategori(item.kategori);
    setJumlah(item.jumlah);
    setSatuan(item.satuan);
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaBahan.trim()) {
      setErrorMsg('Nama bahan baku wajib diisi.');
      return;
    }

    let status: 'Aman' | 'Menipis' | 'Habis' = 'Aman';
    if (jumlah <= 0) {
      status = 'Habis';
    } else if (jumlah <= 3) {
      status = 'Menipis';
    }

    if (editingItem) {
      onUpdateStok({
        ...editingItem,
        namaBahan: namaBahan.trim(),
        kategori,
        jumlah: Number(jumlah),
        satuan,
        statusStok: status,
      });
    } else {
      onAddStok({
        id: nextId,
        namaBahan: namaBahan.trim(),
        kategori,
        jumlah: Number(jumlah),
        satuan,
        statusStok: status,
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari ID bahan, kertas, tinta, flexi..."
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

        <button
          type="button"
          onClick={handleOpenAdd}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Bahan Baku</span>
        </button>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Layers className="w-4 h-4 text-blue-600" />
            <span>Stok Bahan Baku Percetakan</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total: {filteredStok.length} bahan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4 w-28">ID Bahan</th>
                <th className="py-3 px-4">Nama Bahan Baku</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4 text-center">Jumlah</th>
                <th className="py-3 px-4">Satuan</th>
                <th className="py-3 px-4 text-center">Status Stok</th>
                <th className="py-3 px-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredStok.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    Tidak ditemukan data stok bahan baku.
                  </td>
                </tr>
              ) : (
                filteredStok.map((item) => {
                  let conditionBadge = 'bg-emerald-50 text-emerald-700 border-emerald-200';
                  if (item.statusStok === 'Menipis') {
                    conditionBadge = 'bg-amber-50 text-amber-700 border-amber-200';
                  } else if (item.statusStok === 'Habis') {
                    conditionBadge = 'bg-rose-50 text-rose-700 border-rose-200';
                  }

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                        {item.id}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {item.namaBahan}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-0.5 rounded-md text-[11px] bg-slate-100 border border-slate-200 text-slate-700 font-medium">
                          {item.kategori}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono font-bold text-slate-900 tabular-nums text-sm">
                        {item.jumlah}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 font-mono">
                        {item.satuan}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-semibold border ${conditionBadge}`}
                        >
                          {item.statusStok}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Stok"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus bahan "${item.namaBahan}" (${item.id})?`)) {
                                onDeleteStok(item.id);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Bahan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {editingItem ? 'Edit Stok Bahan' : 'Tambah Bahan Baku Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
              {errorMsg && (
                <div className="p-3 text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  ID Bahan
                </label>
                <input
                  type="text"
                  disabled
                  value={editingItem ? editingItem.id : nextId}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono text-blue-700 font-bold cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Bahan Baku <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Flexi Frontlite 280gsm, Art Carton 260g"
                  value={namaBahan}
                  onChange={(e) => setNamaBahan(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kategori Bahan
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    <option value="Bahan Outdoor">Bahan Outdoor</option>
                    <option value="Kertas Digital">Kertas Digital</option>
                    <option value="Kertas Fotokopi">Kertas Fotokopi</option>
                    <option value="Tinta Percetakan">Tinta Percetakan</option>
                    <option value="Aksesoris Finishing">Aksesoris Finishing</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Satuan
                  </label>
                  <select
                    value={satuan}
                    onChange={(e) => setSatuan(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    <option value="Roll">Roll</option>
                    <option value="Rim">Rim</option>
                    <option value="Liter">Liter</option>
                    <option value="Meter">Meter</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Pack">Pack</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Jumlah Stok Saat Ini
                </label>
                <input
                  type="number"
                  min="0"
                  value={jumlah}
                  onChange={(e) => setJumlah(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                />
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Otomatis: 0 = Habis, 1-3 = Menipis, &gt;3 = Aman
                </span>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer"
                >
                  {editingItem ? 'Simpan Perubahan' : 'Simpan Bahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
