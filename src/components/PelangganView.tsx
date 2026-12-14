import React, { useState, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Users, X, Phone } from 'lucide-react';
import { Pelanggan } from '../types';

interface PelangganViewProps {
  pelanggan: Pelanggan[];
  onAddPelanggan: (newPelanggan: Pelanggan) => void;
  onEditPelanggan: (updatedPelanggan: Pelanggan) => void;
  onDeletePelanggan: (id: string) => void;
}

export const PelangganView: React.FC<PelangganViewProps> = ({
  pelanggan,
  onAddPelanggan,
  onEditPelanggan,
  onDeletePelanggan,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPelanggan, setEditingPelanggan] = useState<Pelanggan | null>(null);

  // Form state
  const [nama, setNama] = useState('');
  const [noHp, setNoHp] = useState('');
  const [alamat, setAlamat] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const nextId = useMemo(() => {
    const existingNums = pelanggan
      .map((p) => {
        const match = p.id.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter((n) => !isNaN(n));
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return `P${String(maxNum + 1).padStart(3, '0')}`;
  }, [pelanggan]);

  const filteredPelanggan = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return pelanggan;
    return pelanggan.filter(
      (p) =>
        p.id.toLowerCase().includes(q) ||
        p.nama.toLowerCase().includes(q) ||
        p.noHp.toLowerCase().includes(q) ||
        (p.alamat && p.alamat.toLowerCase().includes(q))
    );
  }, [pelanggan, searchQuery]);

  const handleOpenAddModal = () => {
    setEditingPelanggan(null);
    setNama('');
    setNoHp('');
    setAlamat('');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: Pelanggan) => {
    setEditingPelanggan(item);
    setNama(item.nama);
    setNoHp(item.noHp);
    setAlamat(item.alamat || '');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setErrorMsg('Nama pelanggan wajib diisi.');
      return;
    }
    if (!noHp.trim()) {
      setErrorMsg('Nomor HP / WhatsApp pelanggan wajib diisi.');
      return;
    }

    if (editingPelanggan) {
      onEditPelanggan({
        ...editingPelanggan,
        nama: nama.trim(),
        noHp: noHp.trim(),
        alamat: alamat.trim() || undefined,
      });
    } else {
      onAddPelanggan({
        id: nextId,
        nama: nama.trim(),
        noHp: noHp.trim(),
        alamat: alamat.trim() || undefined,
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Top action row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Cari ID, nama pelanggan, atau nomor HP..."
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
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Pelanggan</span>
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Data Pelanggan</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total: {filteredPelanggan.length} pelanggan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4 w-32">ID Pelanggan</th>
                <th className="py-3 px-4">Nama Pelanggan</th>
                <th className="py-3 px-4">No. HP / WhatsApp</th>
                <th className="py-3 px-4">Catatan / Alamat</th>
                <th className="py-3 px-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredPelanggan.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-slate-500">
                    Tidak ditemukan data pelanggan {searchQuery ? `dengan kata kunci "${searchQuery}"` : ''}.
                  </td>
                </tr>
              ) : (
                filteredPelanggan.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {item.nama}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{item.noHp}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500">
                      {item.alamat || '-'}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Pelanggan"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus pelanggan "${item.nama}" (${item.id})?`)) {
                              onDeletePelanggan(item.id);
                            }
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Hapus Pelanggan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form Tambah / Edit Pelanggan */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPelanggan ? 'Edit Data Pelanggan' : 'Tambah Pelanggan Baru'}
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
                  ID Pelanggan
                </label>
                <input
                  type="text"
                  disabled
                  value={editingPelanggan ? editingPelanggan.id : nextId}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono text-blue-700 cursor-not-allowed font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Pelanggan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Andi Pratama"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  autoFocus
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nomor HP / WhatsApp <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 081234567890"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Alamat / Informasi Tambahan (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Jl. Merdeka No. 10"
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                />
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
                  {editingPelanggan ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
