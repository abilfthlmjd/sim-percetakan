import type {
  Pelanggan,
  PesananDetail,
  ProdukJasa,
  ReportSummary,
  StaffUser,
  StatusPembayaran,
  StatusPesanan,
  StatusProduksi,
  StoreBankInfo,
  UserRole,
} from '../types/printing';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function normalizeWhatsAppInput(raw: string): string {
  let digits = raw.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (digits.startsWith('8')) digits = '62' + digits;
  return digits;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new Error(data?.error || `Terjadi kesalahan server (${res.status}).`);
  }
  return data as T;
}

export const api = {
  getStoreInfo: () => requestJson<StoreBankInfo>('/store-info'),

  getProducts: (all = false, token?: string | null) =>
    requestJson<{ products: ProdukJasa[] }>(
      all ? '/products?all=1' : '/products',
      {},
      all ? token : undefined
    ),

  createProduct: (payload: Partial<ProdukJasa>, token: string) =>
    requestJson<{ id: number; product: ProdukJasa; message: string }>(
      '/products',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateProduct: (id: number, payload: Partial<ProdukJasa>, token: string) =>
    requestJson<{ product: ProdukJasa; message: string }>(
      `/products/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deactivateProduct: (id: number, token: string) =>
    requestJson<{ message: string }>(`/products/${id}`, { method: 'DELETE' }, token),

  createGuestOrder: (formData: FormData) =>
    requestJson<{ order: PesananDetail }>('/orders', {
      method: 'POST',
      body: formData,
    }),

  trackGuestOrder: (kode_pesanan: string, no_whatsapp: string) =>
    requestJson<{ order: PesananDetail }>('/orders/track', {
      method: 'POST',
      body: JSON.stringify({ kode_pesanan, no_whatsapp }),
    }),

  uploadPaymentProof: (formData: FormData) =>
    requestJson<{ message: string; order: PesananDetail }>('/payments/proof', {
      method: 'POST',
      body: formData,
    }),

  // AUTH
  getAuthStatus: () =>
    requestJson<{ needs_setup: boolean; passcode_mode?: boolean }>('/auth/status'),

  claimInitialAdmin: (payload: { nama: string; email: string; password: string }) =>
    requestJson<{ token: string; user: StaffUser }>('/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; user: StaffUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMe: (token: string) => requestJson<{ user: StaffUser }>('/auth/me', {}, token),

  // STAFF OPERATIONS
  getOrders: (token: string, status = '', q = '') => {
    const params = new URLSearchParams();
    if (status && status !== 'Semua') params.set('status', status);
    if (q) params.set('q', q);
    const qs = params.toString();
    return requestJson<{ orders: PesananDetail[] }>(
      `/orders${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  updateOrderStatus: (orderId: number, status_pesanan: StatusPesanan, token: string) =>
    requestJson<{ message: string; order: PesananDetail }>(
      `/orders/${orderId}/status`,
      { method: 'PATCH', body: JSON.stringify({ status_pesanan }) },
      token
    ),

  recordDirectPayment: (
    payload: {
      pesanan_id: number;
      metode: 'Transfer Bank' | 'QRIS' | 'Tunai di Toko';
      jenis_pembayaran: 'DP' | 'Pelunasan';
      jumlah: number;
      catatan_verifikasi?: string;
    },
    token: string
  ) =>
    requestJson<{ status_pembayaran: StatusPembayaran; message: string; order: PesananDetail }>(
      '/payments/record',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  verifyPayment: (
    paymentId: number,
    payload: { status_verifikasi: 'Terverifikasi' | 'Ditolak'; catatan_verifikasi?: string },
    token: string
  ) =>
    requestJson<{ status_pembayaran: StatusPembayaran; message: string; order: PesananDetail | null }>(
      `/payments/${paymentId}/verify`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  updateProduction: (
    orderId: number,
    payload: { status_produksi: StatusProduksi; catatan_produksi: string },
    token: string
  ) =>
    requestJson<{ message: string; order: PesananDetail }>(
      `/production/${orderId}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getCustomers: (token: string) =>
    requestJson<{ customers: Pelanggan[] }>('/customers', {}, token),

  getUsers: (token: string) => requestJson<{ users: StaffUser[] }>('/users', {}, token),

  createUser: (
    payload: { nama: string; email: string; password: string; role: UserRole },
    token: string
  ) =>
    requestJson<{ user: StaffUser; message: string }>(
      '/users',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateUser: (
    id: number,
    payload: { role?: UserRole; aktif?: boolean; password?: string },
    token: string
  ) =>
    requestJson<{ user: StaffUser; message: string }>(
      `/users/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getReportSummary: (token: string) =>
    requestJson<ReportSummary>('/reports/summary', {}, token),

  fetchProtectedFileBlob: async (
    type: 'design' | 'payment',
    fileId: number,
    auth: { token?: string | null; kode?: string; wa?: string }
  ): Promise<{ url: string; mimeType: string }> => {
    const headers = new Headers();
    let qs = '';
    if (auth.token) {
      headers.set('Authorization', `Bearer ${auth.token}`);
    } else if (auth.kode && auth.wa) {
      const p = new URLSearchParams({
        kode: auth.kode,
        wa: normalizeWhatsAppInput(auth.wa),
      });
      qs = `?${p.toString()}`;
    }

    const res = await fetch(`${API_BASE}/files/${type}/${fileId}${qs}`, { headers });
    if (!res.ok) {
      throw new Error('Gagal mengunduh berkas terproteksi.');
    }
    const blob = await res.blob();
    return {
      url: URL.createObjectURL(blob),
      mimeType: res.headers.get('content-type') || blob.type,
    };
  },
};
