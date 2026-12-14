import React, { useState, useEffect } from 'react';
import {
  Shield,
  User,
  Users,
  AlertTriangle,
  Save,
  Plus,
  Trash2,
  Mail,
} from 'lucide-react';
import { UserAccount, AuthUser } from '../types';

interface PengaturanAkunViewProps {
  currentUser: AuthUser;
  users: UserAccount[];
  onUpdateProfile: (name: string) => Promise<void>;
  onAddAdminUser: (email: string, name: string) => Promise<void>;
  onDeleteAdminUser: (userId: string) => Promise<void>;
}

export const PengaturanAkunView: React.FC<PengaturanAkunViewProps> = ({
  currentUser,
  users,
  onUpdateProfile,
  onAddAdminUser,
  onDeleteAdminUser,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'manage'>('profile');

  const [newName, setNewName] = useState(currentUser.name);
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const [isAddingUser, setIsAddingUser] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [addName, setAddName] = useState('');
  const [addUserError, setAddUserError] = useState('');
  const [isSavingUser, setIsSavingUser] = useState(false);

  useEffect(() => {
    setNewName(currentUser.name);
  }, [currentUser.name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError('');
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setProfileError('Nama lengkap tidak boleh kosong.');
      return;
    }

    setIsSavingProfile(true);
    try {
      await onUpdateProfile(trimmedName);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleAddNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddUserError('');

    const normalizedEmail = addEmail.trim().toLowerCase();
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setAddUserError('Masukkan alamat email Google yang valid.');
      return;
    }

    if (users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
      setAddUserError('Email ini sudah terdaftar sebagai Admin.');
      return;
    }

    if (!addName.trim()) {
      setAddUserError('Nama Admin tidak boleh kosong.');
      return;
    }

    setIsSavingUser(true);
    try {
      await onAddAdminUser(normalizedEmail, addName.trim());
      setIsAddingUser(false);
      setAddEmail('');
      setAddName('');
    } catch (err) {
      setAddUserError(err instanceof Error ? err.message : 'Gagal menambahkan Admin.');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleDeleteUser = async (u: UserAccount) => {
    if (u.email.toLowerCase() === currentUser.email.toLowerCase()) {
      return;
    }
    if (window.confirm(`Hapus akses Admin untuk ${u.email} (${u.name})?`)) {
      await onDeleteAdminUser(u.id);
    }
  };

  return (
    <div className="space-y-6 text-slate-900">
      {/* Top Header Card */}
      <div className="p-6 rounded-2xl bg-blue-900 text-white shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white text-blue-900 font-extrabold text-2xl flex items-center justify-center shrink-0">
              {currentUser.name.charAt(0)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight">{currentUser.name}</h1>
                <span className="px-2 py-0.5 rounded text-[11px] font-mono font-bold bg-white/15 text-blue-100">
                  {currentUser.email}
                </span>
              </div>
              <p className="text-xs text-blue-200 mt-1">
                {currentUser.role} &bull; KANAN COPYING &amp; PRINTING
              </p>
            </div>
          </div>

          <div className="text-xs bg-white/10 px-3.5 py-2 rounded-xl border border-white/15 text-blue-100 self-start sm:self-center">
            Akun Google Terverifikasi
          </div>
        </div>
      </div>

      {/* Main Tabs Container */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-3">
          <div className="p-3 bg-white border border-slate-200 rounded-xl shadow-xs space-y-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center justify-between p-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                activeTab === 'profile'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <User className="w-4 h-4" />
                <span>Profil Admin</span>
              </div>
              <span className="font-mono text-[10px] opacity-80">Profil</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`w-full flex items-center justify-between p-3 rounded-lg text-xs font-semibold transition-colors text-left cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4" />
                <span>Kelola Akun Admin</span>
              </div>
              <span
                className={`px-1.5 py-0.5 text-[10px] font-mono rounded font-bold ${
                  activeTab === 'manage'
                    ? 'bg-white/20 text-white'
                    : 'bg-blue-50 text-blue-700'
                }`}
              >
                {users.length}
              </span>
            </button>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 space-y-2 shadow-xs">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <Shield className="w-4 h-4 text-blue-600" />
              <span>Keamanan Akses</span>
            </div>
            <p className="text-[11px] leading-relaxed">
              Portal Admin menggunakan autentikasi Google. Hanya email Google yang terdaftar pada daftar Admin yang dapat mengakses dashboard ini.
            </p>
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 shadow-xs">
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <User className="w-4 h-4 text-blue-600" />
                  <span>Perbarui Profil Admin</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Ubah nama tampilan Admin Anda yang tercatat pada pesanan dan riwayat produksi.
                </p>
              </div>

              {profileError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Email Google Terdaftar
                  </label>
                  <div className="relative max-w-md">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      disabled
                      value={currentUser.email}
                      className="w-full pl-9 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-slate-500 font-mono text-xs cursor-not-allowed"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Nama Lengkap <span className="text-rose-600">*</span>
                  </label>
                  <div className="max-w-md">
                    <input
                      type="text"
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="Contoh: Majid Pratama"
                      className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-hidden focus:border-blue-600"
                    />
                  </div>
                </div>

                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isSavingProfile}
                    className="px-6 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span>Daftar Akun Admin ({users.length})</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Kelola daftar email Google yang diizinkan masuk sebagai Admin percetakan.
                  </p>
                </div>

                {!isAddingUser && (
                  <button
                    type="button"
                    onClick={() => setIsAddingUser(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors shadow-xs cursor-pointer self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tambah Email Admin</span>
                  </button>
                )}
              </div>

              {isAddingUser && (
                <form
                  onSubmit={handleAddNewUser}
                  className="p-5 rounded-xl bg-slate-50 border border-blue-200 space-y-4"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-blue-900 flex items-center gap-2">
                      <Plus className="w-4 h-4" />
                      <span>Pendaftaran Email Admin Baru</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setIsAddingUser(false)}
                      className="text-slate-500 hover:text-slate-900 text-xs cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>

                  {addUserError && (
                    <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
                      {addUserError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Email Google
                      </label>
                      <input
                        type="email"
                        value={addEmail}
                        onChange={(e) => setAddEmail(e.target.value.trim().toLowerCase())}
                        placeholder="contoh: staf@gmail.com"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 font-mono focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        value={addName}
                        onChange={(e) => setAddName(e.target.value)}
                        placeholder="Nama Admin"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-900 focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setIsAddingUser(false)}
                      className="px-4 py-2 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingUser}
                      className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl shadow-xs cursor-pointer"
                    >
                      {isSavingUser ? 'Menyimpan...' : 'Simpan Admin Baru'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {users.map((u) => {
                  const isCurrent = u.email.toLowerCase() === currentUser.email.toLowerCase();

                  return (
                    <div
                      key={u.id}
                      className={`p-4 rounded-xl border transition-all ${
                        isCurrent
                          ? 'bg-blue-50/70 border-blue-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                          <div className="w-10 h-10 rounded-xl bg-blue-900 text-white flex items-center justify-center font-bold text-sm shrink-0">
                            {u.name.charAt(0)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm text-slate-900">{u.name}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-700 font-semibold">
                                  Akun Anda
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
                              <span className="font-mono text-blue-700">{u.email}</span>
                              <span>&bull;</span>
                              <span>{u.role}</span>
                            </div>
                          </div>
                        </div>

                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer self-end sm:self-center"
                            title="Hapus akses Admin"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
