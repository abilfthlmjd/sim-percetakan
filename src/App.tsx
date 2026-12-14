import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import {
  Pelanggan,
  Produk,
  Pesanan,
  Pembayaran,
  ProduksiItem,
  StokBahan,
  MenuType,
  ToastMessage,
  StatusProduksi,
  UserAccount,
  AuthUser,
} from './types';
import { initialProduk } from './data/initialData';
import { auth } from './lib/firebase';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { Toast } from './components/Toast';
import { NotaModal } from './components/NotaModal';
import { LogoutModal } from './components/LogoutModal';
import { LoginView } from './components/LoginView';
import { CustomerPortal, CustomerOrderInput } from './components/CustomerPortal';
import { DashboardView } from './components/DashboardView';
import { PelangganView } from './components/PelangganView';
import { ProdukView } from './components/ProdukView';
import { PesananView } from './components/PesananView';
import { PembayaranView } from './components/PembayaranView';
import { ProduksiView } from './components/ProduksiView';
import { LaporanView } from './components/LaporanView';
import { StokBahanView } from './components/StokBahanView';
import { PengaturanAkunModal } from './components/PengaturanAkunModal';
import { PengaturanAkunView } from './components/PengaturanAkunView';
import { RotateCcw } from 'lucide-react';

interface CustomerSession {
  noHp: string;
  orderIds: string[];
}

interface AdminBootstrapPayload {
  currentUser: AuthUser;
  users: UserAccount[];
  pelanggan: Pelanggan[];
  produk: Produk[];
  pesanan: Pesanan[];
  pembayaran: Pembayaran[];
  produksi: ProduksiItem[];
  stokBahan: StokBahan[];
}

export default function App() {
  // --- Auth & Admin Operational State (dari database MySQL lewat API) ---
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [showStaffLogin, setShowStaffLogin] = useState(false);

  const [users, setUsers] = useState<UserAccount[]>([]);
  const [pelanggan, setPelanggan] = useState<Pelanggan[]>([]);
  const [produk, setProduk] = useState<Produk[]>(initialProduk);
  const [pesanan, setPesanan] = useState<Pesanan[]>([]);
  const [pembayaran, setPembayaran] = useState<Pembayaran[]>([]);
  const [produksi, setProduksi] = useState<ProduksiItem[]>([]);
  const [stokBahan, setStokBahan] = useState<StokBahan[]>([]);

  // --- Customer Portal Scoped State ---
  const [customerSession, setCustomerSession] = useState<CustomerSession>(() => {
    try {
      const saved = localStorage.getItem('kanan_customer_session');
      return saved ? JSON.parse(saved) : { noHp: '', orderIds: [] };
    } catch {
      return { noHp: '', orderIds: [] };
    }
  });
  const [customerOrders, setCustomerOrders] = useState<Pesanan[]>([]);
  const [customerPayments, setCustomerPayments] = useState<Pembayaran[]>([]);
  const [isLookingUpOrders, setIsLookingUpOrders] = useState(false);

  // --- UI States ---
  const [activeMenu, setActiveMenu] = useState<MenuType>('dashboard');
  const [isOpenMobile, setIsOpenMobile] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isNotaOpen, setIsNotaOpen] = useState(false);
  const [selectedPesananForNota, setSelectedPesananForNota] = useState<Pesanan | null>(null);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

  const [detailPesananToView, setDetailPesananToView] = useState<Pesanan | null>(null);
  const [isQuickAddTriggered, setIsQuickAddTriggered] = useState(false);

  // --- Toast helper ---
  const addToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts((prev) => [...prev, { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Persist only lightweight customer lookup preferences locally
  useEffect(() => {
    try {
      localStorage.setItem('kanan_customer_session', JSON.stringify(customerSession));
    } catch {
      // Ignore storage quota issues
    }
  }, [customerSession]);

  // --- In-memory Firebase ID Token getter ---
  const getAuthToken = useCallback(async (): Promise<string> => {
    if (!auth.currentUser) return '';
    return await auth.currentUser.getIdToken();
  }, []);

  const applyBootstrapPayload = useCallback((data: AdminBootstrapPayload) => {
    setCurrentUser({
      ...data.currentUser,
      badge: 'Admin',
      role: 'Admin',
    });
    setUsers(data.users || []);
    setPelanggan(data.pelanggan || []);
    setProduk(data.produk || []);
    setPesanan(data.pesanan || []);
    setPembayaran(data.pembayaran || []);
    setProduksi(data.produksi || []);
    setStokBahan(data.stokBahan || []);
  }, []);

  const authenticateWithToken = useCallback(
    async (idToken: string): Promise<AdminBootstrapPayload> => {
      const response = await fetch('/api/admin/bootstrap', {
        headers: {
          Authorization: `Bearer ${idToken}`,
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Gagal memverifikasi akses Admin.');
      }
      applyBootstrapPayload(data as AdminBootstrapPayload);
      return data as AdminBootstrapPayload;
    },
    [applyBootstrapPayload]
  );

  // Generic authenticated Admin API helper
  const adminFetch = useCallback(
    async (url: string, options: RequestInit = {}) => {
      const token = await getAuthToken();
      if (!token) {
        throw new Error('Sesi Admin telah berakhir. Silakan masuk kembali.');
      }
      const response = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          ...(options.headers || {}),
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'Terjadi kesalahan pada server.');
      }
      return data;
    },
    [getAuthToken]
  );

  // Load public catalog on startup
  const loadPublicCatalog = useCallback(async () => {
    try {
      const response = await fetch('/api/public/produk');
      if (!response.ok) return;
      const data = await response.json();
      if (Array.isArray(data.produk) && data.produk.length > 0) {
        setProduk(data.produk);
      }
    } catch {
      // Keep fallback catalog until server responds
    }
  }, []);

  // Load scoped customer orders from backend
  const refreshCustomerOrders = useCallback(
    async (sessionOverride?: CustomerSession) => {
      const active = sessionOverride || customerSession;
      const cleanPhone = (active.noHp || '').replace(/\D/g, '');
      if (cleanPhone.length < 8 && (!active.orderIds || active.orderIds.length === 0)) {
        setCustomerOrders([]);
        setCustomerPayments([]);
        return;
      }

      setIsLookingUpOrders(true);
      try {
        const response = await fetch('/api/public/orders/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            noHp: active.noHp,
            orderIds: active.orderIds,
          }),
        });
        if (!response.ok) return;
        const data = await response.json();
        setCustomerOrders(Array.isArray(data.orders) ? data.orders : []);
        setCustomerPayments(Array.isArray(data.payments) ? data.payments : []);
      } catch {
        // Silent fallback
      } finally {
        setIsLookingUpOrders(false);
      }
    },
    [customerSession]
  );

  useEffect(() => {
    void loadPublicCatalog();
  }, [loadPublicCatalog]);

  useEffect(() => {
    if (!currentUser) {
      void refreshCustomerOrders();
    }
  }, [currentUser, customerSession, refreshCustomerOrders]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setCurrentUser(null);
        setAuthReady(true);
        return;
      }

      try {
        const idToken = await firebaseUser.getIdToken();
        await authenticateWithToken(idToken);
        setShowStaffLogin(false);
      } catch {
        await signOut(auth).catch(() => {});
        setCurrentUser(null);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [authenticateWithToken]);

  // --- Login & Logout Handlers ---
  const handleAuthenticateLogin = async (idToken: string) => {
    const payload = await authenticateWithToken(idToken);
    setShowStaffLogin(false);
    setActiveMenu('dashboard');
    addToast(`Selamat datang, ${payload.currentUser.name}!`, 'success');
  };

  const handleSelectMenu = (menu: MenuType) => {
    if (menu === 'logout') {
      setIsLogoutModalOpen(true);
    } else {
      setActiveMenu(menu);
    }
  };

  const handleConfirmLogout = async () => {
    setIsLogoutModalOpen(false);
    await signOut(auth).catch(() => {});
    setCurrentUser(null);
    setShowStaffLogin(false);
    void loadPublicCatalog();
    addToast('Anda telah keluar dari portal Admin.', 'info');
  };

  // --- Account & Admin Management Handlers ---
  const handleUpdateProfile = async (name: string) => {
    const data = await adminFetch('/api/admin/profile', {
      method: 'PUT',
      body: JSON.stringify({ name }),
    });
    const updated = data.user as UserAccount;
    setCurrentUser((prev) => (prev ? { ...prev, name: updated.name } : prev));
    setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    addToast('Profil Admin berhasil diperbarui.', 'success');
  };

  const handleAddAdminUser = async (email: string, name: string) => {
    const data = await adminFetch('/api/admin/users', {
      method: 'POST',
      body: JSON.stringify({ email, name }),
    });
    const created = data.user as UserAccount;
    setUsers((prev) => [...prev, created]);
    addToast(`Admin baru (${created.email}) berhasil ditambahkan!`, 'success');
  };

  const handleDeleteAdminUser = async (userId: string) => {
    try {
      await adminFetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
      });
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      addToast('Akun Admin berhasil dihapus.', 'info');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menghapus akun Admin.', 'error');
    }
  };

  // --- Reset demo data helper ---
  const handleResetDemoData = async () => {
    if (!window.confirm('Reset seluruh data operasional ke kondisi awal KANAN COPYING & PRINTING?')) {
      return;
    }
    try {
      const data = (await adminFetch('/api/admin/reset-demo', {
        method: 'POST',
      })) as AdminBootstrapPayload;
      applyBootstrapPayload(data);
      addToast('Data contoh KANAN COPYING & PRINTING berhasil direset.', 'info');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal mereset data contoh.', 'error');
    }
  };

  const handleQuickNewOrder = () => {
    setActiveMenu('pesanan');
    setIsQuickAddTriggered(true);
  };

  const handleOpenNota = (p: Pesanan) => {
    setSelectedPesananForNota(p);
    setIsNotaOpen(true);
  };

  const handleOpenPesananDetail = (p: Pesanan) => {
    setActiveMenu('pesanan');
    setDetailPesananToView(p);
  };

  // --- Customer Online Self-Service Order Submission ---
  const handleSubmitCustomerOrder = async (input: CustomerOrderInput): Promise<Pesanan> => {
    const response = await fetch('/api/public/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || 'Gagal mengirim pesanan ke server.');
    }

    const createdOrder = data.order as Pesanan;
    const createdPayment = data.payment as Pembayaran;

    setCustomerOrders((prev) => [...prev, createdOrder]);
    if (createdPayment) {
      setCustomerPayments((prev) => [...prev, createdPayment]);
    }
    setCustomerSession((prev) => ({
      noHp: input.noHp,
      orderIds: Array.from(new Set([...prev.orderIds, createdOrder.id])),
    }));

    addToast(
      `Pesanan #${createdOrder.id} berhasil dikirim dan menunggu konfirmasi Admin.`,
      'success'
    );
    return createdOrder;
  };

  // --- Pelanggan CRUD ---
  const handleAddPelanggan = async (newCust: Pelanggan) => {
    try {
      const data = await adminFetch('/api/admin/pelanggan', {
        method: 'POST',
        body: JSON.stringify(newCust),
      });
      const created = data.pelanggan as Pelanggan;
      setPelanggan((prev) => [...prev, created]);
      addToast(`Pelanggan "${created.nama}" (${created.id}) berhasil ditambahkan!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menambah pelanggan.', 'error');
    }
  };

  const handleEditPelanggan = async (updatedCust: Pelanggan) => {
    try {
      const data = await adminFetch(`/api/admin/pelanggan/${encodeURIComponent(updatedCust.id)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedCust),
      });
      const saved = data.pelanggan as Pelanggan;
      setPelanggan((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
      setPesanan((prev) =>
        prev.map((o) =>
          o.pelangganId === saved.id
            ? { ...o, namaPelanggan: saved.nama, noHpPelanggan: saved.noHp }
            : o
        )
      );
      addToast(`Data pelanggan "${saved.nama}" berhasil diperbarui!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui pelanggan.', 'error');
    }
  };

  const handleDeletePelanggan = async (id: string) => {
    const cust = pelanggan.find((c) => c.id === id);
    try {
      await adminFetch(`/api/admin/pelanggan/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setPelanggan((prev) => prev.filter((c) => c.id !== id));
      addToast(`Pelanggan "${cust?.nama || id}" telah dihapus.`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menghapus pelanggan.', 'error');
    }
  };

  // --- Produk CRUD ---
  const handleAddProduk = async (newProd: Produk) => {
    try {
      const data = await adminFetch('/api/admin/produk', {
        method: 'POST',
        body: JSON.stringify(newProd),
      });
      const created = data.produk as Produk;
      setProduk((prev) => [...prev, created]);
      addToast(`Layanan "${created.nama}" (${created.id}) berhasil ditambahkan!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menambah produk.', 'error');
    }
  };

  const handleEditProduk = async (updatedProd: Produk) => {
    try {
      const data = await adminFetch(`/api/admin/produk/${encodeURIComponent(updatedProd.id)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedProd),
      });
      const saved = data.produk as Produk;
      setProduk((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      addToast(`Produk "${saved.nama}" berhasil diperbarui!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui produk.', 'error');
    }
  };

  const handleDeleteProduk = async (id: string) => {
    const prod = produk.find((p) => p.id === id);
    try {
      await adminFetch(`/api/admin/produk/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setProduk((prev) => prev.filter((p) => p.id !== id));
      addToast(`Produk "${prod?.nama || id}" telah dihapus.`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menghapus produk.', 'error');
    }
  };

  // --- Pesanan CRUD + Auto Sync with Pembayaran & Produksi ---
  const handleAddPesanan = async (
    newOrder: Pesanan,
    dpAmount: number = 0,
    metodeBayar: 'Cash' | 'Transfer' | 'QRIS' = 'Cash'
  ) => {
    try {
      const data = await adminFetch('/api/admin/pesanan', {
        method: 'POST',
        body: JSON.stringify({ order: newOrder, dpAmount, metodeBayar }),
      });
      const savedOrder = data.order as Pesanan;
      const savedPayment = data.payment as Pembayaran;
      const savedProduksi = data.produksiItem as ProduksiItem | null;

      setPesanan((prev) => [...prev, savedOrder]);
      if (savedPayment) setPembayaran((prev) => [...prev, savedPayment]);
      if (savedProduksi) setProduksi((prev) => [...prev, savedProduksi]);

      addToast(`Pesanan #${savedOrder.id} berhasil ditambahkan!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menyimpan pesanan.', 'error');
    }
  };

  const handleConfirmPesanan = async (
    orderId: string,
    confirmedTotal: number,
    confirmedDeadline: string,
    confirmedNotes: string
  ) => {
    try {
      const data = await adminFetch(`/api/admin/pesanan/${encodeURIComponent(orderId)}/confirm`, {
        method: 'POST',
        body: JSON.stringify({
          totalHarga: confirmedTotal,
          deadline: confirmedDeadline,
          catatan: confirmedNotes,
        }),
      });
      const savedOrder = data.order as Pesanan;
      const savedPayment = data.payment as Pembayaran | null;
      const savedProduksi = data.produksiItem as ProduksiItem | null;

      setPesanan((prev) => prev.map((o) => (o.id === savedOrder.id ? savedOrder : o)));
      if (savedPayment) {
        setPembayaran((prev) => prev.map((p) => (p.id === savedPayment.id ? savedPayment : p)));
      }
      if (savedProduksi) {
        setProduksi((prev) => {
          const exists = prev.some((pr) => pr.id === savedProduksi.id);
          return exists
            ? prev.map((pr) => (pr.id === savedProduksi.id ? savedProduksi : pr))
            : [...prev, savedProduksi];
        });
      }

      addToast(`Pesanan #${orderId} dikonfirmasi & masuk antrean produksi!`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal mengonfirmasi pesanan.', 'error');
    }
  };

  const handleMarkDiambil = async (orderId: string) => {
    try {
      const data = await adminFetch(`/api/admin/pesanan/${encodeURIComponent(orderId)}/diambil`, {
        method: 'POST',
      });
      const saved = data.order as Pesanan;
      setPesanan((prev) => prev.map((o) => (o.id === saved.id ? saved : o)));
      addToast(`Pesanan #${orderId} ditandai sudah diambil pelanggan.`, 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.', 'error');
    }
  };

  const handleEditPesanan = async (updatedOrder: Pesanan) => {
    try {
      const data = await adminFetch(`/api/admin/pesanan/${encodeURIComponent(updatedOrder.id)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedOrder),
      });
      const savedOrder = data.order as Pesanan;
      const savedPayment = data.payment as Pembayaran | null;
      const savedProduksi = data.produksiItem as ProduksiItem | null;

      setPesanan((prev) => prev.map((o) => (o.id === savedOrder.id ? savedOrder : o)));
      if (savedPayment) {
        setPembayaran((prev) => prev.map((p) => (p.id === savedPayment.id ? savedPayment : p)));
      }
      if (savedProduksi) {
        setProduksi((prev) => prev.map((pr) => (pr.id === savedProduksi.id ? savedProduksi : pr)));
      }

      addToast(`Pesanan #${savedOrder.id} berhasil diperbarui!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui pesanan.', 'error');
    }
  };

  const handleDeletePesanan = async (id: string) => {
    try {
      await adminFetch(`/api/admin/pesanan/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setPesanan((prev) => prev.filter((o) => o.id !== id));
      setPembayaran((prev) => prev.filter((p) => p.nomorPesanan !== id));
      setProduksi((prev) => prev.filter((pr) => pr.nomorPesanan !== id));
      addToast(`Pesanan #${id} telah dihapus dari sistem.`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menghapus pesanan.', 'error');
    }
  };

  // --- Pembayaran Update ---
  const handleUpdatePembayaran = async (updatedPay: Pembayaran) => {
    try {
      const data = await adminFetch(`/api/admin/pembayaran/${encodeURIComponent(updatedPay.id)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedPay),
      });
      const saved = data.pembayaran as Pembayaran;
      setPembayaran((prev) => prev.map((p) => (p.id === saved.id ? saved : p)));
      addToast(`Pembayaran #${saved.nomorPesanan} berhasil dicatat (${saved.statusPembayaran})!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui pembayaran.', 'error');
    }
  };

  // --- Produksi Status Update ---
  const handleUpdateStatusProduksi = async (
    id: string,
    newStatus: StatusProduksi,
    petugasName?: string,
    notes?: string
  ) => {
    try {
      const data = await adminFetch(`/api/admin/produksi/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          statusProduksi: newStatus,
          petugas: petugasName,
          catatan: notes,
        }),
      });
      const savedProduksi = data.produksiItem as ProduksiItem;
      const savedOrder = data.order as Pesanan | null;

      setProduksi((prev) => prev.map((item) => (item.id === savedProduksi.id ? savedProduksi : item)));
      if (savedOrder) {
        setPesanan((prev) => prev.map((o) => (o.id === savedOrder.id ? savedOrder : o)));
      }
      addToast(`Status produksi ${savedProduksi.nomorPesanan} diperbarui: ${newStatus}!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui status produksi.', 'error');
    }
  };

  // --- Stok Bahan CRUD ---
  const handleAddStok = async (newItem: StokBahan) => {
    try {
      const data = await adminFetch('/api/admin/stok', {
        method: 'POST',
        body: JSON.stringify(newItem),
      });
      const created = data.stok as StokBahan;
      setStokBahan((prev) => [...prev, created]);
      addToast(`Bahan baku "${created.namaBahan}" berhasil ditambahkan!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menambah stok bahan.', 'error');
    }
  };

  const handleUpdateStok = async (updatedItem: StokBahan) => {
    try {
      const data = await adminFetch(`/api/admin/stok/${encodeURIComponent(updatedItem.id)}`, {
        method: 'PUT',
        body: JSON.stringify(updatedItem),
      });
      const saved = data.stok as StokBahan;
      setStokBahan((prev) => prev.map((s) => (s.id === saved.id ? saved : s)));
      addToast(`Stok bahan "${saved.namaBahan}" berhasil diperbarui!`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal memperbarui stok bahan.', 'error');
    }
  };

  const handleDeleteStok = async (id: string) => {
    const item = stokBahan.find((s) => s.id === id);
    try {
      await adminFetch(`/api/admin/stok/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      setStokBahan((prev) => prev.filter((s) => s.id !== id));
      addToast(`Bahan baku "${item?.namaBahan || id}" telah dihapus.`);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menghapus stok bahan.', 'error');
    }
  };

  const selectedPembayaranForNota = selectedPesananForNota
    ? pembayaran.find((p) => p.nomorPesanan === selectedPesananForNota.id) || null
    : null;

  const pendingProductionCount = produksi.filter(
    (p) => p.statusProduksi === 'Menunggu' || p.statusProduksi === 'Sedang Diproduksi'
  ).length;
  const unpaidOrdersCount = pembayaran.filter(
    (p) => p.statusPembayaran === 'Belum Lunas' || p.statusPembayaran === 'DP'
  ).length;
  const pendingConfirmCount = pesanan.filter(
    (p) => p.status === 'Menunggu Konfirmasi'
  ).length;

  // --- Public Customer Portal & Staff Login Gate ---
  if (!currentUser) {
    if (showStaffLogin) {
      return (
        <>
          <Toast toasts={toasts} onDismiss={dismissToast} />
          <LoginView
            onAuthenticateToken={handleAuthenticateLogin}
            onBackToCustomer={() => setShowStaffLogin(false)}
          />
        </>
      );
    }

    return (
      <>
        <Toast toasts={toasts} onDismiss={dismissToast} />
        <CustomerPortal
          produk={produk}
          pesanan={customerOrders}
          pembayaran={customerPayments}
          customerSession={customerSession}
          isLookingUp={isLookingUpOrders}
          onSubmitCustomerOrder={handleSubmitCustomerOrder}
          onUpdateCustomerLookupPhone={(noHp) =>
            setCustomerSession((prev) => ({ ...prev, noHp }))
          }
          onRefreshCustomerOrders={() => void refreshCustomerOrders()}
          onClearCustomerSession={() => {
            setCustomerSession({ noHp: '', orderIds: [] });
            setCustomerOrders([]);
            setCustomerPayments([]);
          }}
          onOpenStaffLogin={() => {
            if (authReady || true) setShowStaffLogin(true);
          }}
          onNotify={addToast}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex selection:bg-blue-600 selection:text-white font-sans">
      <Toast toasts={toasts} onDismiss={dismissToast} />

      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={handleSelectMenu}
        isOpenMobile={isOpenMobile}
        onCloseMobile={() => setIsOpenMobile(false)}
        pendingProductionCount={pendingProductionCount}
        unpaidOrdersCount={unpaidOrdersCount}
        pendingConfirmCount={pendingConfirmCount}
        userName={currentUser.name}
        userRole={currentUser.role}
        onOpenAccountSettings={() => setIsAccountModalOpen(true)}
      />

      <div className="flex-1 md:pl-64 flex flex-col min-h-screen min-w-0 bg-slate-50">
        <Header
          activeMenu={activeMenu}
          onOpenMobile={() => setIsOpenMobile(true)}
          onQuickNewOrder={handleQuickNewOrder}
          onOpenAccountSettings={() => setIsAccountModalOpen(true)}
          userName={currentUser.name}
          userRole={currentUser.role}
        />

        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {activeMenu === 'dashboard' && (
            <DashboardView
              pelanggan={pelanggan}
              produk={produk}
              pesanan={pesanan}
              pembayaran={pembayaran}
              produksi={produksi}
              onNavigate={setActiveMenu}
              onOpenPesananDetail={handleOpenPesananDetail}
              onQuickNewOrder={handleQuickNewOrder}
              getAuthToken={getAuthToken}
              onNotify={addToast}
            />
          )}

          {activeMenu === 'pelanggan' && (
            <PelangganView
              pelanggan={pelanggan}
              onAddPelanggan={handleAddPelanggan}
              onEditPelanggan={handleEditPelanggan}
              onDeletePelanggan={handleDeletePelanggan}
            />
          )}

          {activeMenu === 'produk' && (
            <ProdukView
              produk={produk}
              onAddProduk={handleAddProduk}
              onEditProduk={handleEditProduk}
              onDeleteProduk={handleDeleteProduk}
            />
          )}

          {activeMenu === 'pesanan' && (
            <PesananView
              pesanan={pesanan}
              pelanggan={pelanggan}
              produk={produk}
              onAddPesanan={handleAddPesanan}
              onEditPesanan={handleEditPesanan}
              onConfirmPesanan={handleConfirmPesanan}
              onMarkDiambil={handleMarkDiambil}
              onDeletePesanan={handleDeletePesanan}
              onOpenNota={handleOpenNota}
              detailPesananToView={detailPesananToView}
              onClearDetailPesananToView={() => setDetailPesananToView(null)}
              isQuickAddTriggered={isQuickAddTriggered}
              onResetQuickAdd={() => setIsQuickAddTriggered(false)}
              getAuthToken={getAuthToken}
              onNotify={addToast}
            />
          )}

          {activeMenu === 'pembayaran' && (
            <PembayaranView
              pembayaran={pembayaran}
              pesanan={pesanan}
              onUpdatePembayaran={handleUpdatePembayaran}
              onOpenNota={handleOpenNota}
            />
          )}

          {activeMenu === 'produksi' && (
            <ProduksiView
              produksi={produksi}
              onUpdateStatusProduksi={handleUpdateStatusProduksi}
            />
          )}

          {activeMenu === 'laporan' && (
            <LaporanView pesanan={pesanan} pembayaran={pembayaran} />
          )}

          {activeMenu === 'stok' && (
            <StokBahanView
              stokBahan={stokBahan}
              onAddStok={handleAddStok}
              onUpdateStok={handleUpdateStok}
              onDeleteStok={handleDeleteStok}
            />
          )}

          {activeMenu === 'pengaturan' && (
            <PengaturanAkunView
              currentUser={currentUser}
              users={users}
              onUpdateProfile={handleUpdateProfile}
              onAddAdminUser={handleAddAdminUser}
              onDeleteAdminUser={handleDeleteAdminUser}
            />
          )}
        </main>

        <footer className="py-4 px-6 md:px-8 border-t border-slate-200 bg-white text-slate-500 text-xs flex flex-col sm:flex-row items-center justify-between gap-2 no-print">
          <p className="text-[11px]">
            &copy; 2026 <span className="font-bold text-slate-900">KANAN COPYING &amp; PRINTING</span>. Sistem Informasi Manajemen Percetakan.
          </p>
          <div className="flex items-center gap-3 text-[11px]">
            <button
              type="button"
              onClick={handleResetDemoData}
              className="text-slate-500 hover:text-blue-700 flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Kembalikan data contoh awal"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Data Contoh</span>
            </button>
          </div>
        </footer>
      </div>

      <PengaturanAkunModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        currentUser={currentUser}
        users={users}
        onUpdateProfile={handleUpdateProfile}
        onAddAdminUser={handleAddAdminUser}
        onDeleteAdminUser={handleDeleteAdminUser}
      />

      <NotaModal
        isOpen={isNotaOpen}
        onClose={() => setIsNotaOpen(false)}
        pesanan={selectedPesananForNota}
        pembayaran={selectedPembayaranForNota}
      />

      <LogoutModal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        onConfirmLogout={handleConfirmLogout}
        userName={currentUser.name}
      />
    </div>
  );
}
