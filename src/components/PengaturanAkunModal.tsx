import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Shield,
  AlertTriangle,
  Users,
  Plus,
  Trash2,
  BadgeCheck,
  Save,
  Mail,
} from 'lucide-react';
import { UserAccount, AuthUser } from '../types';

interface PengaturanAkunModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: AuthUser;
  users: UserAccount[];
  onUpdateProfile: (name: string) => Promise<void>;
  onAddAdminUser: (email: string, name: string) => Promise<void>;
  onDeleteAdminUser: (userId: string) => Promise<void>;
}

export const PengaturanAkunModal: React.FC<PengaturanAkunModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  users,
  onUpdateProfile,
  onAddAdminUser,
  onDeleteAdminUser,
}) => {
  const [activeTab, setActiveTab] = useState<'profile' | 'manage'>('profile');

  // Tab 1: Profile
  const [newName, setNewName] = useState(currentUser.name);
  const [profileError, setProfileError] = useState('');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Tab 2: Multi-Admin
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [addEmail, setAddEmail] = useState('');
  const [addName, setAddName] = useState('');
  const [addUserError, setAddUserError] = useState('');
  const [isSavingUser, setIsSavingUser] = useState(false);

  useEffect(() => {
    setNewName(currentUser.name);
    setProfileError('');
  }, [currentUser.name, isOpen]);

  if (!isOpen) return null;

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
      setAddUserError(err instanceof Error ? err.message : 'Gagal menambah akun Admin.');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs no-print font-sans">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl flex flex-col max-h-[92vh] text-slate-900">
        {/* Header Modal */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-blue-900 text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 text-white flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold tracking-tight">
                Pengaturan Akun &amp; Akses Admin
              </h3>
              <p className="text-xs text-blue-200">
                Kelola profil Admin dan daftar email Google yang diizinkan masuk.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-blue-200 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* User Status Bar */}
        <div className="px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-900 text-white font-bold flex items-center justify-center text-xs">
              {currentUser.name.charAt(0)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-900">{currentUser.name}</span>
                <span className="text-blue-700 font-mono text-[11px]">{currentUser.email}</span>
              </div>
              <span className="text-[11px] text-slate-500">{currentUser.role}</span>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            Terverifikasi Google
          </span>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-200 bg-white px-6 gap-2 shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'profile'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profil Admin</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('manage')}
            className={`flex items-center gap-2 py-3 px-3 border-b-2 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'manage'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Daftar Admin ({users.length})</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-slate-700 flex items-start gap-2.5">
                <BadgeCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <p>
                  Login Admin menggunakan akun Google sehingga kata sandi dikelola langsung oleh keamanan akun Google Anda.
                </p>
              </div>

              {profileError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Email Google Terdaftar
                </label>
                <div className="relative">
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Tampilan Admin <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Contoh: Majid Pratama"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-slate-900 text-xs focus:outline-hidden focus:border-blue-600"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 rounded-xl cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingProfile ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Daftar Akun Admin
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Email Google berikut diizinkan masuk sebagai Admin percetakan.
                  </p>
                </div>
                {!isAddingUser && (
                  <button
                    type="button"
                    onClick={() => setIsAddingUser(true)}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah Admin</span>
                  </button>
                )}
              </div>

              {isAddingUser && (
                <form
                  onSubmit={handleAddNewUser}
                  className="p-4 rounded-xl bg-slate-50 border border-blue-200 space-y-3"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-bold text-blue-900">Tambah Email Admin Baru</span>
                    <button
                      type="button"
                      onClick={() => setIsAddingUser(false)}
                      className="text-slate-500 hover:text-slate-900 text-xs cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>

                  {addUserError && (
                    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                      {addUserError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Email Google Admin
                      </label>
                      <input
                        type="email"
                        value={addEmail}
                        onChange={(e) => setAddEmail(e.target.value.trim().toLowerCase())}
                        placeholder="contoh: staf@gmail.com"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 font-mono focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Nama Lengkap
                      </label>
                      <input
                        type="text"
                        value={addName}
                        onChange={(e) => setAddName(e.target.value)}
                        placeholder="Nama Admin"
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingUser(false)}
                      className="px-3 py-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingUser}
                      className="px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-lg cursor-pointer"
                    >
                      {isSavingUser ? 'Menyimpan...' : 'Simpan Admin'}
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2.5">
                {users.map((u) => {
                  const isCurrent = u.email.toLowerCase() === currentUser.email.toLowerCase();

                  return (
                    <div
                      key={u.id}
                      className={`p-3.5 rounded-xl border transition-all ${
                        isCurrent
                          ? 'bg-blue-50/70 border-blue-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-blue-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
                            {u.name.charAt(0)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-xs text-slate-900">{u.name}</span>
                              {isCurrent && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-700 font-semibold">
                                  Akun Anda
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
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
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer self-end sm:self-center"
                            title="Hapus akses Admin"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

        <div className="px-6 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500 shrink-0">
          <span>KANAN COPYING &amp; PRINTING</span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
