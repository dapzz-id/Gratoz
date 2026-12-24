import { useEffect, useState } from 'react';
import { Calendar, ChevronRight, QrCode, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Voucher } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  active: { label: 'Aktif', cls: 'bg-emerald-100 text-[#0B7A4B]' },
  pending: { label: 'Menunggu Konfirmasi', cls: 'bg-amber-100 text-amber-800' },
  used: { label: 'Digunakan', cls: 'bg-slate-200 text-slate-700' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-rose-100 text-rose-700' },
  expired: { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-slate-500' },
  no_show: { label: 'No-Show', cls: 'bg-rose-100 text-rose-700' },
};

export function VouchersPage() {
  const { user, isMobileView } = useAuth();
  const [tab, setTab] = useState<'active' | 'history'>('active');
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [counts, setCounts] = useState({ active: 0, history: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await apiRequest<{
          vouchers: Voucher[];
          counts: { active: number; history: number };
        }>(`/vouchers?tab=${tab}`);
        if (active) {
          setVouchers(res.vouchers);
          setCounts(res.counts);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [user, tab]);

  if (!user) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
          <Ticket className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Voucher Saya</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Masuk dengan akun member GRATOZ untuk melihat voucher FOOD & FUN aktif serta QR verifikasi Anda.
        </p>
        <Link to="/login" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Masuk / Daftar OTP
        </Link>
      </div>
    );
  }

  return (
    <div className={`max-w-4xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div className={`flex ${isMobileView ? 'flex-col gap-3' : 'flex-row items-center justify-between gap-3'}`}>
        <div>
          <h1 className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900`}>Voucher Saya</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Tunjukkan QR dinamis ke petugas mitra saat menukarkan manfaat di lokasi.
          </p>
        </div>

        {/* Tabs matching Screenshot 8 */}
        <div className={`bg-white p-1 rounded-2xl border border-slate-200 gap-1 ${isMobileView ? 'grid grid-cols-2 w-full' : 'inline-flex p-1.5 self-start'}`}>
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              tab === 'active' ? 'bg-[#0B7A4B] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Aktif ({counts.active})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition ${
              tab === 'history' ? 'bg-[#0B7A4B] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            Riwayat ({counts.history})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          ))}
        </div>
      ) : vouchers.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className={`gratoz-pop w-full max-w-md bg-white border border-slate-200 text-center space-y-3 shadow-xs ${isMobileView ? 'rounded-2xl p-8' : 'rounded-3xl p-10'}`}>
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
              <Ticket className="w-7 h-7" />
            </div>
            <p className="font-bold text-slate-800">
              {tab === 'active' ? 'Belum ada voucher aktif' : 'Belum ada riwayat penukaran'}
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              Jelajahi penawaran gratis dari kategori FOOD dan FUN sekarang.
            </p>
            <Link to="/" className="gratoz-press inline-block px-5 py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold">
              Cari Penawaran Gratis
            </Link>
          </div>
        </div>
      ) : (
        <div key={tab} className={`gratoz-page-enter grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2 gap-3.5'}`}>
          {vouchers.map((v) => {
            const st = STATUS_BADGES[v.status] || { label: v.status, cls: 'bg-slate-100 text-slate-700' };
            return (
              <Link
                key={v.id}
                to={`/vouchers/${v.id}`}
                className={`bg-white rounded-2xl border border-slate-200/80 hover:border-[#0B7A4B] hover:shadow-md transition flex items-center ${isMobileView ? 'p-3 gap-3' : 'p-3.5 gap-3.5'}`}
              >
                <img
                  src={v.offer?.image_url || getOfferFallbackSvg(v.offer?.category?.slug, v.offer?.title)}
                  alt={v.offer?.title}
                  onError={(e) => {
                    e.currentTarget.src = getOfferFallbackSvg(v.offer?.category?.slug, v.offer?.title);
                  }}
                  className={`${isMobileView ? 'w-16 h-16' : 'w-20 h-20'} rounded-xl object-cover shrink-0 bg-slate-100`}
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5 mb-1">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${v.offer?.requires_purchase ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-[#0B7A4B]'}`}>
                      {v.offer?.badge_text || 'GRATIS'}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold truncate ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-sm truncate">{v.offer?.title}</h3>
                  <p className="text-xs text-slate-500 truncate">{v.partner?.name} • {v.offer?.benefit_label}</p>
                  {v.reservation_slot ? (
                    <p className="text-[11px] font-semibold text-violet-700 mt-1 flex items-center gap-1 truncate">
                      <Calendar className="w-3 h-3 shrink-0" />
                      {formatDateId(v.reservation_date)} • {v.reservation_slot}
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-400 mt-1 truncate">
                      Berlaku hingga {formatDateId(v.expires_at)}
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <QrCode className="w-5 h-5 text-[#0B7A4B]" />
                  <ChevronRight className="w-4 h-4 text-slate-400" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
