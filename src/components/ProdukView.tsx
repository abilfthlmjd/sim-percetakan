import React, { useState, useMemo } from 'react';
import { Plus, Search, Edit2, Trash2, Package, X } from 'lucide-react';
import { Produk } from '../types';
import { formatRupiah } from '../utils/formatters';

interface ProdukViewProps {
  produk: Produk[];
  onAddProduk: (newProduk: Produk) => void;
  onEditProduk: (updatedProduk: Produk) => void;
  onDeleteProduk: (id: string) => void;
}

export const ProdukView: React.FC<ProdukViewProps> = ({
  produk,
  onAddProduk,
  onEditProduk,
  onDeleteProduk,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKategori, setFilterKategori] = useState<string>('Semua');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduk, setEditingProduk] = useState<Produk | null>(null);

  // Form states
  const [nama, setNama] = useState('');
  const [kategori, setKategori] = useState('Cetak');
  const [satuan, setSatuan] = useState('Lembar');
  const [harga, setHarga] = useState<number>(0);
  const [deskripsi, setDeskripsi] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const nextId = useMemo(() => {
    const existingNums = produk
      .map((p) => {
        const match = p.id.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter((n) => !isNaN(n));
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return `PRD${String(maxNum + 1).padStart(3, '0')}`;
  }, [produk]);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(produk.map((p) => p.kategori)));
    return ['Semua', ...cats];
  }, [produk]);

  const filteredProduk = useMemo(() => {
    return produk.filter((p) => {
      const matchQuery =
        p.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.kategori.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.satuan.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.deskripsi && p.deskripsi.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchCat = filterKategori === 'Semua' || p.kategori === filterKategori;
      return matchQuery && matchCat;
    });
  }, [produk, searchQuery, filterKategori]);

  const handleOpenAddModal = () => {
    setEditingProduk(null);
    setNama('');
    setKategori('Cetak');
    setSatuan('Lembar');
    setHarga(0);
    setDeskripsi('');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: Produk) => {
    setEditingProduk(item);
    setNama(item.nama);
    setKategori(item.kategori);
    setSatuan(item.satuan);
    setHarga(item.harga);
    setDeskripsi(item.deskripsi || '');
    setErrorMsg('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) {
      setErrorMsg('Nama produk/jasa wajib diisi.');
      return;
    }
    if (harga <= 0) {
      setErrorMsg('Harga harus lebih dari 0.');
      return;
    }

    if (editingProduk) {
      onEditProduk({
        ...editingProduk,
        nama: nama.trim(),
        kategori: kategori.trim(),
        satuan: satuan.trim(),
        harga: Number(harga),
        deskripsi: deskripsi.trim(),
      });
    } else {
      onAddProduk({
        id: nextId,
        nama: nama.trim(),
        kategori: kategori.trim(),
        satuan: satuan.trim(),
        harga: Number(harga),
        deskripsi: deskripsi.trim(),
      });
    }

    setIsModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Search and Filter row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari ID, nama produk, kategori, satuan..."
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
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilterKategori(cat)}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  filterKategori === cat
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Tambah Produk / Layanan</span>
        </button>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Package className="w-4 h-4 text-blue-600" />
            <span>Katalog Produk &amp; Layanan</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Total: {filteredProduk.length} layanan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4 w-28">ID Produk</th>
                <th className="py-3 px-4">Nama Produk &amp; Deskripsi</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Satuan</th>
                <th className="py-3 px-4 text-right">Harga</th>
                <th className="py-3 px-4 text-center w-28">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredProduk.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    Tidak ditemukan produk/jasa yang cocok.
                  </td>
                </tr>
              ) : (
                filteredProduk.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono font-bold text-blue-700">
                      {item.id}
                    </td>
                    <td className="py-3.5 px-4 max-w-md">
                      <span className="font-bold text-slate-900 block">{item.nama}</span>
                      {item.deskripsi && (
                        <span className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                          {item.deskripsi}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 border border-blue-200 text-blue-700 whitespace-nowrap">
                        {item.kategori}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-mono">
                      {item.satuan}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                      {formatRupiah(item.harga)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(item)}
                          className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="Edit Produk"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus layanan "${item.nama}" (${item.id})?`)) {
                              onDeleteProduk(item.id);
                            }
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                          title="Hapus Produk"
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

      {/* Modal Form Tambah / Edit Produk */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {editingProduk ? 'Edit Produk / Layanan' : 'Tambah Produk / Layanan Baru'}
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
                  ID Produk
                </label>
                <input
                  type="text"
                  disabled
                  value={editingProduk ? editingProduk.id : nextId}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono text-blue-700 cursor-not-allowed font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nama Produk / Layanan <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Banner Flexi, Brosur A5, Jilid Skripsi"
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Kategori
                  </label>
                  <select
                    value={kategori}
                    onChange={(e) => setKategori(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    <option value="Cetak">Cetak</option>
                    <option value="Digital Printing">Digital Printing</option>
                    <option value="Finishing">Finishing</option>
                    <option value="Merchandise">Merchandise</option>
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
                    <option value="Meter">Meter</option>
                    <option value="Lembar">Lembar</option>
                    <option value="Box">Box</option>
                    <option value="A3+">A3+</option>
                    <option value="Pcs">Pcs</option>
                    <option value="Buku">Buku</option>
                    <option value="Rim">Rim</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Harga Satuan (Rp) <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-500">
                    Rp
                  </span>
                  <input
                    type="number"
                    min="1"
                    placeholder="25000"
                    value={harga || ''}
                    onChange={(e) => setHarga(Number(e.target.value))}
                    className="w-full pl-9 pr-4 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                  />
                </div>
                <span className="text-[11px] text-blue-700 font-mono mt-1 block">
                  Tarif: {formatRupiah(harga || 0)} / {satuan}
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Deskripsi Layanan (Tampil di Halaman Customer)
                </label>
                <textarea
                  rows={2}
                  placeholder="Jelaskan bahan, keunggulan cetak, atau estimasi pengerjaan..."
                  value={deskripsi}
                  onChange={(e) => setDeskripsi(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600 resize-none"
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
                  {editingProduk ? 'Simpan Perubahan' : 'Simpan Produk'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
