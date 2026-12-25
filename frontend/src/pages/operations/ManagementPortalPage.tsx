import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Compass,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CustomSelect } from '../../components/CustomSelect';
import { GratozLogo } from '../../components/GratozLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { StrategicDecision } from '../../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../../utils/format';

interface ManagementOverviewResponse {
  kpi: {
    total_members: number;
    active_partners: number;
    total_branches: number;
    active_offers: number;
    total_claims: number;
    redeemed_count: number;
    redemption_rate: number;
    no_show_rate: number;
    new_segment_count: number;
    returning_segment_count: number;
    voluntary_upsell_total: number;
    avg_upsell_per_redemption: number;
    pipeline_prospects_count: number;
  };
  category_performance: {
    id: number;
    slug: string;
    name: string;
    status: string;
    offers_count: number;
    active_offers_count: number;
    claims_count: number;
    redeemed_count: number;
    redemption_rate: number;
  }[];
  regional_growth: {
    city: string;
    partners_count: number;
    branches_count: number;
    claims_count: number;
    redeemed_count: number;
    conversion_rate: number;
  }[];
  decisions: StrategicDecision[];
}

export function ManagementPortalPage() {
  const { user, loginWithPassword, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isAuthorized = user?.role === 'management' || user?.role === 'admin';
  const [data, setData] = useState<ManagementOverviewResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [decisionForm, setDecisionForm] = useState({
    title: '',
    decision_type: 'expansion',
    target_region: 'Jabodetabek',
    summary: '',
  });

  const loadOverview = async () => {
    if (!isAuthorized) return;
    try {
      const res = await apiRequest<ManagementOverviewResponse>('/operations/management/overview');
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Executive Management', 'error');
    }
  };

  useEffect(() => {
    loadOverview();
  }, [user]);

  if (!isAuthorized) {
    const handleLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setLoggingIn(true);
      try {
        const logged = await loginWithPassword(loginEmail, loginPass);
        showToast(`Masuk sebagai ${logged.name}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
      } finally {
        setLoggingIn(false);
      }
    };

    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F5F7F6] flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-lg space-y-5">
          <div className="flex items-center justify-between">
            <GratozLogo compact />
            <Link to="/" className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              Beranda
            </Link>
          </div>
          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#F5B700]/20 text-slate-900 text-[10px] font-extrabold uppercase">
              GRATOZ Executive
            </span>
            <h1 className="text-xl font-extrabold text-slate-900">Portal Management & Strategi</h1>
            <p className="text-xs text-slate-500">
              Ringkasan KPI nasional, performa FOOD vs FUN, pertumbuhan wilayah, dan catatan keputusan strategis.
            </p>
          </div>
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Eksekutif</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email akun management"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  required
                  value={loginPass}
                  onChange={(e) => setLoginPass(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-xl bg-[#044B2F] hover:bg-[#0B7A4B] text-white font-bold text-sm cursor-pointer"
            >
              {loggingIn ? 'Memverifikasi...' : 'Masuk Portal Management'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleLogDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/operations/management/decisions', {
        method: 'POST',
        body: JSON.stringify(decisionForm),
      });
      showToast(res.message, 'success');
      setDecisionForm({ title: '', decision_type: 'expansion', target_region: 'Jabodetabek', summary: '' });
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mencatat keputusan', 'error');
    }
  };

  return (
    <div className={`max-w-7xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-6'}`}>
      <div className={`bg-gradient-to-br from-[#044B2F] via-[#065F3B] to-[#0B7A4B] text-white shadow-md ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F5B700] text-slate-950 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className={`${isMobileView ? 'text-base' : 'text-xl'} font-extrabold`}>
                GRATOZ Executive Management (MG-01..06)
              </h1>
              <p className="text-xs text-emerald-100">
                Analitik agregat real-time lintas kategori & kota (read-only pada transaksi operasional).
              </p>
            </div>
          </div>
          {!isMobileView && (
            <Link
              to="/marketing"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold shrink-0"
            >
              Portal Marketing →
            </Link>
          )}
        </div>
      </div>

      {data && (
        <>
          {/* MG-01 & MG-05 Executive KPI Overview */}
          <div className={`grid gap-3.5 ${isMobileView ? 'grid-cols-2' : 'grid-cols-4'}`}>
            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Ekosistem Member & Mitra</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {data.kpi.total_members} <span className="text-xs font-bold text-[#0B7A4B]">Member</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                {data.kpi.active_partners} mitra • {data.kpi.total_branches} cabang
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Efektivitas Penukaran</p>
              <p className="text-2xl font-extrabold text-[#0B7A4B] mt-1">{data.kpi.redemption_rate}%</p>
              <p className="text-[11px] text-slate-500 mt-1">
                {data.kpi.redeemed_count}/{data.kpi.total_claims} klaim • No-show {data.kpi.no_show_rate}%
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Dampak Akuisisi Pelanggan</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">
                {data.kpi.new_segment_count} <span className="text-xs text-slate-400">Baru</span> /{' '}
                {data.kpi.returning_segment_count} <span className="text-xs text-slate-400">Lama</span>
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                +{data.kpi.pipeline_prospects_count} prospek pipeline mitra
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[11px] font-semibold text-slate-500">Ekonomi Upsell Sukarela</p>
              <p className="text-xl font-extrabold text-[#0B7A4B] mt-1 truncate">
                {formatRupiah(data.kpi.voluntary_upsell_total)}
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Rata-rata {formatRupiah(data.kpi.avg_upsell_per_redemption)}/tebus
              </p>
            </div>
          </div>

          <div className={`grid gap-5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
            {/* MG-02 Performa Kategori */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#F5B700]" />
                Performa Kategori (MG-02)
              </h2>
              <div className="space-y-2.5">
                {data.category_performance.map((cat) => (
                  <div key={cat.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-slate-900">{cat.name}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          cat.status === 'active' ? 'bg-emerald-100 text-[#0B7A4B]' : 'bg-slate-200 text-slate-500'
                        }`}>
                          {cat.status === 'active' ? 'Aktif' : 'Segera Hadir'}
                        </span>
                      </div>
                      <span className="font-bold text-[#0B7A4B]">{cat.claims_count} klaim • {cat.redemption_rate}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
                      <div className="h-full bg-[#0B7A4B] rounded-full" style={{ width: `${Math.max(cat.status === 'active' ? 12 : 0, cat.redemption_rate)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* MG-03 Pertumbuhan Wilayah */}
            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
              <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <Compass className="w-4 h-4 text-[#0B7A4B]" />
                Pertumbuhan Wilayah Per Kota (MG-03)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] text-slate-400 uppercase border-b border-slate-100">
                    <tr>
                      <th className="py-2">Kota</th>
                      <th className="py-2">Mitra / Cabang</th>
                      <th className="py-2">Klaim</th>
                      <th className="py-2">Konversi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.regional_growth.map((r) => (
                      <tr key={r.city}>
                        <td className="py-2.5 font-bold text-slate-900">{r.city}</td>
                        <td className="py-2.5 text-slate-600">{r.partners_count} / {r.branches_count}</td>
                        <td className="py-2.5 font-semibold text-slate-800">{r.claims_count}</td>
                        <td className="py-2.5 font-extrabold text-[#0B7A4B]">{r.conversion_rate}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* MG-06 Strategic Decisions */}
          <div className={`grid gap-5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
            <form onSubmit={handleLogDecision} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 h-fit">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0B7A4B]" />
                <h2 className="font-extrabold text-slate-900 text-sm">Catat Keputusan Strategis (MG-06)</h2>
              </div>
              <input
                type="text"
                required
                value={decisionForm.title}
                onChange={(e) => setDecisionForm({ ...decisionForm, title: e.target.value })}
                placeholder="Judul keputusan strategis"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <CustomSelect
                value={decisionForm.decision_type}
                onChange={(v) => setDecisionForm({ ...decisionForm, decision_type: v })}
                ariaLabel="Tipe Keputusan"
                size="sm"
                options={[
                  { value: 'expansion', label: 'Ekspansi Wilayah' },
                  { value: 'category_activation', label: 'Aktivasi Kategori' },
                  { value: 'quota_policy', label: 'Kebijakan Kuota & Gratis' },
                  { value: 'partnership', label: 'Kemitraan Strategis' },
                ]}
              />
              <input
                type="text"
                value={decisionForm.target_region}
                onChange={(e) => setDecisionForm({ ...decisionForm, target_region: e.target.value })}
                placeholder="Target wilayah"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <textarea
                required
                rows={3}
                value={decisionForm.summary}
                onChange={(e) => setDecisionForm({ ...decisionForm, summary: e.target.value })}
                placeholder="Ringkasan arahan strategis & target pencapaian..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-xs cursor-pointer"
              >
                Simpan Keputusan Eksekutif
              </button>
            </form>

            <div className={`${isMobileView ? '' : 'col-span-2'} space-y-3`}>
              <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0B7A4B]" />
                Log Keputusan Strategis Manajemen
              </h2>
              {data.decisions.map((d) => (
                <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase">
                      {d.decision_type.replace('_', ' ')} • {d.status}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      {d.target_region || 'Nasional'} • {formatDateTimeId(d.decided_at || '')}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                    {d.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{d.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
