import { useEffect, useRef, useState } from 'react';
import {
  Building2,
  Camera,
  ChevronRight,
  Heart,
  HelpCircle,
  Info,
  LogOut,
  MapPin,
  Shield,
  ShieldCheck,
  Ticket,
  User as UserIcon,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { SupportTicket } from '../types/gratoz';

export function AccountPage() {
  const { user, logout, refreshUser, isMobileView } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name || '');
  const [city, setCity] = useState(user?.city || 'Bekasi');
  const [saving, setSaving] = useState(false);

  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', file);
      const res = await apiRequest<{ message: string }>('/auth/avatar', {
        method: 'POST',
        body: formData,
      });
      await refreshUser();
      showToast(res.message || 'Foto profil diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto profil', 'error');
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    if (user) {
      setName(user.name);
      setCity(user.city || 'Bekasi');
      apiRequest<{ tickets: SupportTicket[] }>('/support-tickets')
        .then((res) => setTickets(res.tickets))
        .catch(() => {});
    }
  }, [user]);

  if (!user) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
          <UserIcon className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Akun GRATOZ</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Masuk dengan akun member, mitra usaha (GRATOZ Business), atau admin untuk mengelola profil Anda.
        </p>
        <Link
          to="/login"
          className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm"
        >
          Masuk / Daftar OTP
        </Link>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({ name, city }),
      });
      await refreshUser();
      showToast('Profil berhasil diperbarui.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui profil', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSendTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingTicket(true);
    try {
      const res = await apiRequest<{ message: string; ticket: SupportTicket }>('/support-tickets', {
        method: 'POST',
        body: JSON.stringify({ subject: ticketSubject, message: ticketMessage }),
      });
      setTickets((prev) => [res.ticket, ...prev]);
      setTicketSubject('');
      setTicketMessage('');
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim tiket', 'error');
    } finally {
      setSendingTicket(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    showToast('Anda telah keluar.', 'info');
    navigate('/');
  };

  return (
    <div className={`max-w-4xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      {/* Header Profile Card matching Screenshot 10 */}
      <div className={`bg-white border border-slate-200 flex ${isMobileView ? 'rounded-2xl p-4 flex-col gap-3' : 'rounded-3xl p-5 flex-row items-center justify-between gap-4'}`}>
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />
            <div className="w-14 h-14 rounded-full bg-[#0B7A4B] text-white font-extrabold text-xl flex items-center justify-center overflow-hidden ring-2 ring-emerald-100">
              {user.avatar_url ? (
                <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                user.name.charAt(0).toUpperCase()
              )}
            </div>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={uploadingAvatar}
              title="Upload foto profil"
              aria-label="Upload foto profil"
              className="gratoz-press absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white border-2 border-white shadow-sm flex items-center justify-center cursor-pointer"
            >
              <Camera className={`w-3 h-3 ${uploadingAvatar ? 'animate-pulse' : ''}`} />
            </button>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-extrabold text-slate-900 truncate">{user.name}</h1>
              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase shrink-0">
                {user.role.replace('_', ' ')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {user.email || user.phone} • Kota {user.city}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-rose-600 text-xs font-bold cursor-pointer shrink-0"
        >
          <LogOut className="w-4 h-4" />
          Keluar
        </button>
      </div>

      <div className={`grid ${isMobileView ? 'grid-cols-1 gap-4' : 'grid-cols-2 gap-5'}`}>
        {/* Left: Data Pribadi & Shortcuts */}
        <div className="space-y-4">
          <form onSubmit={handleSaveProfile} className={`bg-white border border-slate-200 space-y-3.5 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-4'}`}>
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-slate-900 text-base">Data Pribadi Minimal</h2>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B7A4B]">
                <ShieldCheck className="w-3.5 h-3.5" />
                Tanpa KTP
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              GRATOZ mengumpulkan data seminimal mungkin (nama, kontak OTP, & kota). Petugas mitra hanya melihat nama tampilan dan segmen member saat verifikasi.
            </p>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nama Tampilan</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Kota Utama</label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-[#0B7A4B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Ketik kota pilihan Anda (mis. Kab. Bekasi, Jakarta, Bandung)"
                  className="w-full pl-9 pr-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Profil'}
            </button>
          </form>

          {/* Menu Links */}
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
            {[
              { to: '/vouchers', label: 'Voucher Saya', icon: Ticket },
              { to: '/favorites', label: 'Penawaran Favorit', icon: Heart },
              { to: '/business', label: 'Portal GRATOZ Business (Mitra & Kasir)', icon: Building2 },
              { to: '/admin', label: 'Admin Operasional GRATOZ', icon: Shield },
              { to: '/welcome', label: 'Tentang GRATOZ (Splash)', icon: Info },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="p-4 flex items-center justify-between hover:bg-slate-50 transition"
                >
                  <span className="flex items-center gap-3 text-sm font-semibold text-slate-800">
                    <Icon className="w-4 h-4 text-[#0B7A4B]" />
                    {item.label}
                  </span>
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Right: Pusat Bantuan & Keluhan */}
        <div className={`bg-white border border-slate-200 space-y-3.5 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6 space-y-4'}`}>
          <div className="flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-[#0B7A4B]" />
            <h2 className="font-extrabold text-slate-900 text-base">Pusat Bantuan & Komplain</h2>
          </div>
          <p className="text-xs text-slate-500">
            Laporkan kendala penukaran voucher, penolakan manfaat gratis di lokasi, atau pertanyaan reservasi.
          </p>

          <form onSubmit={handleSendTicket} className="space-y-3">
            <input
              type="text"
              required
              value={ticketSubject}
              onChange={(e) => setTicketSubject(e.target.value)}
              placeholder="Subjek pertanyaan / komplain"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <textarea
              required
              rows={3}
              value={ticketMessage}
              onChange={(e) => setTicketMessage(e.target.value)}
              placeholder="Jelaskan detail kendala atau kode voucher terkait..."
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              disabled={sendingTicket}
              className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              {sendingTicket ? 'Mengirim...' : 'Kirim ke Tim GRATOZ'}
            </button>
          </form>

          {tickets.length > 0 && (
            <div className="pt-3 border-t border-slate-100 space-y-2.5">
              <p className="text-xs font-bold text-slate-700">Riwayat Tiket Anda</p>
              {tickets.map((t) => (
                <div key={t.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-slate-900">{t.subject}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-bold">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{t.message}</p>
                  {t.response_note && (
                    <p className="text-xs text-[#0B7A4B] font-semibold pt-1">
                      Balasan Admin: {t.response_note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
