import { useEffect, useState } from 'react';
import { Bell, CheckCheck, Shield, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { FunTicketsGlyph } from '../components/CategoryIcon';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AppNotification } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

export function NotificationsPage() {
  const { user, refreshUnreadNotifications, isMobileView } = useAuth();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<'all' | 'transaction' | 'promo' | 'system'>('all');
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async (targetType: string) => {
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: AppNotification[] }>(
        `/notifications?type=${targetType}`
      );
      setItems(res.notifications);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    load(filter);
  }, [user, filter]);

  const markRead = async (n: AppNotification) => {
    if (n.read_at) return;
    await apiRequest(`/notifications/${n.id}/read`, { method: 'POST' });
    setItems((prev) =>
      prev.map((item) => (item.id === n.id ? { ...item, read_at: new Date().toISOString() } : item))
    );
    await refreshUnreadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'POST' });
    setItems((prev) => prev.map((item) => ({ ...item, read_at: item.read_at || new Date().toISOString() })));
    await refreshUnreadNotifications();
    showToast('Semua notifikasi ditandai sudah dibaca.', 'success');
  };

  if (!user) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
          <Bell className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Notifikasi</h1>
        <p className="text-sm text-slate-500 leading-relaxed">Masuk untuk melihat pembaruan klaim, penukaran voucher, dan info promo.</p>
        <Link to="/login" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Masuk / Daftar
        </Link>
      </div>
    );
  }

  return (
    <div className={`max-w-3xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div className={`flex ${isMobileView ? 'flex-col gap-2.5' : 'flex-wrap items-center justify-between gap-3'}`}>
        <div>
          <h1 className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900`}>Notifikasi</h1>
          <p className="text-xs text-slate-500">Pembaruan transaksi, kuota promo, dan keamanan akun.</p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer self-start"
        >
          <CheckCheck className="w-4 h-4 text-[#0B7A4B]" />
          Tandai Semua Dibaca
        </button>
      </div>

      {/* Filter Pills matching Screenshot 9 */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {[
          { id: 'all', label: 'Semua' },
          { id: 'transaction', label: 'Transaksi' },
          { id: 'promo', label: 'Promo' },
          { id: 'system', label: 'Sistem' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as 'all' | 'transaction' | 'promo' | 'system')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition ${
              filter === t.id
                ? 'bg-[#0B7A4B] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div key={filter} className="gratoz-page-enter space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
              <Bell className="w-7 h-7" />
            </div>
            <p className="font-bold text-slate-800">Belum ada notifikasi</p>
            <p className="text-xs text-slate-500">Belum ada notifikasi pada kategori ini.</p>
          </div>
        </div>
      ) : (
        <div key={filter} className="gratoz-page-enter space-y-2.5">
          {items.map((n) => {
            const iconBg =
              n.type === 'transaction'
                ? 'bg-emerald-100 text-[#0B7A4B]'
                : n.type === 'promo'
                ? 'bg-violet-100 text-violet-700'
                : 'bg-slate-100 text-slate-700';

            return (
              <div
                key={n.id}
                onClick={() => markRead(n)}
                className={`p-4 rounded-2xl border transition flex items-start gap-3.5 cursor-pointer ${
                  n.read_at
                    ? 'bg-white border-slate-200/70'
                    : 'bg-emerald-50/50 border-emerald-200 shadow-xs'
                }`}
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                  {n.type === 'transaction' ? (
                    <Ticket className="w-5 h-5" />
                  ) : n.type === 'promo' ? (
                    <FunTicketsGlyph className="w-5 h-5" cutoutColor="#F3E8FF" />
                  ) : (
                    <Shield className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-slate-900 text-sm">{n.title}</h3>
                    {!n.read_at && <span className="w-2 h-2 rounded-full bg-[#0B7A4B] shrink-0" />}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{n.body}</p>
                  <p className="text-[11px] text-slate-400 mt-1">{formatDateTimeId(n.created_at)}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
