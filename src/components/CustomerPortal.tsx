import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Printer,
  ShoppingBag,
  Search,
  CheckCircle2,
  Clock,
  ArrowRight,
  Phone,
  MapPin,
  Package,
  FileText,
  LogIn,
  Menu,
  X,
  Check,
  AlertCircle,
  Upload,
  Trash2,
  RefreshCw,
  Palette,
} from 'lucide-react';
import { CustomerTab, DesignFileMeta, Pembayaran, Pesanan, Produk, StatusDesain } from '../types';
import { formatRupiah, formatTanggal, getStatusPesananStyle, getStatusPembayaranStyle } from '../utils/formatters';
import {
  formatFileSize,
  isImageExtension,
  uploadDesignFileToServer,
  validateDesignFile,
} from '../utils/designStorage';
import heroStudioImg from '../assets/images/hero_print_studio_1796263356105.jpg';

export const CUSTOM_PRODUCT_OPTION = '__LAIN_LAIN__';

export interface CustomerOrderInput {
  namaPelanggan: string;
  noHp: string;
  alamat?: string;
  produkId: string;
  isCustomProduk?: boolean;
  customProdukNama?: string;
  customProdukDeskripsi?: string;
  ukuran: string;
  jumlah: number;
  spesifikasi: string;
  catatan: string;
  deadline: string;
  statusDesain: StatusDesain;
  designFile?: DesignFileMeta;
}

interface CustomerPortalProps {
  produk: Produk[];
  pesanan: Pesanan[];
  pembayaran: Pembayaran[];
  customerSession: { noHp: string; orderIds: string[] };
  isLookingUp?: boolean;
  onSubmitCustomerOrder: (input: CustomerOrderInput) => Promise<Pesanan>;
  onUpdateCustomerLookupPhone: (noHp: string) => void;
  onRefreshCustomerOrders?: () => void;
  onClearCustomerSession: () => void;
  onOpenStaffLogin: () => void;
  onNotify?: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  produk,
  pesanan,
  pembayaran,
  customerSession,
  isLookingUp = false,
  onSubmitCustomerOrder,
  onUpdateCustomerLookupPhone,
  onRefreshCustomerOrders,
  onClearCustomerSession,
  onOpenStaffLogin,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<CustomerTab>('beranda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Produk search & filter
  const [searchProduk, setSearchProduk] = useState('');
  const [filterKategori, setFilterKategori] = useState('Semua');

  // Order form state
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [noHp, setNoHp] = useState(customerSession.noHp || '');
  const [alamat, setAlamat] = useState('');
  const [selectedProdukId, setSelectedProdukId] = useState(produk[0]?.id || '');
  const [ukuran, setUkuran] = useState('Standar');
  const [jumlah, setJumlah] = useState<number>(1);
  const [spesifikasi, setSpesifikasi] = useState('');
  const [catatan, setCatatan] = useState('');
  const [deadline, setDeadline] = useState(() =>
    new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [formError, setFormError] = useState('');
  const [lastCreatedOrder, setLastCreatedOrder] = useState<Pesanan | null>(null);

  // Custom "Lain-lain" product fields
  const [customProdukNama, setCustomProdukNama] = useState('');
  const [customProdukDeskripsi, setCustomProdukDeskripsi] = useState('');
  const [customSpesifikasiUkuran, setCustomSpesifikasiUkuran] = useState('');

  // Design status & upload states
  const [statusDesain, setStatusDesain] = useState<StatusDesain>('Sudah Memiliki Desain');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFileExt, setSelectedFileExt] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Status lookup state (enforces customer privacy)
  const [lookupPhoneInput, setLookupPhoneInput] = useState(customerSession.noHp || '');
  const [lookupOrderIdInput, setLookupOrderIdInput] = useState('');

  // Sync default selected product when catalog finishes loading from server
  useEffect(() => {
    if (!selectedProdukId && produk.length > 0) {
      setSelectedProdukId(produk[0].id);
    }
  }, [produk, selectedProdukId]);

  // Manage object URL lifecycle for image preview
  useEffect(() => {
    if (!selectedFile || !isImageExtension(selectedFileExt)) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile, selectedFileExt]);

  const isCustomProduct = selectedProdukId === CUSTOM_PRODUCT_OPTION;

  // Categories
  const categories = useMemo(() => {
    const cats = Array.from(new Set(produk.map((p) => p.kategori)));
    return ['Semua', ...cats];
  }, [produk]);

  // Filtered products
  const filteredProduk = useMemo(() => {
    return produk.filter((p) => {
      const matchQuery =
        p.nama.toLowerCase().includes(searchProduk.toLowerCase()) ||
        (p.deskripsi && p.deskripsi.toLowerCase().includes(searchProduk.toLowerCase())) ||
        p.kategori.toLowerCase().includes(searchProduk.toLowerCase());
      const matchCat = filterKategori === 'Semua' || p.kategori === filterKategori;
      return matchQuery && matchCat;
    });
  }, [produk, searchProduk, filterKategori]);

  const selectedProductObj = useMemo(
    () => (isCustomProduct ? null : produk.find((p) => p.id === selectedProdukId) || produk[0]),
    [produk, selectedProdukId, isCustomProduct]
  );

  const estimatedTotal = useMemo(() => {
    if (isCustomProduct || !selectedProductObj) return 0;
    return Math.max(0, jumlah * selectedProductObj.harga);
  }, [selectedProductObj, jumlah, isCustomProduct]);

  // Normalize phone digits for comparison
  const normalizePhone = (phone: string) => phone.replace(/\D/g, '');

  // Strictly scoped customer orders
  const customerOrders = useMemo(() => {
    const activePhone = normalizePhone(customerSession.noHp || '');
    const sessionIds = new Set(customerSession.orderIds || []);

    if (!activePhone && sessionIds.size === 0) return [];

    return pesanan
      .filter((order) => {
        const orderPhone = normalizePhone(order.noHpPelanggan || '');
        if (activePhone.length >= 8) {
          return orderPhone === activePhone;
        }
        return sessionIds.has(order.id);
      })
      .slice()
      .reverse();
  }, [pesanan, customerSession]);

  const handleSelectServiceToOrder = (prod: Produk) => {
    setSelectedProdukId(prod.id);
    if (prod.nama === 'Banner') {
      setUkuran('2 x 1 meter');
      setJumlah(1);
    } else if (prod.nama === 'Brosur') {
      setUkuran('A5 (14.8 x 21 cm)');
      setJumlah(100);
    } else if (prod.nama === 'Kartu Nama') {
      setUkuran('9 x 5.5 cm');
      setJumlah(1);
    } else {
      setUkuran('Standar');
      setJumlah(1);
    }
    setLastCreatedOrder(null);
    setFormError('');
    setActiveTab('pesan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePickDesignFile = (file: File | undefined | null) => {
    if (!file) return;
    setUploadError('');

    const check = validateDesignFile(file);
    if (!check.valid) {
      const errMsg = check.error || 'File desain tidak valid.';
      setUploadError(errMsg);
      onNotify?.(errMsg, 'error');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setSelectedFile(file);
    setSelectedFileExt(check.extension);
    onNotify?.(`File desain "${file.name}" (${formatFileSize(file.size)}) berhasil dipilih.`, 'success');
  };

  const handleRemoveDesignFile = () => {
    setSelectedFile(null);
    setSelectedFileExt('');
    setUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    handlePickDesignFile(droppedFile);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!namaPelanggan.trim()) {
      setFormError('Nama lengkap Anda wajib diisi.');
      return;
    }
    const cleanPhone = normalizePhone(noHp);
    if (!cleanPhone || cleanPhone.length < 9) {
      setFormError('Masukkan nomor WhatsApp yang valid (minimal 9 digit).');
      return;
    }
    if (!selectedProdukId) {
      setFormError('Silakan pilih jenis layanan atau produk.');
      return;
    }
    if (isCustomProduct) {
      if (!customProdukNama.trim()) {
        setFormError('Nama produk atau jenis cetakan wajib diisi saat memilih "Lain-lain".');
        return;
      }
      if (!customProdukDeskripsi.trim()) {
        setFormError('Deskripsi produk wajib diisi saat memilih "Lain-lain".');
        return;
      }
      if (!customSpesifikasiUkuran.trim()) {
        setFormError('Spesifikasi atau ukuran yang diinginkan wajib diisi saat memilih "Lain-lain".');
        return;
      }
    }
    if (jumlah < 1) {
      setFormError('Jumlah pesanan minimal 1.');
      return;
    }
    if (!deadline) {
      setFormError('Target tanggal dibutuhkan wajib diisi.');
      return;
    }

    setIsSubmitting(true);
    try {
      let designMeta: DesignFileMeta | undefined;
      if (statusDesain === 'Sudah Memiliki Desain' && selectedFile) {
        designMeta = await uploadDesignFileToServer(selectedFile);
      }

      const created = await onSubmitCustomerOrder({
        namaPelanggan: namaPelanggan.trim(),
        noHp: noHp.trim(),
        alamat: alamat.trim(),
        produkId: selectedProdukId,
        isCustomProduk: isCustomProduct,
        customProdukNama: isCustomProduct ? customProdukNama.trim() : undefined,
        customProdukDeskripsi: isCustomProduct ? customProdukDeskripsi.trim() : undefined,
        ukuran: isCustomProduct
          ? customSpesifikasiUkuran.trim()
          : ukuran.trim() || 'Standar',
        jumlah: Number(jumlah),
        spesifikasi: isCustomProduct
          ? customSpesifikasiUkuran.trim()
          : spesifikasi.trim(),
        catatan: catatan.trim(),
        deadline,
        statusDesain,
        designFile: designMeta,
      });

      setLastCreatedOrder(created);
      setLookupPhoneInput(noHp.trim());
      setCustomProdukNama('');
      setCustomProdukDeskripsi('');
      setCustomSpesifikasiUkuran('');
      setSpesifikasi('');
      setCatatan('');
      handleRemoveDesignFile();
    } catch (err) {
      const errMsg =
        err instanceof Error
          ? err.message
          : 'Gagal mengirim pesanan ke server. Silakan coba kembali.';
      setFormError(errMsg);
      onNotify?.(errMsg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizePhone(lookupPhoneInput);
    if (cleaned.length < 8) {
      onNotify?.('Masukkan nomor WhatsApp minimal 8 digit untuk melacak pesanan.', 'info');
      return;
    }

    onUpdateCustomerLookupPhone(lookupPhoneInput.trim());
  };

  // Status step helper for visual order tracking
  const getOrderStepIndex = (status: string): number => {
    switch (status) {
      case 'Menunggu Konfirmasi':
      case 'Baru':
        return 1;
      case 'Diproses':
        return 2;
      case 'Dalam Produksi':
        return 3;
      case 'Selesai':
        return 4;
      case 'Diambil':
        return 5;
      default:
        return 0;
    }
  };

  const navItems: { id: CustomerTab; label: string }[] = [
    { id: 'beranda', label: 'Beranda' },
    { id: 'produk', label: 'Produk & Layanan' },
    { id: 'pesan', label: 'Form Pesanan' },
    { id: 'status', label: 'Status Pesanan' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Bar (3-zone contract) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('beranda')}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-blue-900 text-white flex items-center justify-center font-extrabold text-sm">
              K
            </div>
            <span className="text-base font-extrabold tracking-tight text-slate-900">
              KANAN COPYING &amp; PRINTING
            </span>
          </button>

          {/* Zone 2: 4 Single-Line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'status') {
                    onRefreshCustomerOrders?.();
                  }
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                  activeTab === item.id
                    ? 'text-blue-700 border-blue-600 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action (Login Staf) + Mobile Menu Button */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onOpenStaffLogin}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login Admin</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (item.id === 'status') {
                    onRefreshCustomerOrders?.();
                  }
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === item.id
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenStaffLogin();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-900 rounded-lg"
              >
                <LogIn className="w-4 h-4" />
                <span>Login Admin</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {/* ======================== TAB 1: BERANDA ======================== */}
        {activeTab === 'beranda' && (
          <div className="space-y-16 pb-16">
            {/* Hero Section */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
                  <div className="text-xs font-semibold text-blue-700 tracking-wide">
                    KANAN COPYING &amp; PRINTING · Jl. Raya Kampus No. 12B
                  </div>
                  <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-slate-900 tracking-tight leading-tight text-balance">
                    Solusi Cetak &amp; Fotokopi Cepat, Rapi, dan Terpercaya.
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    Pesan kebutuhan cetak banner, brosur, kartu nama, stiker, undangan, hingga jilid dokumen langsung dari website tanpa harus antre di tempat. Pantau status pesanan Anda secara langsung hingga siap diambil.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('pesan')}
                      className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition-colors cursor-pointer"
                    >
                      <span>Pesan Sekarang</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('produk')}
                      className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                    >
                      <span>Lihat Produk &amp; Layanan</span>
                    </button>
                  </div>

                  {/* Quick contact metadata */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-blue-600" />
                      0812-9988-7766
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Senin – Sabtu, 08.00 – 20.00 WIB
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-blue-600" />
                      Area Kampus &amp; Pusat Kota
                    </span>
                  </div>
                </div>

                {/* Right Hero Studio Image with Fallback */}
                <div className="lg:col-span-6">
                  <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-blue-50 via-slate-100 to-blue-100 shadow-sm">
                    <img
                      src={heroStudioImg}
                      alt="Studio percetakan modern KANAN COPYING & PRINTING dengan hasil cetak berkualitas"
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Popular Services Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Layanan Percetakan Tersedia
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Pilih layanan cetak atau fotokopi sesuai kebutuhan Anda dengan tarif transparan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('produk')}
                  className="text-sm font-semibold text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Lihat Semua Layanan ({produk.length})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {produk.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="text-xs font-medium text-blue-700 mb-1.5">
                        {item.kategori} · per {item.satuan}
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{item.nama}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {item.deskripsi || `Layanan ${item.nama.toLowerCase()} profesional dengan hasil cetak rapi dan presisi.`}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] text-slate-500 block">Tarif mulai</span>
                        <span className="text-base font-bold text-slate-900 font-mono tabular-nums">
                          {formatRupiah(item.harga)}
                        </span>
                        <span className="text-xs text-slate-500"> / {item.satuan}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectServiceToOrder(item)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Pesan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Simple 3-Step Order Flow */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
                <div className="max-w-xl mb-6">
                  <h2 className="text-xl font-bold text-slate-900">
                    Cara Memesan Secara Online
                  </h2>
                  <p className="text-sm text-slate-600 mt-1">
                    Alur pemesanan ringkas dari pengisian formulir hingga cetakan siap diambil.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-blue-700 font-mono">01. Pilih &amp; Isi Formulir</div>
                    <h3 className="text-sm font-bold text-slate-900">Tentukan Layanan &amp; Spesifikasi</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Pilih produk cetak, tentukan jumlah dan ukuran, lalu lengkapi nama dan nomor WhatsApp aktif Anda.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-blue-700 font-mono">02. Konfirmasi Admin</div>
                    <h3 className="text-sm font-bold text-slate-900">Pemeriksaan Detail &amp; Biaya</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Admin kami memeriksa pesanan Anda, mengonfirmasi total biaya, lalu meneruskan order ke tim produksi.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-blue-700 font-mono">03. Pantau &amp; Ambil</div>
                    <h3 className="text-sm font-bold text-slate-900">Cek Status Secara Real-Time</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Pantau perkembangan status dari Diproses, Dalam Produksi, Selesai, hingga siap diambil di toko.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ======================== TAB 2: PRODUK & LAYANAN ======================== */}
        {activeTab === 'produk' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                  Katalog Produk &amp; Layanan Cetak
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Daftar lengkap produk percetakan, digital printing, dan jasa finishing di KANAN COPYING &amp; PRINTING.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('pesan')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors cursor-pointer self-start md:self-auto"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Isi Formulir Pesanan</span>
              </button>
            </div>

            {/* Search & Category Filter */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchProduk}
                  onChange={(e) => setSearchProduk(e.target.value)}
                  placeholder="Cari banner, brosur, stiker, jilid..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:bg-white transition-colors"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterKategori(cat)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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

            {/* Product Grid */}
            {filteredProduk.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                <p className="text-sm text-slate-500">
                  Tidak ditemukan layanan yang sesuai dengan pencarian Anda.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProduk.map((item) => (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                        <span className="font-semibold text-blue-700">{item.kategori}</span>
                        <span className="font-mono">{item.id}</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900">{item.nama}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                        {item.deskripsi || `Layanan cetak ${item.nama} berkualitas dengan hasil tajam dan pengerjaan tepat waktu.`}
                      </p>
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <span className="text-[11px] text-slate-500 block">Harga Satuan</span>
                        <span className="text-base font-bold text-blue-900 font-mono tabular-nums">
                          {formatRupiah(item.harga)}
                        </span>
                        <span className="text-xs text-slate-500"> / {item.satuan}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectServiceToOrder(item)}
                        className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Pilih Layanan
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB 3: FORMULIR PEMESANAN ======================== */}
        {activeTab === 'pesan' && (
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Formulir Pemesanan Online
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Lengkapi rincian pesanan cetak Anda di bawah ini. Pesanan akan langsung diterima oleh Admin kami untuk dikonfirmasi.
              </p>
            </div>

            {lastCreatedOrder ? (
              <div className="bg-white border border-emerald-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">
                      Pesanan Berhasil Dikirim!
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      Terima kasih <span className="font-semibold text-slate-900">{lastCreatedOrder.namaPelanggan}</span>. Pesanan Anda telah masuk ke sistem KANAN COPYING &amp; PRINTING dengan status <span className="font-semibold text-amber-700">Menunggu Konfirmasi</span>.
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-xs text-slate-500 block">Nomor Pesanan</span>
                    <span className="font-mono font-bold text-blue-700 text-base">{lastCreatedOrder.id}</span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Produk &amp; Jumlah</span>
                    <span className="font-semibold text-slate-900">
                      {lastCreatedOrder.isCustomProduk
                        ? `${lastCreatedOrder.customProdukNama} (Lain-lain)`
                        : lastCreatedOrder.namaProduk}{' '}
                      &times; {lastCreatedOrder.jumlah}
                    </span>
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Desain</span>
                    <span className="font-medium text-slate-800 block">
                      {lastCreatedOrder.statusDesain || 'Sudah Memiliki Desain'}
                    </span>
                    {lastCreatedOrder.designFile && (
                      <span className="text-xs text-blue-700 font-mono truncate block">
                        {lastCreatedOrder.designFile.fileName}
                      </span>
                    )}
                  </div>
                  <div>
                    <span className="text-xs text-slate-500 block">Estimasi Biaya</span>
                    <span className="font-mono font-bold text-slate-900 tabular-nums">
                      {lastCreatedOrder.isCustomProduk && lastCreatedOrder.totalHarga === 0
                        ? 'Menunggu Penawaran Admin'
                        : formatRupiah(lastCreatedOrder.totalHarga)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLastCreatedOrder(null);
                      setActiveTab('status');
                      onRefreshCustomerOrders?.();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors cursor-pointer"
                  >
                    <span>Lihat Status Pesanan Saya</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLastCreatedOrder(null)}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer"
                  >
                    Buat Pesanan Lain
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitOrder}
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs space-y-6"
              >
                {formError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* 1. Identitas Pelanggan */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                    1. Informasi Pemesan
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Pelanggan <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={namaPelanggan}
                        onChange={(e) => setNamaPelanggan(e.target.value)}
                        placeholder="Contoh: Andi Wijaya"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nomor WhatsApp <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="tel"
                        value={noHp}
                        onChange={(e) => setNoHp(e.target.value)}
                        placeholder="Contoh: 081234567890"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 font-mono placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Alamat atau Informasi Tambahan (Opsional)
                    </label>
                    <input
                      type="text"
                      value={alamat}
                      onChange={(e) => setAlamat(e.target.value)}
                      placeholder="Contoh: Jl. Merdeka No. 10 atau Ambil di toko"
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                    />
                  </div>
                </div>

                {/* 2. Detail Layanan */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                    2. Rincian Produk &amp; Spesifikasi
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Jenis Layanan / Produk <span className="text-rose-600">*</span>
                      </label>
                      <select
                        value={selectedProdukId}
                        onChange={(e) => setSelectedProdukId(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                      >
                        {produk.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.nama} — {formatRupiah(pr.harga)} / {pr.satuan}
                          </option>
                        ))}
                        <option value={CUSTOM_PRODUCT_OPTION}>
                          Lain-lain (Produk / Cetakan Khusus)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Jumlah Pesanan ({isCustomProduct ? 'pcs/unit' : selectedProductObj?.satuan || 'pcs'}) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={jumlah}
                        onChange={(e) => setJumlah(Math.max(1, parseInt(e.target.value, 10) || 1))}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 font-mono focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                      />
                    </div>
                  </div>

                  {/* Additional Required Fields for "Lain-lain" */}
                  {isCustomProduct ? (
                    <div className="p-4 sm:p-5 rounded-xl bg-blue-50/50 border border-blue-200 space-y-4">
                      <div className="text-xs font-semibold text-blue-900">
                        Rincian Produk Khusus (&ldquo;Lain-lain&rdquo;)
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Nama Produk / Jenis Cetakan <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="text"
                            value={customProdukNama}
                            onChange={(e) => setCustomProdukNama(e.target.value)}
                            placeholder="Contoh: Nota NCR 2 Rangkap, Map Perusahaan, Kaos Sablon"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Target Tanggal Dibutuhkan <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="date"
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 font-mono focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Deskripsi Produk <span className="text-rose-600">*</span>
                        </label>
                        <textarea
                          rows={2}
                          value={customProdukDeskripsi}
                          onChange={(e) => setCustomProdukDeskripsi(e.target.value)}
                          placeholder="Jelaskan jenis produk atau bahan yang Anda maksud (misal: Buku nota cetak 1 warna berlubang perforasi, map folder kantong dalam, dll)"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Spesifikasi atau Ukuran yang Diinginkan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          type="text"
                          value={customSpesifikasiUkuran}
                          onChange={(e) => setCustomSpesifikasiUkuran(e.target.value)}
                          placeholder="Contoh: Ukuran F4 / 21 x 33 cm, Art Carton 310gsm, laminasi glossy"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Ukuran / Dimensi
                          </label>
                          <input
                            type="text"
                            value={ukuran}
                            onChange={(e) => setUkuran(e.target.value)}
                            placeholder="Contoh: 2 x 1 meter, A4, A5"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Target Tanggal Dibutuhkan <span className="text-rose-600">*</span>
                          </label>
                          <input
                            type="date"
                            value={deadline}
                            onChange={(e) => setDeadline(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 font-mono focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          Detail / Spesifikasi Pesanan
                        </label>
                        <input
                          type="text"
                          value={spesifikasi}
                          onChange={(e) => setSpesifikasi(e.target.value)}
                          placeholder="Contoh: Bahan Art Paper 150gsm, cetak 2 sisi, laminasi doff, ring mata ayam"
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15"
                        />
                      </div>
                    </>
                  )}
                </div>

                {/* 3. Pilihan Status Desain & Upload Desain */}
                <div className="space-y-4">
                  <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                    3. Kesiapan Desain Cetakan
                  </h2>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-2">
                      Apakah Anda sudah memiliki desain? <span className="text-rose-600">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setStatusDesain('Sudah Memiliki Desain')}
                        className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                          statusDesain === 'Sudah Memiliki Desain'
                            ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600/20'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                            statusDesain === 'Sudah Memiliki Desain'
                              ? 'border-blue-600 bg-blue-600'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {statusDesain === 'Sudah Memiliki Desain' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <div>
                          <span className="text-xs font-bold block">
                            Ya, saya sudah memiliki desain.
                          </span>
                          <span className="text-[11px] text-slate-500 mt-0.5 block">
                            Unggah file siap cetak (PDF, JPG, PNG, AI, PSD, CDR).
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStatusDesain('Butuh Bantuan Desain');
                          setUploadError('');
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all flex items-start gap-3 cursor-pointer ${
                          statusDesain === 'Butuh Bantuan Desain'
                            ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600/20'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded-full border mt-0.5 flex items-center justify-center shrink-0 ${
                            statusDesain === 'Butuh Bantuan Desain'
                              ? 'border-blue-600 bg-blue-600'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {statusDesain === 'Butuh Bantuan Desain' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </div>
                        <div>
                          <span className="text-xs font-bold block">
                            Belum, saya membutuhkan bantuan desain.
                          </span>
                          <span className="text-[11px] text-slate-500 mt-0.5 block">
                            Jelaskan konsep atau permintaan desain di kolom catatan.
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Upload Desain (Opsional) - tampil saat "Ya, saya sudah memiliki desain." */}
                  {statusDesain === 'Sudah Memiliki Desain' ? (
                    <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900">
                          Upload Desain (Opsional)
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                          Jika Anda sudah memiliki desain sendiri, silakan unggah file desain agar kami dapat langsung memproses pencetakan sesuai desain yang diberikan.
                        </p>
                      </div>

                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png,.ai,.psd,.cdr"
                        onChange={(e) => handlePickDesignFile(e.target.files?.[0])}
                        className="hidden"
                      />

                      {uploadError && (
                        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{uploadError}</span>
                        </div>
                      )}

                      {!selectedFile ? (
                        <div
                          onDragOver={handleDragOver}
                          onDragLeave={handleDragLeave}
                          onDrop={handleDrop}
                          className={`border-2 border-dashed rounded-xl p-6 text-center transition-colors ${
                            isDragging
                              ? 'border-blue-600 bg-blue-50/70'
                              : 'border-slate-300 bg-white hover:border-blue-400'
                          }`}
                        >
                          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                            <Upload className="w-5 h-5" />
                          </div>
                          <p className="text-xs font-semibold text-slate-800">
                            Tarik dan letakkan file desain Anda di sini
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Format yang diperbolehkan: PDF, JPG/JPEG, PNG, AI, PSD, CDR &bull; Maksimal 20 MB
                          </p>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>Pilih File Desain</span>
                          </button>
                        </div>
                      ) : (
                        <div className="bg-white border border-blue-200 rounded-xl p-4 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-mono font-bold text-[11px] uppercase shrink-0">
                                .{selectedFileExt}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {selectedFile.name}
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono">
                                  {formatFileSize(selectedFile.size)} &bull; Siap dikirim
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>Ganti File</span>
                              </button>
                              <button
                                type="button"
                                onClick={handleRemoveDesignFile}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          </div>

                          {previewUrl && (
                            <div className="pt-3 border-t border-slate-100">
                              <span className="text-[11px] font-semibold text-slate-500 block mb-2">
                                Preview Gambar Desain:
                              </span>
                              <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 p-2 flex justify-center">
                                <img
                                  src={previewUrl}
                                  alt="Preview desain yang diunggah"
                                  className="max-h-56 w-auto object-contain rounded"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
                      <Palette className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <div>
                        <span className="font-bold block">Permintaan Bantuan Desain</span>
                        <span className="text-slate-700">
                          Silakan jelaskan konsep, warna, teks, atau referensi desain yang Anda inginkan pada kolom catatan di bawah ini.
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Catatan Tambahan / Konsep Desain */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      {statusDesain === 'Butuh Bantuan Desain'
                        ? 'Catatan Konsep / Permintaan Desain (Disarankan diisi)'
                        : 'Catatan Tambahan'}
                    </label>
                    <textarea
                      rows={3}
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder={
                        statusDesain === 'Butuh Bantuan Desain'
                          ? 'Jelaskan konsep desain, tulisan yang ingin dimuat, nuansa warna, atau referensi desain yang diinginkan...'
                          : 'Tulis instruksi warna, link file alternatif (Google Drive/Canva), atau permintaan khusus lainnya...'
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-hidden focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15 resize-none"
                    />
                  </div>
                </div>

                {/* Estimasi Biaya Strip */}
                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold text-blue-900 block">
                      Estimasi Total Biaya
                    </span>
                    <span className="text-xs text-slate-600">
                      {isCustomProduct
                        ? 'Produk khusus ("Lain-lain"): biaya akan ditentukan & dikonfirmasi oleh Admin sesuai spesifikasi.'
                        : `${jumlah} ${selectedProductObj?.satuan || 'pcs'} × ${formatRupiah(selectedProductObj?.harga || 0)} (Admin dapat menyesuaikan setelah cek spesifikasi)`}
                    </span>
                  </div>
                  <span className="text-lg sm:text-xl font-extrabold font-mono text-blue-900 tabular-nums whitespace-nowrap">
                    {isCustomProduct ? 'Menunggu Penawaran' : formatRupiah(estimatedTotal)}
                  </span>
                </div>

                {/* Submit */}
                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('produk')}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    Kembali
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl shadow-sm transition-colors cursor-pointer"
                  >
                    <span>{isSubmitting ? 'Mengirim Pesanan...' : 'Kirim Pesanan'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* ======================== TAB 4: STATUS PESANAN ======================== */}
        {activeTab === 'status' && (
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Lacak Status Pesanan Anda
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Masukkan nomor WhatsApp Anda untuk melihat daftar pesanan milik Anda sendiri beserta perkembangan produksinya.
              </p>
            </div>

            {/* Verification / Phone Filter Bar */}
            <form
              onSubmit={handleLookupSubmit}
              className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-end gap-3"
            >
              <div className="flex-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nomor WhatsApp Pemesan
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={lookupPhoneInput}
                    onChange={(e) => setLookupPhoneInput(e.target.value)}
                    placeholder="Masukkan nomor WhatsApp Anda (misal: 081234567890)"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="sm:w-48">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Filter No. Order (Opsional)
                </label>
                <input
                  type="text"
                  value={lookupOrderIdInput}
                  onChange={(e) => setLookupOrderIdInput(e.target.value)}
                  placeholder="Contoh: ORD005"
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-mono focus:outline-hidden focus:border-blue-600 focus:bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={isLookingUp}
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  {isLookingUp ? 'Memuat...' : 'Cari Pesanan Saya'}
                </button>
                {(customerSession.noHp || customerSession.orderIds.length > 0) && (
                  <>
                    <button
                      type="button"
                      onClick={() => onRefreshCustomerOrders?.()}
                      disabled={isLookingUp}
                      className="p-2.5 text-slate-600 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                      title="Segarkan status terbaru dari server"
                    >
                      <RefreshCw className={`w-4 h-4 ${isLookingUp ? 'animate-spin' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLookupPhoneInput('');
                        setLookupOrderIdInput('');
                        onClearCustomerSession();
                      }}
                      className="px-3 py-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      title="Ganti akun nomor WhatsApp"
                    >
                      Reset
                    </button>
                  </>
                )}
              </div>
            </form>

            {/* Privacy Notice & Results */}
            {customerOrders.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <Package className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  {customerSession.noHp
                    ? 'Belum Ada Pesanan untuk Nomor Ini'
                    : 'Masukkan Nomor WhatsApp Anda'}
                </h3>
                <p className="text-sm text-slate-600 max-w-md mx-auto">
                  {customerSession.noHp
                    ? `Tidak ditemukan pesanan terdaftar dengan nomor ${customerSession.noHp}. Pastikan nomor sama dengan yang Anda isi saat memesan.`
                    : 'Demi menjaga privasi pelanggan, Anda hanya dapat melihat pesanan yang terhubung dengan nomor WhatsApp atau sesi pemesanan Anda.'}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('pesan')}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg cursor-pointer"
                  >
                    <span>Buat Pesanan Baru</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {customerOrders
                  .filter((ord) =>
                    lookupOrderIdInput.trim()
                      ? ord.id.toLowerCase().includes(lookupOrderIdInput.trim().toLowerCase())
                      : true
                  )
                  .map((order) => {
                    const statusStyle = getStatusPesananStyle(order.status);
                    const linkedPay = pembayaran.find((p) => p.nomorPesanan === order.id);
                    const payStyle = getStatusPembayaranStyle(linkedPay?.statusPembayaran || 'Belum Lunas');
                    const stepIdx = getOrderStepIndex(order.status);
                    const steps = [
                      { label: 'Menunggu Konfirmasi', idx: 1 },
                      { label: 'Diproses', idx: 2 },
                      { label: 'Dalam Produksi', idx: 3 },
                      { label: 'Selesai', idx: 4 },
                      { label: 'Diambil', idx: 5 },
                    ];

                    return (
                      <div
                        key={order.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 shadow-xs space-y-5"
                      >
                        {/* Top Header */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                          <div>
                            <div className="flex flex-wrap items-center gap-2.5">
                              <span className="font-mono font-bold text-base text-blue-900">
                                {order.id}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold ${statusStyle.bg}`}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${statusStyle.dot}`} />
                                {order.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 mt-1">
                              Tanggal Pesan: <span className="font-medium text-slate-700">{formatTanggal(order.tanggalPesanan)}</span>
                              {' · '}
                              Estimasi Selesai: <span className="font-medium text-slate-700">{formatTanggal(order.deadline)}</span>
                            </p>
                          </div>

                          <div className="sm:text-right">
                            <span className="text-xs text-slate-500 block">Total Biaya</span>
                            <span className="text-lg font-extrabold font-mono text-slate-900 tabular-nums">
                              {order.isCustomProduk && order.totalHarga === 0 && order.status === 'Menunggu Konfirmasi'
                                ? 'Menunggu Konfirmasi'
                                : formatRupiah(order.totalHarga)}
                            </span>
                          </div>
                        </div>

                        {/* Order Details */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                          <div>
                            <span className="text-xs text-slate-500 block">Layanan &amp; Jumlah</span>
                            <p className="font-semibold text-slate-900 mt-0.5">
                              {order.isCustomProduk
                                ? `${order.customProdukNama || order.namaProduk} (Lain-lain)`
                                : order.namaProduk}{' '}
                              &times; {order.jumlah}
                            </p>
                            <p className="text-xs text-slate-600">Ukuran: {order.ukuran || 'Standar'}</p>
                            {order.customProdukDeskripsi && (
                              <p className="text-xs text-slate-500 mt-0.5">{order.customProdukDeskripsi}</p>
                            )}
                          </div>

                          <div>
                            <span className="text-xs text-slate-500 block">Spesifikasi &amp; Desain</span>
                            <p className="text-xs text-slate-700 mt-0.5">
                              {order.spesifikasi || order.catatan || 'Tidak ada catatan khusus'}
                            </p>
                            {order.statusDesain && (
                              <p className="text-xs text-blue-700 font-medium mt-1">
                                Desain: {order.statusDesain}
                                {order.designFile ? ` (${order.designFile.fileName})` : ''}
                              </p>
                            )}
                          </div>

                          <div>
                            <span className="text-xs text-slate-500 block">Pembayaran</span>
                            <div className="mt-1 flex items-center gap-2">
                              <span className={`px-2.5 py-0.5 rounded-md text-xs font-semibold ${payStyle.bg}`}>
                                {linkedPay?.statusPembayaran || 'Belum Lunas'}
                              </span>
                              {linkedPay && linkedPay.sisaPembayaran > 0 && (
                                <span className="text-xs text-slate-600 font-mono tabular-nums">
                                  Sisa: {formatRupiah(linkedPay.sisaPembayaran)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Visual Stepper Progress */}
                        {order.status !== 'Dibatalkan' ? (
                          <div className="pt-3 border-t border-slate-100">
                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                              {steps.map((st) => {
                                const isDone = stepIdx >= st.idx;
                                const isCurrent = stepIdx === st.idx;
                                return (
                                  <div
                                    key={st.idx}
                                    className={`p-2.5 rounded-lg border text-xs transition-colors ${
                                      isCurrent
                                        ? 'bg-blue-50 border-blue-300 text-blue-900 font-bold'
                                        : isDone
                                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800 font-semibold'
                                        : 'bg-slate-50 border-slate-200 text-slate-400'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <Check
                                        className={`w-3.5 h-3.5 shrink-0 ${
                                          isDone ? 'opacity-100' : 'opacity-25'
                                        }`}
                                      />
                                      <span className="truncate">{st.label}</span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                            Pesanan ini telah dibatalkan. Silakan hubungi admin KANAN COPYING &amp; PRINTING jika ada pertanyaan.
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 px-4 sm:px-6 lg:px-8 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
          <p>
            &copy; 2026 <span className="font-bold text-slate-800">KANAN COPYING &amp; PRINTING</span>. Layanan Percetakan &amp; Fotokopi Profesional.
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('produk')}
              className="hover:text-blue-700 cursor-pointer"
            >
              Layanan
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('status');
                onRefreshCustomerOrders?.();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-blue-700 cursor-pointer"
            >
              Cek Status Pesanan
            </button>
            <button
              type="button"
              onClick={onOpenStaffLogin}
              className="font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
            >
              Login Admin
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
