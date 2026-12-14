import {
  BarChart3,
  Check,
  CreditCard,
  Eye,
  FileText,
  Layers,
  Loader2,
  LogOut,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import { api, formatBytes, formatDateTime, formatRupiah } from '../lib/api';
import type {
  Pelanggan,
  PesananDetail,
  ProdukJasa,
  ReportSummary,
  StaffUser,
  StatusPesanan,
  StatusProduksi,
  UserRole,
} from '../types/printing';
import { FilePreviewModal } from './FilePreviewModal';
import {
  OrderStatusText,
  PaymentStatusText,
  ProductionStatusText,
  VerificationStatusText,
} from './StatusText';

type StaffTab =
  | 'dashboard'
  | 'pesanan'
  | 'produksi'
  | 'pembayaran'
  | 'desain'
  | 'produk'
  | 'pelanggan'
  | 'laporan'
  | 'akun';

interface StaffPortalProps {
  authToken: string | null;
  currentUser: StaffUser | null;
  onAuthenticated: (token: string, user: StaffUser) => void;
  onLogout: () => void;
  onBackToSite: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onCatalogUpdated: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  kasir: 'Kasir & Layanan',
  produksi: 'Bagian Produksi',
};

const ROLE_ALLOWED_TABS: Record<UserRole, StaffTab[]> = {
  admin: ['dashboard', 'pesanan', 'produksi', 'pembayaran', 'desain', 'produk', 'pelanggan', 'laporan', 'akun'],
  kasir: ['dashboard', 'pesanan', 'pembayaran', 'desain', 'pelanggan', 'laporan'],
  produksi: ['dashboard', 'produksi', 'pesanan', 'desain', 'laporan'],
};

export function StaffPortal({
  authToken,
  currentUser,
  onAuthenticated,
  onLogout,
  onBackToSite,
  onNotify,
  onCatalogUpdated,
}: StaffPortalProps) {
  // Auth gate states
  const [checkingSetup, setCheckingSetup] = useState(true);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [setupNama, setSetupNama] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<StaffTab>('dashboard');
  const [loadingData, setLoadingData] = useState(false);
  const [orders, setOrders] = useState<PesananDetail[]>([]);
  const [products, setProducts] = useState<ProdukJasa[]>([]);
  const [customers, setCustomers] = useState<Pelanggan[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [summary, setSummary] = useState<ReportSummary | null>(null);

  // Filters
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('Semua');

  // Modals
  const [selectedOrder, setSelectedOrder] = useState<PesananDetail | null>(null);
  const [prodStatusInput, setProdStatusInput] = useState<StatusProduksi>('Antrian');
  const [prodNotesInput, setProdNotesInput] = useState('');
  const [orderStatusInput, setOrderStatusInput] = useState<StatusPesanan>('Baru');
  const [directPayAmount, setDirectPayAmount] = useState<number>(0);
  const [directPayJenis, setDirectPayJenis] = useState<'DP' | 'Pelunasan'>('Pelunasan');
  const [directPayMetode, setDirectPayMetode] = useState<'Tunai di Toko' | 'Transfer Bank' | 'QRIS'>('Tunai di Toko');
  const [savingAction, setSavingAction] = useState(false);

  // Product modal
  const [editingProduct, setEditingProduct] = useState<Partial<ProdukJasa> | null>(null);
  const [savingProduct, setSavingProduct] = useState(false);

  // New user form
  const [newUserNama, setNewUserNama] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('kasir');
  const [creatingUser, setCreatingUser] = useState(false);

  // File preview
  const [previewData, setPreviewData] = useState<{
    title: string;
    blobUrl: string | null;
    mimeType: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getAuthStatus()
      .then((res) => {
        if (active) setNeedsSetup(res.needs_setup);
      })
      .catch(() => {
        if (active) setNeedsSetup(false);
      })
      .finally(() => {
        if (active) setCheckingSetup(false);
      });
    return () => {
      active = false;
    };
  }, [authToken]);

  const loadWorkspaceData = useCallback(async () => {
    if (!authToken || !currentUser) return;
    setLoadingData(true);
    try {
      const tasks: Promise<void>[] = [
        api.getOrders(authToken).then((r) => setOrders(r.orders)),
        api.getReportSummary(authToken).then((r) => setSummary(r)),
      ];

      if (currentUser.role === 'admin') {
        tasks.push(
          api.getProducts(true, authToken).then((r) => setProducts(r.products)),
          api.getCustomers(authToken).then((r) => setCustomers(r.customers)),
          api.getUsers(authToken).then((r) => setStaffUsers(r.users))
        );
      } else if (currentUser.role === 'kasir') {
        tasks.push(api.getCustomers(authToken).then((r) => setCustomers(r.customers)));
      }

      await Promise.all(tasks);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat data operasional.');
    } finally {
      setLoadingData(false);
    }
  }, [authToken, currentUser, onNotify]);

  useEffect(() => {
    if (authToken && currentUser) {
      const allowed = ROLE_ALLOWED_TABS[currentUser.role];
      if (!allowed.includes(activeTab)) {
        setActiveTab(allowed[0]);
      }
      loadWorkspaceData();
    }
  }, [authToken, currentUser, loadWorkspaceData, activeTab]);

  const handleClaimAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await api.claimInitialAdmin({
        nama: setupNama.trim(),
        email: loginEmail.trim(),
        password: loginPassword,
      });
      setNeedsSetup(false);
      onAuthenticated(res.token, res.user);
      onNotify('success', 'Akun administrator utama berhasil diaktivasi.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Gagal mengaktivasi akun admin.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const res = await api.login({
        email: loginEmail.trim(),
        password: loginPassword,
      });
      onAuthenticated(res.token, res.user);
      onNotify('success', `Selamat datang, ${res.user.nama}.`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Login gagal.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const openOrderModal = (order: PesananDetail) => {
    setSelectedOrder(order);
    setOrderStatusInput(order.status_pesanan);
    setProdStatusInput(order.produksi.status_produksi);
    setProdNotesInput(order.produksi.catatan_produksi || '');
    const verifiedPaid = order.pembayaran
      .filter((p) => p.status_verifikasi === 'Terverifikasi')
      .reduce((acc, p) => acc + p.jumlah, 0);
    setDirectPayAmount(Math.max(0, order.total_harga - verifiedPaid) || order.total_harga);
  };

  const syncUpdatedOrder = (updated: PesananDetail) => {
    setSelectedOrder(updated);
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (authToken) {
      api.getReportSummary(authToken).then(setSummary).catch(() => {});
    }
  };

  const handleUpdateOrderStatus = async () => {
    if (!authToken || !selectedOrder) return;
    setSavingAction(true);
    try {
      const res = await api.updateOrderStatus(selectedOrder.id, orderStatusInput, authToken);
      syncUpdatedOrder(res.order);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah status pesanan.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleUpdateProduction = async () => {
    if (!authToken || !selectedOrder) return;
    setSavingAction(true);
    try {
      const res = await api.updateProduction(
        selectedOrder.id,
        { status_produksi: prodStatusInput, catatan_produksi: prodNotesInput },
        authToken
      );
      syncUpdatedOrder(res.order);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memperbarui status produksi.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleVerifyPayment = async (paymentId: number, decision: 'Terverifikasi' | 'Ditolak') => {
    if (!authToken) return;
    setSavingAction(true);
    try {
      const res = await api.verifyPayment(
        paymentId,
        {
          status_verifikasi: decision,
          catatan_verifikasi:
            decision === 'Terverifikasi' ? 'Terverifikasi oleh staf toko' : 'Bukti tidak valid / nominal tidak sesuai',
        },
        authToken
      );
      if (res.order) {
        syncUpdatedOrder(res.order);
      } else {
        await loadWorkspaceData();
      }
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleRecordDirectPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !selectedOrder || directPayAmount <= 0) return;
    setSavingAction(true);
    try {
      const res = await api.recordDirectPayment(
        {
          pesanan_id: selectedOrder.id,
          metode: directPayMetode,
          jenis_pembayaran: directPayJenis,
          jumlah: directPayAmount,
        },
        authToken
      );
      syncUpdatedOrder(res.order);
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mencatat pembayaran.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken || !editingProduct) return;
    setSavingProduct(true);
    try {
      if (editingProduct.id) {
        await api.updateProduct(editingProduct.id, editingProduct, authToken);
        onNotify('success', 'Produk berhasil diperbarui.');
      } else {
        await api.createProduct(editingProduct, authToken);
        onNotify('success', 'Produk baru berhasil ditambahkan.');
      }
      setEditingProduct(null);
      await loadWorkspaceData();
      onCatalogUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menyimpan produk.');
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setCreatingUser(true);
    try {
      const res = await api.createUser(
        {
          nama: newUserNama.trim(),
          email: newUserEmail.trim(),
          password: newUserPassword,
          role: newUserRole,
        },
        authToken
      );
      setStaffUsers((prev) => [...prev, res.user]);
      setNewUserNama('');
      setNewUserEmail('');
      setNewUserPassword('');
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menambah pegawai.');
    } finally {
      setCreatingUser(false);
    }
  };

  const handleToggleUserStatus = async (user: StaffUser) => {
    if (!authToken) return;
    try {
      const res = await api.updateUser(user.id, { aktif: !user.aktif }, authToken);
      setStaffUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah status pegawai.');
    }
  };

  const handleChangeUserRole = async (user: StaffUser, role: UserRole) => {
    if (!authToken) return;
    try {
      const res = await api.updateUser(user.id, { role }, authToken);
      setStaffUsers((prev) => prev.map((u) => (u.id === user.id ? res.user : u)));
      onNotify('success', res.message);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal mengubah peran pegawai.');
    }
  };

  const handlePreviewFile = async (type: 'design' | 'payment', fileId: number, title: string) => {
    if (!authToken) return;
    try {
      const res = await api.fetchProtectedFileBlob(type, fileId, { token: authToken });
      setPreviewData({ title, blobUrl: res.url, mimeType: res.mimeType });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal membuka berkas.');
    }
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderStatusFilter !== 'Semua' && o.status_pesanan !== orderStatusFilter) return false;
      if (orderSearch.trim()) {
        const q = orderSearch.toLowerCase();
        return (
          o.kode_pesanan.toLowerCase().includes(q) ||
          o.pelanggan_nama.toLowerCase().includes(q) ||
          o.pelanggan_whatsapp.includes(q) ||
          o.nama_produk.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  const allDesigns = useMemo(() => {
    return orders.flatMap((o) =>
      o.desain.map((d) => ({
        ...d,
        kode_pesanan: o.kode_pesanan,
        pelanggan_nama: o.pelanggan_nama,
        nama_produk: o.nama_produk,
        orderRef: o,
      }))
    );
  }, [orders]);

  const allPayments = useMemo(() => {
    return orders.flatMap((o) =>
      o.pembayaran.map((p) => ({
        ...p,
        kode_pesanan: o.kode_pesanan,
        pelanggan_nama: o.pelanggan_nama,
        total_harga: o.total_harga,
        status_pembayaran: o.status_pembayaran,
        orderRef: o,
      }))
    );
  }, [orders]);

  // AUTH GATE UI
  if (!authToken || !currentUser) {
    return (
      <div className="min-h-[82vh] flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#1D4ED8]">
              Portal Operasional Internal
            </p>
            <h1 className="font-display text-2xl font-bold text-[#141619]">
              {checkingSetup
                ? 'Memeriksa Sistem...'
                : needsSetup
                ? 'Aktivasi Akun Admin Utama'
                : 'Login Staf & Admin Toko'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {needsSetup
                ? 'Belum ada akun staf terdaftar. Daftarkan akun Administrator pertama untuk mengelola toko, pegawai, dan pesanan.'
                : 'Masuk dengan akun admin, kasir, atau operator produksi untuk mengelola operasional KANAN COPYING & PRINTING.'}
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              {authError}
            </div>
          )}

          {checkingSetup ? (
            <div className="py-8 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
            </div>
          ) : needsSetup ? (
            <form onSubmit={handleClaimAdmin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nama Lengkap Admin
                </label>
                <input
                  type="text"
                  required
                  value={setupNama}
                  onChange={(e) => setSetupNama(e.target.value)}
                  placeholder="Contoh: Pemilik Toko"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Admin
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="admin@kananprinting.id"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password (minimal 6 karakter)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {authSubmitting ? 'Menyimpan...' : 'Aktifkan Akun Admin'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email Staf / Admin
                </label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="nama@kananprinting.id"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={authSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
              >
                {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {authSubmitting ? 'Memeriksa...' : 'Masuk ke Dashboard'}
              </button>
            </form>
          )}

          <div className="pt-4 border-t border-slate-100 text-center">
            <button
              type="button"
              onClick={onBackToSite}
              className="text-xs font-medium text-slate-600 hover:text-[#1D4ED8]"
            >
              Kembali ke Halaman Pelanggan
            </button>
          </div>
        </div>
      </div>
    );
  }

  // AUTHENTICATED DASHBOARD UI
  const navItems: Array<{ id: StaffTab; label: string; icon: typeof ShoppingBag }> = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'pesanan', label: 'Pesanan', icon: ShoppingBag },
    { id: 'produksi', label: 'Produksi', icon: Layers },
    { id: 'pembayaran', label: 'Pembayaran', icon: CreditCard },
    { id: 'desain', label: 'File Desain', icon: FileText },
    { id: 'produk', label: 'Produk & Jasa', icon: Package },
    { id: 'pelanggan', label: 'Pelanggan', icon: Users },
    { id: 'laporan', label: 'Laporan', icon: BarChart3 },
    { id: 'akun', label: 'Akun & Hak Akses', icon: Shield },
  ];

  const allowedTabs = ROLE_ALLOWED_TABS[currentUser.role];
  const visibleNav = navItems.filter((item) => allowedTabs.includes(item.id));
  const currentTabLabel = visibleNav.find((n) => n.id === activeTab)?.label || 'Dashboard';

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between lg:block">
          <div>
            <p className="font-display font-bold text-sm text-[#141619] tracking-tight">
              KANAN COPYING &amp; PRINTING
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{ROLE_LABELS[currentUser.role]}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded-lg"
          >
            <LogOut className="w-3.5 h-3.5" />
            Keluar
          </button>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:flex-1" aria-label="Navigasi internal">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1D4ED8] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:block p-4 border-t border-slate-200 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-slate-900 truncate">{currentUser.nama}</p>
            <p className="text-slate-500 truncate">{currentUser.email}</p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onBackToSite}
              className="w-full px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg text-center"
            >
              Lihat Website Publik
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded-lg"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <div className="text-sm text-slate-500">
            <span>Operasional Toko</span>
            <span className="mx-2">/</span>
            <span className="font-semibold text-[#141619]">{currentTabLabel}</span>
          </div>
          <button
            type="button"
            onClick={loadWorkspaceData}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </header>

        <main className="p-6 space-y-6 flex-1 overflow-x-auto">
          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Pesanan Masuk</p>
                  <p className="font-mono text-2xl font-bold text-[#141619] tabular-nums mt-1">
                    {summary?.total_pesanan ?? 0}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Baru: {summary?.pesanan_baru ?? 0} · Diproses: {summary?.pesanan_diproses ?? 0}
                  </p>
                </div>

                {currentUser.role !== 'produksi' && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Pembayaran Terverifikasi</p>
                    <p className="font-mono text-2xl font-bold text-emerald-700 tabular-nums mt-1">
                      {formatRupiah(summary?.total_omzet_terverifikasi ?? 0)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Menunggu verifikasi: {summary?.pembayaran_menunggu_verifikasi ?? 0}
                    </p>
                  </div>
                )}

                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Antrian &amp; Proses Produksi</p>
                  <p className="font-mono text-2xl font-bold text-[#1D4ED8] tabular-nums mt-1">
                    {(summary?.produksi_antrian ?? 0) + (summary?.produksi_dikerjakan ?? 0)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Siap Diambil: {summary?.produksi_siap_diambil ?? 0}
                  </p>
                </div>

                {currentUser.role !== 'produksi' && (
                  <div className="bg-white border border-slate-200 rounded-xl p-5">
                    <p className="text-xs text-slate-500">Tagihan Belum Lunas</p>
                    <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
                      {formatRupiah(summary?.total_tagihan_belum_lunas ?? 0)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Pesanan Selesai: {summary?.pesanan_selesai ?? 0}
                    </p>
                  </div>
                )}
              </div>

              {/* Latest Orders Table */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                  <h2 className="font-display font-semibold text-base text-[#141619]">
                    Pesanan Terbaru dari Pelanggan
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('pesanan')}
                    className="text-xs font-medium text-[#1D4ED8] hover:underline"
                  >
                    Lihat Semua Pesanan
                  </button>
                </div>

                {orders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Belum ada pesanan masuk. Pesanan yang dikirim pelanggan melalui website akan muncul otomatis di sini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-medium">Kode</th>
                          <th className="py-3 px-4 font-medium">Pelanggan</th>
                          <th className="py-3 px-4 font-medium">Produk</th>
                          <th className="py-3 px-4 font-medium text-right">Total</th>
                          <th className="py-3 px-4 font-medium">Pesanan</th>
                          <th className="py-3 px-4 font-medium">Produksi</th>
                          {currentUser.role !== 'produksi' && (
                            <th className="py-3 px-4 font-medium">Pembayaran</th>
                          )}
                          <th className="py-3 px-4 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {orders.slice(0, 8).map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs font-semibold text-slate-900">
                              {o.kode_pesanan}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{o.pelanggan_nama}</p>
                              <p className="font-mono text-xs text-slate-500">{o.pelanggan_whatsapp}</p>
                            </td>
                            <td className="py-3 px-4 text-slate-700">
                              {o.nama_produk} ({o.jumlah} {o.satuan})
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                              {formatRupiah(o.total_harga)}
                            </td>
                            <td className="py-3 px-4">
                              <OrderStatusText status={o.status_pesanan} />
                            </td>
                            <td className="py-3 px-4">
                              <ProductionStatusText status={o.produksi.status_produksi} />
                            </td>
                            {currentUser.role !== 'produksi' && (
                              <td className="py-3 px-4">
                                <PaymentStatusText status={o.status_pembayaran} />
                              </td>
                            )}
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openOrderModal(o)}
                                className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md whitespace-nowrap"
                              >
                                Kelola
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PESANAN */}
          {activeTab === 'pesanan' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['Semua', 'Baru', 'Diproses', 'Selesai', 'Dibatalkan'].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setOrderStatusFilter(st)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        orderStatusFilter === st
                          ? 'bg-[#141619] text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Cari kode, nama, WA..."
                    className="pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg bg-white w-full sm:w-64"
                  />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {filteredOrders.length === 0 ? (
                  <div className="p-10 text-center text-sm text-slate-500">
                    Tidak ada pesanan yang cocok dengan filter saat ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-medium">Kode &amp; Tanggal</th>
                          <th className="py-3 px-4 font-medium">Pelanggan</th>
                          <th className="py-3 px-4 font-medium">Layanan &amp; Spesifikasi</th>
                          <th className="py-3 px-4 font-medium text-right">Total</th>
                          <th className="py-3 px-4 font-medium">Pesanan</th>
                          <th className="py-3 px-4 font-medium">Produksi</th>
                          <th className="py-3 px-4 font-medium">Pembayaran</th>
                          <th className="py-3 px-4 font-medium text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredOrders.map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4">
                              <p className="font-mono text-xs font-semibold text-slate-900">
                                {o.kode_pesanan}
                              </p>
                              <p className="text-xs text-slate-500">{formatDateTime(o.created_at)}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{o.pelanggan_nama}</p>
                              <p className="font-mono text-xs text-slate-500">{o.pelanggan_whatsapp}</p>
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">
                                {o.nama_produk} ({o.jumlah} {o.satuan})
                              </p>
                              <p className="text-xs text-slate-500">
                                {o.ukuran} · {o.bahan} · {o.finishing}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                              {formatRupiah(o.total_harga)}
                            </td>
                            <td className="py-3 px-4">
                              <OrderStatusText status={o.status_pesanan} />
                            </td>
                            <td className="py-3 px-4">
                              <ProductionStatusText status={o.produksi.status_produksi} />
                            </td>
                            <td className="py-3 px-4">
                              <PaymentStatusText status={o.status_pembayaran} />
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openOrderModal(o)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
                              >
                                Detail &amp; Proses
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: PRODUKSI */}
          {activeTab === 'produksi' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Antrian &amp; Progres Produksi
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Perbarui tahapan pengerjaan cetak. Perubahan status produksi tidak mengubah status pembayaran pesanan.
                </p>
              </div>
              {orders.filter((o) => o.status_pesanan !== 'Dibatalkan').length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Belum ada pekerjaan produksi dalam antrian.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Kode</th>
                        <th className="py-3 px-4 font-medium">Produk &amp; Jumlah</th>
                        <th className="py-3 px-4 font-medium">Spesifikasi Cetak</th>
                        <th className="py-3 px-4 font-medium">Desain</th>
                        <th className="py-3 px-4 font-medium">Tahap Produksi</th>
                        <th className="py-3 px-4 font-medium">Operator &amp; Catatan</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {orders
                        .filter((o) => o.status_pesanan !== 'Dibatalkan')
                        .map((o) => (
                          <tr key={o.id} className="hover:bg-slate-50/70">
                            <td className="py-3 px-4 font-mono text-xs font-semibold">
                              {o.kode_pesanan}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-900">{o.nama_produk}</p>
                              <p className="font-mono text-xs text-slate-500 tabular-nums">
                                {o.jumlah} {o.satuan}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-700">
                              {o.ukuran} · {o.bahan} · {o.jenis_cetakan} · {o.finishing}
                            </td>
                            <td className="py-3 px-4 text-xs">
                              {o.desain.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePreviewFile('design', o.desain[0].id, o.desain[0].nama_file_asli)
                                  }
                                  className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  {o.desain.length} file
                                </button>
                              ) : (
                                <span className="text-slate-400">Tanpa file</span>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <ProductionStatusText status={o.produksi.status_produksi} />
                            </td>
                            <td className="py-3 px-4 text-xs text-slate-600">
                              <p className="font-medium text-slate-800">
                                {o.produksi.operator_nama || 'Belum ditugaskan'}
                              </p>
                              <p className="truncate max-w-xs">{o.produksi.catatan_produksi || '—'}</p>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => openOrderModal(o)}
                                className="px-3 py-1.5 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md whitespace-nowrap"
                              >
                                Perbarui Produksi
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: PEMBAYARAN */}
          {activeTab === 'pembayaran' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Verifikasi &amp; Riwayat Pembayaran
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Periksa bukti transfer pelanggan dan verifikasi nominal agar status pembayaran pesanan diperbarui otomatis.
                </p>
              </div>
              {allPayments.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Belum ada transaksi atau bukti pembayaran yang diunggah.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Pesanan</th>
                        <th className="py-3 px-4 font-medium">Metode &amp; Jenis</th>
                        <th className="py-3 px-4 font-medium text-right">Nominal</th>
                        <th className="py-3 px-4 font-medium">Bukti</th>
                        <th className="py-3 px-4 font-medium">Status Verifikasi</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allPayments.map((pay) => (
                        <tr key={pay.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-mono text-xs font-semibold text-slate-900">
                              {pay.kode_pesanan}
                            </p>
                            <p className="text-xs text-slate-500">{pay.pelanggan_nama}</p>
                          </td>
                          <td className="py-3 px-4 text-xs">
                            <p className="font-medium text-slate-900">
                              {pay.jenis_pembayaran} · {pay.metode}
                            </p>
                            <p className="text-slate-500">Pengirim: {pay.nama_pengirim || '—'}</p>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                            {formatRupiah(pay.jumlah)}
                          </td>
                          <td className="py-3 px-4 text-xs">
                            {pay.has_bukti ? (
                              <button
                                type="button"
                                onClick={() =>
                                  handlePreviewFile('payment', pay.id, `bukti_${pay.kode_pesanan}_${pay.id}`)
                                }
                                className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                Lihat Bukti
                              </button>
                            ) : (
                              <span className="text-slate-400">Tanpa lampiran</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <VerificationStatusText status={pay.status_verifikasi} />
                          </td>
                          <td className="py-3 px-4 text-right">
                            {pay.status_verifikasi === 'Menunggu' ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={savingAction}
                                  onClick={() => handleVerifyPayment(pay.id, 'Terverifikasi')}
                                  className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded"
                                >
                                  Verifikasi
                                </button>
                                <button
                                  type="button"
                                  disabled={savingAction}
                                  onClick={() => handleVerifyPayment(pay.id, 'Ditolak')}
                                  className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded"
                                >
                                  Tolak
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openOrderModal(pay.orderRef)}
                                className="text-xs font-medium text-slate-600 hover:text-[#1D4ED8]"
                              >
                                Detail Pesanan
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: FILE DESAIN */}
          {activeTab === 'desain' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Arsip File Desain Pelanggan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Seluruh berkas desain tersimpan di direktori terproteksi dan hanya dapat diakses staf berwenang.
                </p>
              </div>
              {allDesigns.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Belum ada file desain yang diunggah oleh pelanggan.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama Berkas</th>
                        <th className="py-3 px-4 font-medium">Pesanan</th>
                        <th className="py-3 px-4 font-medium">Pelanggan</th>
                        <th className="py-3 px-4 font-medium">Ukuran</th>
                        <th className="py-3 px-4 font-medium">Diunggah</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {allDesigns.map((d) => (
                        <tr key={d.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {d.nama_file_asli}
                          </td>
                          <td className="py-3 px-4 font-mono text-xs">{d.kode_pesanan}</td>
                          <td className="py-3 px-4 text-xs text-slate-700">{d.pelanggan_nama}</td>
                          <td className="py-3 px-4 font-mono text-xs tabular-nums text-slate-600">
                            {formatBytes(d.ukuran_bytes)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500">
                            {formatDateTime(d.uploaded_at)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handlePreviewFile('design', d.id, d.nama_file_asli)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Buka / Unduh
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: PRODUK & JASA (ADMIN ONLY) */}
          {activeTab === 'produk' && currentUser.role === 'admin' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display font-semibold text-base text-[#141619]">
                    Kelola Katalog Produk &amp; Jasa
                  </h2>
                  <p className="text-xs text-slate-500">
                    Perubahan harga dan layanan langsung tampil di halaman pelanggan.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setEditingProduct({
                      nama: '',
                      kategori: 'Dokumen & Skripsi',
                      deskripsi: '',
                      satuan: 'lembar',
                      harga_dasar: 1000,
                      estimasi_pengerjaan: '1 hari kerja',
                      butuh_desain: true,
                      opsi_ukuran: ['A4', 'F4'],
                      opsi_bahan: ['HVS 80gsm'],
                      opsi_finishing: ['Tanpa Finishing'],
                      gambar_url: '/src/assets/images/product_document_printing_1795478651322.jpg',
                      aktif: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Tambah Produk
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Produk / Jasa</th>
                        <th className="py-3 px-4 font-medium">Kategori</th>
                        <th className="py-3 px-4 font-medium text-right">Harga Dasar</th>
                        <th className="py-3 px-4 font-medium">Estimasi</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{p.nama}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{p.kategori}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {formatRupiah(p.harga_dasar)} / {p.satuan}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600">
                            {p.estimasi_pengerjaan}
                          </td>
                          <td className="py-3 px-4 text-xs font-medium">
                            <span className={p.aktif ? 'text-emerald-700' : 'text-slate-400'}>
                              {p.aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => setEditingProduct(p)}
                              className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded-md"
                            >
                              Ubah
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: PELANGGAN */}
          {activeTab === 'pelanggan' && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Data Pelanggan
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Tercatat otomatis dari formulir pemesanan online tanpa registrasi.
                </p>
              </div>
              {customers.length === 0 ? (
                <div className="p-10 text-center text-sm text-slate-500">
                  Belum ada data pelanggan tercatat.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama Pelanggan</th>
                        <th className="py-3 px-4 font-medium">Nomor WhatsApp</th>
                        <th className="py-3 px-4 font-medium text-right">Jumlah Pesanan</th>
                        <th className="py-3 px-4 font-medium text-right">Total Nilai Transaksi</th>
                        <th className="py-3 px-4 font-medium">Terdaftar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customers.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4 font-medium text-slate-900">{c.nama}</td>
                          <td className="py-3 px-4 font-mono text-xs text-slate-700">
                            {c.no_whatsapp}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums">
                            {c.total_pesanan ?? 0}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                            {formatRupiah(c.total_belanja ?? 0)}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-500">
                            {formatDateTime(c.created_at)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB: LAPORAN */}
          {activeTab === 'laporan' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Rekapitulasi Pesanan per Kategori Layanan
                </h2>
                {!summary || summary.ringkasan_kategori.length === 0 ? (
                  <p className="text-sm text-slate-500">
                    Belum ada transaksi untuk ditampilkan pada laporan kategori.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                        <tr>
                          <th className="py-3 px-4 font-medium">Kategori Layanan</th>
                          <th className="py-3 px-4 font-medium text-right">Jumlah Pesanan</th>
                          <th className="py-3 px-4 font-medium text-right">Total Nilai Pesanan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {summary.ringkasan_kategori.map((row) => (
                          <tr key={row.kategori}>
                            <td className="py-3 px-4 font-medium text-slate-900">{row.kategori}</td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums">
                              {row.jumlah_pesanan}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                              {formatRupiah(row.total_nilai)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: AKUN & HAK AKSES (ADMIN ONLY) */}
          {activeTab === 'akun' && currentUser.role === 'admin' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display font-semibold text-base text-[#141619]">
                  Tambah Akun Pegawai Baru
                </h2>
                <form onSubmit={handleCreateUser} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nama</label>
                    <input
                      type="text"
                      required
                      value={newUserNama}
                      onChange={(e) => setNewUserNama(e.target.value)}
                      placeholder="Nama pegawai"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      required
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      placeholder="pegawai@kananprinting.id"
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Password Awal (min 6 karakter)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newUserPassword}
                      onChange={(e) => setNewUserPassword(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Hak Akses / Peran
                    </label>
                    <select
                      value={newUserRole}
                      onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="kasir">Kasir &amp; Layanan (Pesanan &amp; Pembayaran)</option>
                      <option value="produksi">Bagian Produksi (Antrian &amp; Cetak)</option>
                      <option value="admin">Administrator (Akses Penuh)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    disabled={creatingUser}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-lg"
                  >
                    {creatingUser && <Loader2 className="w-4 h-4 animate-spin" />}
                    Tambah Pegawai
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h2 className="font-display font-semibold text-base text-[#141619]">
                    Daftar Akun Admin &amp; Pegawai
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                      <tr>
                        <th className="py-3 px-4 font-medium">Nama &amp; Email</th>
                        <th className="py-3 px-4 font-medium">Peran</th>
                        <th className="py-3 px-4 font-medium">Status</th>
                        <th className="py-3 px-4 font-medium text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staffUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-4">
                            <p className="font-medium text-slate-900">{u.nama}</p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={u.role}
                              disabled={u.id === currentUser.id}
                              onChange={(e) => handleChangeUserRole(u, e.target.value as UserRole)}
                              className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white disabled:opacity-60"
                            >
                              <option value="admin">Admin</option>
                              <option value="kasir">Kasir</option>
                              <option value="produksi">Produksi</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-xs font-medium">
                            <span className={u.aktif ? 'text-emerald-700' : 'text-red-700'}>
                              {u.aktif ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {u.id !== currentUser.id ? (
                              <button
                                type="button"
                                onClick={() => handleToggleUserStatus(u)}
                                className="px-3 py-1 text-xs font-medium text-slate-700 border border-slate-300 hover:bg-slate-50 rounded"
                              >
                                {u.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                              </button>
                            ) : (
                              <span className="text-xs text-slate-400">Akun Anda</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ORDER INSPECTOR MODAL */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`Detail Pesanan ${selectedOrder.kode_pesanan}`}
        >
          <div className="bg-[#FAF9F6] border border-slate-200 rounded-xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">
                  {selectedOrder.pelanggan_nama} · {selectedOrder.pelanggan_whatsapp}
                </p>
                <h3 className="font-display text-lg font-bold text-[#141619] font-mono">
                  {selectedOrder.kode_pesanan}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Order Summary & Files */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-[#141619]">Detail Pekerjaan Cetak</h4>
                  <dl className="grid grid-cols-2 gap-y-2 text-xs">
                    <dt className="text-slate-500">Produk</dt>
                    <dd className="font-medium text-slate-900">{selectedOrder.nama_produk}</dd>
                    <dt className="text-slate-500">Jumlah</dt>
                    <dd className="font-mono">
                      {selectedOrder.jumlah} {selectedOrder.satuan}
                    </dd>
                    <dt className="text-slate-500">Ukuran</dt>
                    <dd>{selectedOrder.ukuran}</dd>
                    <dt className="text-slate-500">Bahan</dt>
                    <dd>{selectedOrder.bahan}</dd>
                    <dt className="text-slate-500">Cetakan</dt>
                    <dd>{selectedOrder.jenis_cetakan}</dd>
                    <dt className="text-slate-500">Finishing</dt>
                    <dd>{selectedOrder.finishing}</dd>
                    <dt className="text-slate-500">Catatan</dt>
                    <dd>{selectedOrder.catatan || '—'}</dd>
                    <dt className="text-slate-500">Total Tagihan</dt>
                    <dd className="font-mono font-bold text-[#1D4ED8] tabular-nums">
                      {formatRupiah(selectedOrder.total_harga)}
                    </dd>
                  </dl>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h4 className="text-sm font-semibold text-[#141619]">File Desain Pelanggan</h4>
                  {selectedOrder.desain.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      Pelanggan tidak mengunggah file desain.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {selectedOrder.desain.map((d) => (
                        <li
                          key={d.id}
                          className="flex items-center justify-between gap-2 p-2.5 rounded border border-slate-200 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium truncate">{d.nama_file_asli}</p>
                            <p className="text-slate-500 font-mono">{formatBytes(d.ukuran_bytes)}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handlePreviewFile('design', d.id, d.nama_file_asli)}
                            className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] hover:bg-blue-50 rounded shrink-0"
                          >
                            Buka File
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Status Controls Based on Role */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Admin & Kasir: Order Status */}
                {(currentUser.role === 'admin' || currentUser.role === 'kasir') && (
                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-[#141619]">Status Pesanan</h4>
                      <OrderStatusText status={selectedOrder.status_pesanan} />
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={orderStatusInput}
                        onChange={(e) => setOrderStatusInput(e.target.value as StatusPesanan)}
                        className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Baru">Baru</option>
                        <option value="Diproses">Diproses</option>
                        <option value="Selesai">Selesai</option>
                        <option value="Dibatalkan">Dibatalkan</option>
                      </select>
                      <button
                        type="button"
                        disabled={savingAction}
                        onClick={handleUpdateOrderStatus}
                        className="px-4 py-2 text-xs font-medium text-white bg-[#141619] hover:bg-slate-800 rounded-lg whitespace-nowrap"
                      >
                        Simpan
                      </button>
                    </div>
                  </div>
                )}

                {/* Admin & Produksi: Production Status */}
                {(currentUser.role === 'admin' || currentUser.role === 'produksi') && (
                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold text-[#141619]">Status Produksi</h4>
                      <ProductionStatusText status={selectedOrder.produksi.status_produksi} />
                    </div>
                    <select
                      value={prodStatusInput}
                      onChange={(e) => setProdStatusInput(e.target.value as StatusProduksi)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Antrian">Antrian</option>
                      <option value="Sedang Dikerjakan">Sedang Dikerjakan</option>
                      <option value="Finishing">Finishing</option>
                      <option value="Siap Diambil">Siap Diambil</option>
                    </select>
                    <textarea
                      rows={2}
                      value={prodNotesInput}
                      onChange={(e) => setProdNotesInput(e.target.value)}
                      placeholder="Catatan proses produksi (contoh: Sedang cetak di mesin A3+)"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={savingAction}
                      onClick={handleUpdateProduction}
                      className="w-full px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
                    >
                      Perbarui Progres Produksi
                    </button>
                  </div>
                )}
              </div>

              {/* Admin & Kasir: Payment Verification & Direct Cash Record */}
              {(currentUser.role === 'admin' || currentUser.role === 'kasir') && (
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#141619]">
                      Kelola &amp; Verifikasi Pembayaran
                    </h4>
                    <PaymentStatusText status={selectedOrder.status_pembayaran} />
                  </div>

                  {selectedOrder.pembayaran.length > 0 && (
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                      {selectedOrder.pembayaran.map((pay) => (
                        <div
                          key={pay.id}
                          className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-900">
                              {pay.jenis_pembayaran} · {pay.metode} ·{' '}
                              <span className="font-mono">{formatRupiah(pay.jumlah)}</span>
                            </p>
                            <p className="text-slate-500">
                              Pengirim: {pay.nama_pengirim || '—'} · Status:{' '}
                              <VerificationStatusText status={pay.status_verifikasi} />
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {pay.has_bukti && (
                              <button
                                type="button"
                                onClick={() =>
                                  handlePreviewFile(
                                    'payment',
                                    pay.id,
                                    `bukti_${selectedOrder.kode_pesanan}_${pay.id}`
                                  )
                                }
                                className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] border border-blue-200 rounded hover:bg-blue-50"
                              >
                                Lihat Bukti
                              </button>
                            )}
                            {pay.status_verifikasi === 'Menunggu' && (
                              <>
                                <button
                                  type="button"
                                  disabled={savingAction}
                                  onClick={() => handleVerifyPayment(pay.id, 'Terverifikasi')}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded"
                                >
                                  <Check className="w-3 h-3" />
                                  Setujui
                                </button>
                                <button
                                  type="button"
                                  disabled={savingAction}
                                  onClick={() => handleVerifyPayment(pay.id, 'Ditolak')}
                                  className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 hover:bg-red-50 rounded"
                                >
                                  Tolak
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {selectedOrder.status_pembayaran !== 'Lunas' && (
                    <form
                      onSubmit={handleRecordDirectPayment}
                      className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                    >
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Metode
                        </label>
                        <select
                          value={directPayMetode}
                          onChange={(e) =>
                            setDirectPayMetode(
                              e.target.value as 'Tunai di Toko' | 'Transfer Bank' | 'QRIS'
                            )
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="Tunai di Toko">Tunai di Toko</option>
                          <option value="QRIS">QRIS Kasir</option>
                          <option value="Transfer Bank">Transfer Bank</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Jenis
                        </label>
                        <select
                          value={directPayJenis}
                          onChange={(e) =>
                            setDirectPayJenis(e.target.value as 'DP' | 'Pelunasan')
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                        >
                          <option value="Pelunasan">Pelunasan</option>
                          <option value="DP">DP</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Nominal (Rp)
                        </label>
                        <input
                          type="number"
                          min={1000}
                          required
                          value={directPayAmount}
                          onChange={(e) => setDirectPayAmount(Number(e.target.value) || 0)}
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono tabular-nums"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={savingAction}
                        className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg whitespace-nowrap"
                      >
                        Catat Lunas / DP
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRODUCT ADD/EDIT MODAL */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/55 p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-slate-200 rounded-xl w-full max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-display font-semibold text-base text-[#141619]">
                {editingProduct.id ? 'Ubah Produk / Jasa' : 'Tambah Produk / Jasa'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Layanan</label>
              <input
                type="text"
                required
                value={editingProduct.nama || ''}
                onChange={(e) => setEditingProduct({ ...editingProduct, nama: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
                <input
                  type="text"
                  required
                  value={editingProduct.kategori || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, kategori: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Satuan</label>
                <input
                  type="text"
                  required
                  value={editingProduct.satuan || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, satuan: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Harga Dasar (Rp)
                </label>
                <input
                  type="number"
                  min={100}
                  required
                  value={editingProduct.harga_dasar || 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      harga_dasar: Number(e.target.value) || 0,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Estimasi Pengerjaan
                </label>
                <input
                  type="text"
                  value={editingProduct.estimasi_pengerjaan || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      estimasi_pengerjaan: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
              <textarea
                rows={3}
                value={editingProduct.deskripsi || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, deskripsi: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                id="prod-aktif"
                type="checkbox"
                checked={editingProduct.aktif !== false}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, aktif: e.target.checked })
                }
              />
              <label htmlFor="prod-aktif" className="text-xs text-slate-700">
                Tampilkan di katalog publik pelanggan
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-4 py-2 text-xs font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg"
              >
                {savingProduct ? 'Menyimpan...' : 'Simpan Produk'}
              </button>
            </div>
          </form>
        </div>
      )}

      {previewData && (
        <FilePreviewModal
          title={previewData.title}
          blobUrl={previewData.blobUrl}
          mimeType={previewData.mimeType}
          onClose={() => {
            if (previewData.blobUrl) URL.revokeObjectURL(previewData.blobUrl);
            setPreviewData(null);
          }}
        />
      )}
    </div>
  );
}
