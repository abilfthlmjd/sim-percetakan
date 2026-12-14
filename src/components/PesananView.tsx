import React, { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Eye,
  ShoppingBag,
  X,
  Printer,
  CheckCircle2,
  PackageCheck,
  Download,
  FileText,
  Palette,
} from 'lucide-react';
import { DesignFileMeta, Pesanan, Pelanggan, Produk, StatusPesanan } from '../types';
import { formatRupiah, formatTanggal, getStatusPesananStyle } from '../utils/formatters';
import { downloadAdminDesignFile, formatFileSize, isPreviewSupported } from '../utils/designStorage';
import { DesignPreviewModal } from './DesignPreviewModal';

interface PesananViewProps {
  pesanan: Pesanan[];
  pelanggan: Pelanggan[];
  produk: Produk[];
  onAddPesanan: (newPesanan: Pesanan, dpAmount?: number, metodeBayar?: 'Cash' | 'Transfer' | 'QRIS') => void;
  onEditPesanan: (updatedPesanan: Pesanan) => void;
  onConfirmPesanan: (
    orderId: string,
    confirmedTotal: number,
    confirmedDeadline: string,
    confirmedNotes: string
  ) => void;
  onMarkDiambil: (orderId: string) => void;
  onDeletePesanan: (id: string) => void;
  onOpenNota: (pesanan: Pesanan) => void;
  detailPesananToView?: Pesanan | null;
  onClearDetailPesananToView?: () => void;
  isQuickAddTriggered?: boolean;
  onResetQuickAdd?: () => void;
  getAuthToken: () => Promise<string>;
  onNotify?: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const PesananView: React.FC<PesananViewProps> = ({
  pesanan,
  pelanggan,
  produk,
  onAddPesanan,
  onEditPesanan,
  onConfirmPesanan,
  onMarkDiambil,
  onDeletePesanan,
  onOpenNota,
  detailPesananToView,
  onClearDetailPesananToView,
  isQuickAddTriggered,
  onResetQuickAdd,
  getAuthToken,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('Semua');

  // Modals state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [selectedPesanan, setSelectedPesanan] = useState<Pesanan | null>(null);
  const [editingPesanan, setEditingPesanan] = useState<Pesanan | null>(null);
  const [previewOrder, setPreviewOrder] = useState<Pesanan | null>(null);

  // Confirm Online Order Modal fields
  const [confirmTarget, setConfirmTarget] = useState<Pesanan | null>(null);
  const [confirmTotal, setConfirmTotal] = useState<number>(0);
  const [confirmDeadline, setConfirmDeadline] = useState<string>('');
  const [confirmNotes, setConfirmNotes] = useState<string>('');

  // Form Fields
  const [pelangganId, setPelangganId] = useState('');
  const [produkId, setProdukId] = useState('');
  const [ukuran, setUkuran] = useState('');
  const [jumlah, setJumlah] = useState<number>(1);
  const [hargaSatuan, setHargaSatuan] = useState<number>(0);
  const [isCustomTotal, setIsCustomTotal] = useState(false);
  const [customTotal, setCustomTotal] = useState<number>(0);
  const [tanggalPesanan, setTanggalPesanan] = useState(new Date().toISOString().split('T')[0]);
  const [deadline, setDeadline] = useState('');
  const [spesifikasi, setSpesifikasi] = useState('');
  const [catatan, setCatatan] = useState('');
  const [status, setStatus] = useState<StatusPesanan>('Baru');

  // Initial payment DP field (optional upon creation)
  const [dpAmount, setDpAmount] = useState<number>(0);
  const [metodeBayar, setMetodeBayar] = useState<'Cash' | 'Transfer' | 'QRIS'>('Cash');
  const [errorMsg, setErrorMsg] = useState('');

  React.useEffect(() => {
    if (detailPesananToView) {
      setSelectedPesanan(detailPesananToView);
      setIsDetailModalOpen(true);
      if (onClearDetailPesananToView) {
        onClearDetailPesananToView();
      }
    }
  }, [detailPesananToView, onClearDetailPesananToView]);

  React.useEffect(() => {
    if (isQuickAddTriggered) {
      handleOpenAddModal();
      if (onResetQuickAdd) {
        onResetQuickAdd();
      }
    }
  }, [isQuickAddTriggered, onResetQuickAdd]);

  const nextId = useMemo(() => {
    const existingNums = pesanan
      .map((p) => {
        const match = p.id.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
      })
      .filter((n) => !isNaN(n));
    const maxNum = existingNums.length > 0 ? Math.max(...existingNums) : 0;
    return `ORD${String(maxNum + 1).padStart(3, '0')}`;
  }, [pesanan]);

  const calculatedTotal = useMemo(() => {
    if (isCustomTotal && customTotal > 0) {
      return customTotal;
    }
    return Math.max(0, jumlah * (hargaSatuan || 0));
  }, [isCustomTotal, customTotal, jumlah, hargaSatuan]);

  const filteredPesanan = useMemo(() => {
    return pesanan
      .filter((item) => {
        const q = searchQuery.toLowerCase();
        const matchQuery =
          item.id.toLowerCase().includes(q) ||
          item.namaPelanggan.toLowerCase().includes(q) ||
          item.namaProduk.toLowerCase().includes(q) ||
          (item.customProdukNama && item.customProdukNama.toLowerCase().includes(q)) ||
          (item.designFile?.fileName && item.designFile.fileName.toLowerCase().includes(q)) ||
          (item.catatan && item.catatan.toLowerCase().includes(q)) ||
          (item.spesifikasi && item.spesifikasi.toLowerCase().includes(q));

        const matchStatus = filterStatus === 'Semua' || item.status === filterStatus;
        return matchQuery && matchStatus;
      })
      .slice()
      .reverse();
  }, [pesanan, searchQuery, filterStatus]);

  const handleOpenAddModal = () => {
    setEditingPesanan(null);
    const firstPelanggan = pelanggan[0]?.id || '';
    const firstProduk = produk[0]?.id || '';
    const prodObj = produk.find((p) => p.id === firstProduk);

    setPelangganId(firstPelanggan);
    setProdukId(firstProduk);
    setUkuran(prodObj?.nama === 'Banner' ? '2 x 1 meter' : 'Standar');
    setJumlah(prodObj?.nama === 'Brosur' ? 100 : 1);
    setHargaSatuan(prodObj?.harga || 0);
    setIsCustomTotal(false);
    setCustomTotal(0);

    const today = new Date().toISOString().split('T')[0];
    const defaultDl = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    setTanggalPesanan(today);
    setDeadline(defaultDl);
    setSpesifikasi('');
    setCatatan('');
    setStatus('Baru');
    setDpAmount(0);
    setMetodeBayar('Cash');
    setErrorMsg('');
    setIsFormModalOpen(true);
  };

  const handleOpenEditModal = (item: Pesanan) => {
    setEditingPesanan(item);
    setPelangganId(item.pelangganId);
    setProdukId(item.produkId);
    setUkuran(item.ukuran);
    setJumlah(item.jumlah);
    setHargaSatuan(item.hargaSatuan);
    setIsCustomTotal(item.totalHarga !== item.jumlah * item.hargaSatuan);
    setCustomTotal(item.totalHarga);
    setTanggalPesanan(item.tanggalPesanan);
    setDeadline(item.deadline);
    setSpesifikasi(item.spesifikasi || '');
    setCatatan(item.catatan);
    setStatus(item.status);
    setErrorMsg('');
    setIsFormModalOpen(true);
  };

  const handleOpenConfirmModal = (item: Pesanan) => {
    setConfirmTarget(item);
    setConfirmTotal(item.totalHarga);
    setConfirmDeadline(item.deadline);
    setConfirmNotes(item.catatan || '');
    setIsConfirmModalOpen(true);
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmTarget) return;
    onConfirmPesanan(
      confirmTarget.id,
      Math.max(0, Number(confirmTotal) || 0),
      confirmDeadline,
      confirmNotes.trim()
    );
    setIsConfirmModalOpen(false);
    setConfirmTarget(null);
  };

  const handleOpenDetailModal = (item: Pesanan) => {
    setSelectedPesanan(item);
    setIsDetailModalOpen(true);
  };

  const handleDownloadDesign = async (designFile: DesignFileMeta) => {
    try {
      const ok = await downloadAdminDesignFile(designFile, getAuthToken);
      if (ok) {
        onNotify?.(`Mengunduh file desain "${designFile.fileName}".`, 'success');
      } else {
        onNotify?.('File desain tidak ditemukan di server.', 'error');
      }
    } catch {
      onNotify?.('Gagal mengunduh file desain dari server.', 'error');
    }
  };

  const handleProductChange = (newProdId: string) => {
    setProdukId(newProdId);
    const selected = produk.find((p) => p.id === newProdId);
    if (selected) {
      setHargaSatuan(selected.harga);
      if (selected.nama === 'Banner') {
        setUkuran('2 x 1 meter');
      } else if (selected.nama === 'Brosur') {
        setUkuran('A5');
        if (jumlah < 50) setJumlah(100);
      } else if (selected.nama === 'Kartu Nama') {
        setUkuran('9 x 5.5 cm');
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pelangganId) {
      setErrorMsg('Pilih pelanggan terlebih dahulu.');
      return;
    }
    if (!produkId) {
      setErrorMsg('Pilih produk/jasa terlebih dahulu.');
      return;
    }
    if (jumlah <= 0) {
      setErrorMsg('Jumlah pesanan minimal 1.');
      return;
    }
    if (hargaSatuan <= 0) {
      setErrorMsg('Harga satuan harus lebih dari 0.');
      return;
    }

    const selectedCust = pelanggan.find((p) => p.id === pelangganId);
    const selectedProd = produk.find((p) => p.id === produkId);

    const finalTotal = isCustomTotal && customTotal > 0 ? customTotal : jumlah * hargaSatuan;

    if (editingPesanan) {
      onEditPesanan({
        ...editingPesanan,
        pelangganId,
        namaPelanggan: selectedCust ? selectedCust.nama : editingPesanan.namaPelanggan,
        noHpPelanggan: selectedCust ? selectedCust.noHp : editingPesanan.noHpPelanggan,
        produkId,
        namaProduk: selectedProd ? selectedProd.nama : editingPesanan.namaProduk,
        ukuran: ukuran.trim(),
        jumlah: Number(jumlah),
        hargaSatuan: Number(hargaSatuan),
        totalHarga: finalTotal,
        tanggalPesanan,
        deadline,
        spesifikasi: spesifikasi.trim(),
        catatan: catatan.trim(),
        status,
      });
    } else {
      onAddPesanan(
        {
          id: nextId,
          pelangganId,
          namaPelanggan: selectedCust ? selectedCust.nama : 'Pelanggan',
          noHpPelanggan: selectedCust ? selectedCust.noHp : '',
          alamatPelanggan: selectedCust?.alamat || '',
          produkId,
          namaProduk: selectedProd ? selectedProd.nama : 'Produk',
          ukuran: ukuran.trim(),
          jumlah: Number(jumlah),
          hargaSatuan: Number(hargaSatuan),
          totalHarga: finalTotal,
          tanggalPesanan,
          deadline,
          spesifikasi: spesifikasi.trim(),
          catatan: catatan.trim(),
          status,
          sumberOrder: 'Admin',
        },
        dpAmount,
        metodeBayar
      );
    }

    setIsFormModalOpen(false);
  };

  const statusTabs = [
    'Semua',
    'Menunggu Konfirmasi',
    'Diproses',
    'Dalam Produksi',
    'Selesai',
    'Diambil',
    'Dibatalkan',
  ];

  return (
    <div className="space-y-4">
      {/* Top Filter and Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Cari nomor pesanan, nama pelanggan, produk, spesifikasi..."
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
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors shadow-xs cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pesanan</span>
          </button>
        </div>

        {/* Status Filter Buttons */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {statusTabs.map((st) => {
            const count =
              st === 'Semua' ? pesanan.length : pesanan.filter((p) => p.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilterStatus(st)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  filterStatus === st
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {st} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ShoppingBag className="w-4 h-4 text-blue-600" />
            <span>Daftar Pesanan Pelanggan</span>
          </div>
          <span className="text-xs text-slate-500 font-mono">
            Menampilkan {filteredPesanan.length} pesanan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
              <tr>
                <th className="py-3 px-4">No. Pesanan</th>
                <th className="py-3 px-4">Pelanggan</th>
                <th className="py-3 px-4">Produk &amp; Spesifikasi</th>
                <th className="py-3 px-4 text-center">Jumlah</th>
                <th className="py-3 px-4">Desain &amp; File</th>
                <th className="py-3 px-4 text-right">Total Biaya</th>
                <th className="py-3 px-4 text-center">Deadline</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {filteredPesanan.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-500">
                    Tidak ditemukan data pesanan yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredPesanan.map((item) => {
                  const badge = getStatusPesananStyle(item.status);
                  const canPreview = item.designFile
                    ? isPreviewSupported(item.designFile.extension)
                    : false;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="font-mono font-bold text-blue-700 block">{item.id}</span>
                        <span
                          className={`text-[10px] font-semibold ${
                            item.sumberOrder === 'Customer Online'
                              ? 'text-amber-700'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.sumberOrder === 'Customer Online' ? 'Online' : 'Toko'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-900 block">{item.namaPelanggan}</span>
                        {item.noHpPelanggan && (
                          <span className="text-[11px] font-mono text-slate-500">
                            {item.noHpPelanggan}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 max-w-[230px]">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-slate-900">
                            {item.namaProduk}
                          </span>
                          {item.isCustomProduk && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold whitespace-nowrap">
                              Lain-lain
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono block">
                          {item.ukuran || '-'}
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
                      <td className="py-3.5 px-4 text-center font-mono font-bold tabular-nums">
                        {item.jumlah}
                      </td>
                      <td className="py-3.5 px-4 min-w-[170px] max-w-[220px]">
                        <div className="space-y-1.5">
                          {item.statusDesain === 'Butuh Bantuan Desain' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold whitespace-nowrap">
                              <Palette className="w-3 h-3" />
                              Butuh Bantuan Desain
                            </span>
                          ) : item.statusDesain === 'Sudah Memiliki Desain' || item.designFile ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-semibold whitespace-nowrap">
                              <FileText className="w-3 h-3" />
                              Sudah Punya Desain
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Input Toko</span>
                          )}

                          {item.designFile && (
                            <div className="space-y-1">
                              <span
                                className="block text-[11px] font-medium text-slate-700 truncate"
                                title={`${item.designFile.fileName} (${formatFileSize(item.designFile.fileSize)})`}
                              >
                                {item.designFile.fileName}
                              </span>
                              <div className="flex items-center gap-1.5">
                                {canPreview && (
                                  <button
                                    type="button"
                                    onClick={() => setPreviewOrder(item)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded cursor-pointer whitespace-nowrap"
                                  >
                                    <Eye className="w-3 h-3" />
                                    Preview
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDownloadDesign(item.designFile!)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded cursor-pointer whitespace-nowrap"
                                >
                                  <Download className="w-3 h-3" />
                                  Unduh
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 tabular-nums whitespace-nowrap">
                        {formatRupiah(item.totalHarga)}
                      </td>
                      <td className="py-3.5 px-4 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                        {formatTanggal(item.deadline)}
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
                        <div className="flex items-center justify-center gap-1">
                          {item.status === 'Menunggu Konfirmasi' && (
                            <button
                              type="button"
                              onClick={() => handleOpenConfirmModal(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors cursor-pointer whitespace-nowrap mr-1"
                              title="Konfirmasi & teruskan ke produksi"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Konfirmasi</span>
                            </button>
                          )}
                          {item.status === 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => onMarkDiambil(item.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer whitespace-nowrap mr-1"
                              title="Tandai pesanan sudah diambil pelanggan"
                            >
                              <PackageCheck className="w-3 h-3" />
                              <span>Diambil</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleOpenDetailModal(item)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Lihat Detail"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenNota(item)}
                            className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            title="Cetak Nota"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(item)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Pesanan"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Hapus pesanan "${item.id}" (${item.namaPelanggan})?`
                                )
                              ) {
                                onDeletePesanan(item.id);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Pesanan"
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

      {/* Modal Konfirmasi Pesanan Customer Online */}
      {isConfirmModalOpen && confirmTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-blue-900 text-white">
              <div>
                <h3 className="text-sm font-bold">Konfirmasi Pesanan #{confirmTarget.id}</h3>
                <p className="text-[11px] text-blue-200">
                  Verifikasi biaya lalu kirim ke antrean produksi
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsConfirmModalOpen(false)}
                className="p-1 text-blue-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSubmit} className="p-6 space-y-4 text-xs">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Pelanggan</span>
                  <span className="font-bold text-slate-900 text-right">
                    {confirmTarget.namaPelanggan} ({confirmTarget.noHpPelanggan})
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">Produk &amp; Qty</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {confirmTarget.isCustomProduk ? '[Lain-lain] ' : ''}
                    {confirmTarget.namaProduk} &times; {confirmTarget.jumlah}
                  </span>
                </div>
                {confirmTarget.isCustomProduk && confirmTarget.customProdukDeskripsi && (
                  <div className="pt-1 border-t border-slate-200 text-slate-700">
                    <span className="text-slate-500 block">Deskripsi Produk Khusus:</span>
                    <span>{confirmTarget.customProdukDeskripsi}</span>
                  </div>
                )}
                {confirmTarget.spesifikasi && (
                  <div className="pt-1 border-t border-slate-200 text-slate-700">
                    <span className="text-slate-500 block">Spesifikasi:</span>
                    <span>{confirmTarget.spesifikasi}</span>
                  </div>
                )}
                {confirmTarget.statusDesain && (
                  <div className="pt-1 border-t border-slate-200 flex items-center justify-between gap-2">
                    <span className="text-slate-500">Status Desain</span>
                    <span
                      className={`font-semibold ${
                        confirmTarget.statusDesain === 'Butuh Bantuan Desain'
                          ? 'text-amber-700'
                          : 'text-blue-700'
                      }`}
                    >
                      {confirmTarget.statusDesain}
                    </span>
                  </div>
                )}
                {confirmTarget.designFile && (
                  <div className="pt-1.5 border-t border-slate-200 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-500">File Desain:</span>
                      <span className="font-medium text-slate-900 truncate max-w-[200px]">
                        {confirmTarget.designFile.fileName}
                      </span>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      {isPreviewSupported(confirmTarget.designFile.extension) && (
                        <button
                          type="button"
                          onClick={() => setPreviewOrder(confirmTarget)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Preview</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadDesign(confirmTarget.designFile!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Unduh</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Total Biaya yang Ditetapkan (Rp)
                </label>
                <input
                  type="number"
                  min="0"
                  value={confirmTotal}
                  onChange={(e) => setConfirmTotal(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono font-bold focus:outline-hidden focus:border-blue-600"
                />
                <span className="text-[11px] text-blue-700 font-mono mt-1 block">
                  Nilai tagihan: {formatRupiah(confirmTotal)}
                </span>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Target Selesai (Deadline)
                </label>
                <input
                  type="date"
                  value={confirmDeadline}
                  onChange={(e) => setConfirmDeadline(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan untuk Produksi / Pelanggan
                </label>
                <textarea
                  rows={2}
                  value={confirmNotes}
                  onChange={(e) => setConfirmNotes(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600 resize-none"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer"
                >
                  Konfirmasi &amp; Masuk Produksi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Form Tambah / Edit Pesanan */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-xl border border-slate-200 overflow-hidden my-6 text-slate-900">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50">
              <h3 className="text-sm font-bold text-slate-900">
                {editingPesanan ? `Edit Pesanan #${editingPesanan.id}` : 'Tambah Pesanan Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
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

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nomor Pesanan
                  </label>
                  <input
                    type="text"
                    disabled
                    value={editingPesanan ? editingPesanan.id : nextId}
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono text-blue-700 font-bold cursor-not-allowed"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tanggal Pesanan
                  </label>
                  <input
                    type="date"
                    value={tanggalPesanan}
                    onChange={(e) => setTanggalPesanan(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Pelanggan <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={pelangganId}
                    onChange={(e) => setPelangganId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    {pelanggan.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nama} ({p.id} - {p.noHp})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Produk / Layanan <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={produkId}
                    onChange={(e) => handleProductChange(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    {produk.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.nama} ({formatRupiah(pr.harga)} / {pr.satuan})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Ukuran / Dimensi
                  </label>
                  <input
                    type="text"
                    placeholder="2 x 1 m, A4, Box"
                    value={ukuran}
                    onChange={(e) => setUkuran(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Jumlah <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={jumlah}
                    onChange={(e) => setJumlah(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Harga Satuan (Rp) <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={hargaSatuan}
                    onChange={(e) => setHargaSatuan(Math.max(0, parseInt(e.target.value, 10) || 0))}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                  />
                </div>
              </div>

              {/* Total Calculation Display */}
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between gap-4">
                <div>
                  <span className="font-bold text-blue-900 block">Total Biaya Pesanan</span>
                  <span className="text-[11px] text-slate-600 font-mono">
                    {jumlah} &times; {formatRupiah(hargaSatuan)}
                  </span>
                  <label className="flex items-center gap-1.5 mt-1 text-[11px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isCustomTotal}
                      onChange={(e) => {
                        setIsCustomTotal(e.target.checked);
                        if (e.target.checked && customTotal === 0) {
                          setCustomTotal(jumlah * hargaSatuan);
                        }
                      }}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span>Sesuaikan total harga manual</span>
                  </label>
                </div>
                <div className="text-right">
                  {isCustomTotal ? (
                    <input
                      type="number"
                      min="0"
                      value={customTotal}
                      onChange={(e) => setCustomTotal(Number(e.target.value) || 0)}
                      className="w-36 px-2.5 py-1.5 bg-white border border-blue-300 rounded-lg text-right font-mono font-bold text-blue-900"
                    />
                  ) : (
                    <span className="font-mono text-base font-extrabold text-blue-900 tabular-nums">
                      {formatRupiah(calculatedTotal)}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Deadline <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Status Pesanan
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as StatusPesanan)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                  >
                    <option value="Menunggu Konfirmasi">Menunggu Konfirmasi</option>
                    <option value="Baru">Baru</option>
                    <option value="Diproses">Diproses</option>
                    <option value="Dalam Produksi">Dalam Produksi</option>
                    <option value="Selesai">Selesai</option>
                    <option value="Diambil">Diambil</option>
                    <option value="Dibatalkan">Dibatalkan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Detail / Spesifikasi Pesanan
                </label>
                <input
                  type="text"
                  placeholder="Bahan, warna, laminasi, finishing..."
                  value={spesifikasi}
                  onChange={(e) => setSpesifikasi(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Catatan Pengerjaan
                </label>
                <textarea
                  rows={2}
                  placeholder="Instruksi tambahan..."
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-hidden focus:border-blue-600 resize-none"
                />
              </div>

              {!editingPesanan && (
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      Pembayaran Awal (DP / Lunas)
                    </span>
                    <span className="text-[11px] text-slate-500">Opsional</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Nominal Diterima (Rp)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max={calculatedTotal}
                        placeholder="0"
                        value={dpAmount || ''}
                        onChange={(e) => setDpAmount(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600 mb-1">
                        Metode Pembayaran
                      </label>
                      <select
                        value={metodeBayar}
                        onChange={(e) =>
                          setMetodeBayar(e.target.value as 'Cash' | 'Transfer' | 'QRIS')
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-900"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Transfer">Transfer Bank</option>
                        <option value="QRIS">QRIS</option>
                      </select>
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-600 flex justify-between pt-1 font-mono">
                    <span>Sisa Pembayaran:</span>
                    <span className="font-bold text-slate-900">
                      {formatRupiah(Math.max(0, calculatedTotal - (dpAmount || 0)))}
                    </span>
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs cursor-pointer"
                >
                  {editingPesanan ? 'Simpan Perubahan' : 'Simpan Pesanan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Pesanan */}
      {isDetailModalOpen && selectedPesanan && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden text-slate-900 my-6">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-blue-900 text-white">
              <div>
                <h3 className="text-sm font-bold">Rincian Pesanan #{selectedPesanan.id}</h3>
                <p className="text-[11px] text-blue-200">
                  {selectedPesanan.sumberOrder === 'Customer Online'
                    ? 'Pemesanan Online Customer'
                    : 'Input Admin Toko'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-1 text-blue-200 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[11px]">Nama Pemesan</span>
                  <span className="font-bold text-slate-900 text-sm">
                    {selectedPesanan.namaPelanggan}
                  </span>
                  {selectedPesanan.noHpPelanggan && (
                    <span className="font-mono text-slate-600 block text-[11px]">
                      {selectedPesanan.noHpPelanggan}
                    </span>
                  )}
                  {selectedPesanan.alamatPelanggan && (
                    <span className="text-slate-500 block text-[11px] mt-0.5">
                      {selectedPesanan.alamatPelanggan}
                    </span>
                  )}
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block text-[11px]">Status Pesanan</span>
                  <span
                    className={`inline-block mt-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                      getStatusPesananStyle(selectedPesanan.status).bg
                    }`}
                  >
                    {selectedPesanan.status}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-start gap-3">
                  <span className="text-slate-500 shrink-0">Produk / Layanan</span>
                  <div className="text-right">
                    <span className="font-bold text-slate-900">{selectedPesanan.namaProduk}</span>
                    {selectedPesanan.isCustomProduk && (
                      <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-semibold">
                        Lain-lain
                      </span>
                    )}
                  </div>
                </div>
                {selectedPesanan.isCustomProduk && selectedPesanan.customProdukDeskripsi && (
                  <div className="p-2.5 bg-indigo-50/60 border border-indigo-100 rounded-lg text-slate-700">
                    <span className="text-[10px] font-semibold text-indigo-700 block mb-0.5">
                      Deskripsi Produk Khusus
                    </span>
                    <p>{selectedPesanan.customProdukDeskripsi}</p>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Ukuran / Dimensi</span>
                  <span className="text-slate-800 font-mono">{selectedPesanan.ukuran || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Jumlah</span>
                  <span className="font-mono text-slate-900 font-bold">{selectedPesanan.jumlah}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Harga Satuan</span>
                  <span className="font-mono text-slate-700">
                    {formatRupiah(selectedPesanan.hargaSatuan)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 font-bold text-sm">
                  <span className="text-slate-900">Total Tagihan</span>
                  <span className="font-mono text-blue-900">
                    {formatRupiah(selectedPesanan.totalHarga)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200 font-mono">
                <div>
                  <span className="text-slate-500 block text-[10px] font-sans">Tanggal Order</span>
                  <span className="text-slate-800">
                    {formatTanggal(selectedPesanan.tanggalPesanan)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] font-sans">Target Selesai</span>
                  <span className="font-bold text-blue-700">
                    {formatTanggal(selectedPesanan.deadline)}
                  </span>
                </div>
              </div>

              {/* Status Kepemilikan Desain & File Desain */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 font-semibold">Status Kepemilikan Desain</span>
                  {selectedPesanan.statusDesain === 'Butuh Bantuan Desain' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                      <Palette className="w-3 h-3" />
                      Butuh Bantuan Desain
                    </span>
                  ) : selectedPesanan.statusDesain === 'Sudah Memiliki Desain' ||
                    selectedPesanan.designFile ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold">
                      <FileText className="w-3 h-3" />
                      Sudah Memiliki Desain
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-500">Order Langsung di Toko</span>
                  )}
                </div>

                {selectedPesanan.designFile ? (
                  <div className="p-3 bg-white rounded-lg border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 truncate">
                        {selectedPesanan.designFile.fileName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {selectedPesanan.designFile.extension.toUpperCase()} &bull;{' '}
                        {formatFileSize(selectedPesanan.designFile.fileSize)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {isPreviewSupported(selectedPesanan.designFile.extension) && (
                        <button
                          type="button"
                          onClick={() => setPreviewOrder(selectedPesanan)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Preview</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDownloadDesign(selectedPesanan.designFile!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh File</span>
                      </button>
                    </div>
                  </div>
                ) : selectedPesanan.statusDesain === 'Sudah Memiliki Desain' ? (
                  <p className="text-[11px] text-slate-500">
                    Pelanggan memilih sudah memiliki desain, namun tidak mengunggah file saat pemesanan.
                  </p>
                ) : selectedPesanan.statusDesain === 'Butuh Bantuan Desain' ? (
                  <p className="text-[11px] text-amber-800">
                    Pelanggan membutuhkan bantuan tim desain. Lihat konsep desain pada bagian catatan.
                  </p>
                ) : null}
              </div>

              {(selectedPesanan.spesifikasi || selectedPesanan.catatan) && (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                  {selectedPesanan.spesifikasi && (
                    <div>
                      <span className="text-slate-500 block text-[10px]">Spesifikasi</span>
                      <p className="text-slate-800 font-medium">{selectedPesanan.spesifikasi}</p>
                    </div>
                  )}
                  {selectedPesanan.catatan && (
                    <div>
                      <span className="text-slate-500 block text-[10px]">Catatan / Konsep Desain</span>
                      <p className="text-slate-700">{selectedPesanan.catatan}</p>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  {selectedPesanan.status === 'Menunggu Konfirmasi' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        handleOpenConfirmModal(selectedPesanan);
                      }}
                      className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Konfirmasi</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setIsDetailModalOpen(false);
                      onOpenNota(selectedPesanan);
                    }}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Cetak Nota</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDetailModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
