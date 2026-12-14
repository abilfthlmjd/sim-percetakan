import React, { useState } from 'react';
import {
  Printer,
  ArrowLeft,
  Layers,
  AlertTriangle,
  ShieldCheck,
  LogIn,
} from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';

interface LoginViewProps {
  onAuthenticateToken: (idToken: string) => Promise<void>;
  onBackToCustomer?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  onAuthenticateToken,
  onBackToCustomer,
}) => {
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setErrorMessage('');
    setIsLoading(true);
    try {
      const credential = await signInWithPopup(auth, googleAuthProvider);
      const idToken = await credential.user.getIdToken(true);
      await onAuthenticateToken(idToken);
    } catch (err) {
      await signOut(auth).catch(() => {});
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code || '')
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMessage('Jendela masuk Google ditutup sebelum selesai.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMessage('Browser memblokir popup masuk Google. Mohon izinkan popup lalu coba lagi.');
      } else if (err instanceof Error && err.message) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Gagal masuk dengan akun Google. Silakan coba kembali.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-900 text-white flex items-center justify-center font-extrabold text-sm">
            K
          </div>
          <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900 whitespace-nowrap">
            KANAN COPYING &amp; PRINTING
          </span>
        </div>

        {onBackToCustomer && (
          <button
            type="button"
            onClick={onBackToCustomer}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Customer</span>
          </button>
        )}
      </header>

      {/* Main Split Card */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {/* Left Panel (Brand & Role Info) */}
          <div className="lg:col-span-7 p-8 sm:p-10 bg-slate-900 text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-7">
                <div className="w-11 h-11 rounded-xl bg-blue-600 text-white flex items-center justify-center font-extrabold text-xl">
                  K
                </div>
                <div>
                  <h1 className="text-xl font-extrabold tracking-tight">
                    KANAN COPYING &amp; PRINTING
                  </h1>
                  <p className="text-xs text-blue-200">
                    Sistem Informasi Manajemen Percetakan
                  </p>
                </div>
              </div>

              <div className="space-y-3 max-w-md">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-snug text-balance">
                  Portal Manajemen Operasional &amp; Produksi.
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Kelola pesanan pelanggan online maupun toko, file desain cetak, pembayaran kasir, pemantauan produksi, serta laporan keuangan secara tersinkron di semua perangkat.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-w-lg">
                <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Printer className="w-4 h-4 text-blue-400" />
                    <span>Manajemen Pesanan &amp; Kasir</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    Kelola pelanggan, produk, konfirmasi pesanan online, file desain, pembayaran, dan cetak nota.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700">
                  <div className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Layers className="w-4 h-4 text-emerald-400" />
                    <span>Kontrol Produksi Terpadu</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                    Pantau antrean cetak, tahap finishing, perbarui status produksi, dan selesaikan pesanan dari Admin.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 pt-6 border-t border-slate-800 flex items-center gap-2.5 text-xs text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Akses portal Admin dilindungi autentikasi Google yang terdaftar di database toko.
              </span>
            </div>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-5 p-8 sm:p-10 flex flex-col justify-center bg-white">
            <div className="mb-6">
              <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                Masuk ke Portal Admin
              </h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Gunakan akun Google Admin yang telah terdaftar untuk mengakses dashboard manajemen percetakan.
              </p>
            </div>

            {errorMessage && (
              <div className="mb-5 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-4">
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={isLoading}
                className="w-full py-3.5 px-4 rounded-xl font-semibold text-sm text-white bg-blue-600 hover:bg-blue-700 active:bg-blue-800 transition-colors flex items-center justify-center gap-2.5 shadow-xs disabled:opacity-50 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {isLoading ? 'Memverifikasi Akun Google...' : 'Masuk dengan Akun Google'}
                </span>
              </button>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-800">Informasi Akses Admin</p>
                <p className="leading-relaxed">
                  Hanya email Google yang terdaftar pada daftar Admin yang dapat masuk ke dashboard. Anda dapat menambah email Admin lain dari menu Pengaturan Akun.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-slate-200 px-6 py-3 text-center text-xs text-slate-500 bg-white">
        &copy; 2026 <span className="font-semibold text-slate-800">KANAN COPYING &amp; PRINTING</span> &middot; Jl. Raya Kampus No. 12B, Kota
      </footer>
    </div>
  );
};
