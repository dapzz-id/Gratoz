import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Lock,
  Mail,
  MapPin,
  Megaphone,
  PauseCircle,
  PlayCircle,
  Plus,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { CustomSelect } from '../../components/CustomSelect';
import { GratozLogo } from '../../components/GratozLogo';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { MarketingCampaign, PartnerProspect } from '../../types/gratoz';

interface MarketingOverviewResponse {
  kpi: {
    total_prospects: number;
    negotiating_count: number;
    ready_to_activate: number;
    active_partners: number;
    active_campaigns: number;
    covered_cities: number;
  };
  stage_counts: {
    prospek: number;
    dihubungi: number;
    negosiasi: number;
    siap_aktif: number;
    ditolak: number;
  };
  prospects: PartnerProspect[];
  campaigns: MarketingCampaign[];
  city_coverage: { city: string; partners_count: number; branches_count: number }[];
  partner_relations: {
    id: number;
    name: string;
    category_focus: string;
    business_type: string;
    status: string;
    rating: number;
    active_offers_count: number;
    total_claims_count: number;
    redeemed_count: number;
  }[];
}

type MarketingTab = 'pipeline' | 'coverage' | 'campaigns';

const STAGE_LABEL: Record<string, string> = {
  prospek: 'Prospek Baru',
  dihubungi: 'Sudah Dihubungi',
  negosiasi: 'Negosiasi Manfaat',
  siap_aktif: 'Siap Aktif',
  ditolak: 'Dibatalkan',
};

export function MarketingPortalPage() {
  const { user, loginWithPassword, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isAuthorized = user?.role === 'marketing' || user?.role === 'admin';
  const [tab, setTab] = useState<MarketingTab>('pipeline');
  const [data, setData] = useState<MarketingOverviewResponse | null>(null);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  const [newProspect, setNewProspect] = useState({
    business_name: '',
    category_slug: 'food',
    city: 'Bekasi',
    contact_name: '',
    contact_phone: '',
    estimated_monthly_quota: 200,
    notes: '',
  });

  const [newCampaign, setNewCampaign] = useState({
    title: '',
    category_slug: 'food',
    city: '',
    channel: 'app_banner',
    target_claims: 300,
    budget_note: '',
  });

  const loadOverview = async () => {
    if (!isAuthorized) return;
    try {
      const res = await apiRequest<MarketingOverviewResponse>('/operations/marketing/overview');
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat Portal Marketing', 'error');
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
        showToast(err instanceof Error ? err.message : 'Login Marketing gagal', 'error');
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
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#0B7A4B] text-[10px] font-extrabold uppercase">
              GRATOZ Operations
            </span>
            <h1 className="text-xl font-extrabold text-slate-900">Portal Marketing & Partnership</h1>
            <p className="text-xs text-slate-500">
              Kelola prospek mitra FOOD & FUN, keseimbangan sebaran kota, dan kampanye promosi.
            </p>
          </div>
          <form onSubmit={handleLogin} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Tim Marketing</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="Email akun marketing"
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
              className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer"
            >
              {loggingIn ? 'Memverifikasi...' : 'Masuk Portal Marketing'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handleAddProspect = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/operations/marketing/prospects', {
        method: 'POST',
        body: JSON.stringify(newProspect),
      });
      showToast(res.message, 'success');
      setNewProspect({
        business_name: '',
        category_slug: 'food',
        city: 'Bekasi',
        contact_name: '',
        contact_phone: '',
        estimated_monthly_quota: 200,
        notes: '',
      });
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah prospek', 'error');
    }
  };

  const handleUpdateStage = async (prospectId: number, stage: string) => {
    try {
      const res = await apiRequest<{ message: string }>(`/operations/marketing/prospects/${prospectId}`, {
        method: 'PATCH',
        body: JSON.stringify({ stage }),
      });
      showToast(res.message, 'success');
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah stage prospek', 'error');
    }
  };

  const handleAddCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiRequest<{ message: string }>('/operations/marketing/campaigns', {
        method: 'POST',
        body: JSON.stringify(newCampaign),
      });
      showToast(res.message, 'success');
      setNewCampaign({
        title: '',
        category_slug: 'food',
        city: '',
        channel: 'app_banner',
        target_claims: 300,
        budget_note: '',
      });
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat kampanye', 'error');
    }
  };

  const handleToggleCampaign = async (c: MarketingCampaign) => {
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    try {
      const res = await apiRequest<{ message: string }>(`/operations/marketing/campaigns/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      showToast(res.message, 'success');
      loadOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah kampanye', 'error');
    }
  };

  return (
    <div className={`max-w-7xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      {/* Forest-Green + Golden Header matching Blueprint Operations */}
      <div className={`bg-gradient-to-br from-[#044B2F] via-[#065F3B] to-[#0B7A4B] text-white shadow-md flex flex-col gap-3 ${isMobileView ? 'rounded-2xl p-4' : 'rounded-3xl p-6'}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-[#F5B700] text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
              <Megaphone className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className={`${isMobileView ? 'text-base' : 'text-xl'} font-extrabold`}>
                Marketing & Partnership Operations
              </h1>
              <p className="text-xs text-emerald-100">
                Akuisisi mitra FOOD & FUN, keseimbangan sebaran wilayah, & aktivasi kampanye (MP-01..07).
              </p>
            </div>
          </div>
          {!isMobileView && (
            <Link
              to="/management"
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold shrink-0"
            >
              Lihat Management →
            </Link>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      {data && (
        <div className={`grid gap-3 ${isMobileView ? 'grid-cols-2' : 'grid-cols-4'}`}>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Total Prospek Pipeline</p>
            <p className="text-2xl font-extrabold text-[#0B7A4B] mt-1">{data.kpi.total_prospects}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{data.kpi.negotiating_count} negosiasi / kontak</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Siap Onboarding</p>
            <p className="text-2xl font-extrabold text-[#D99B00] mt-1">{data.kpi.ready_to_activate}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Kandidat tervalidasi GRATIS</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Mitra & Sebaran Kota</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {data.kpi.active_partners} <span className="text-xs font-bold text-slate-500">di {data.kpi.covered_cities} kota</span>
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Jaringan aktif FOOD & FUN</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <p className="text-[11px] font-semibold text-slate-500">Kampanye Aktif</p>
            <p className="text-2xl font-extrabold text-[#0B7A4B] mt-1">{data.kpi.active_campaigns}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Promosi ekosistem berjalan</p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
        {[
          { id: 'pipeline' as const, label: 'Pipeline Akuisisi Mitra', icon: UserCheck },
          { id: 'coverage' as const, label: 'Relasi & Keseimbangan Kota', icon: MapPin },
          { id: 'campaigns' as const, label: 'Kampanye Promosi', icon: TrendingUp },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap flex items-center gap-1.5 cursor-pointer transition ${
                tab === t.id ? 'bg-[#0B7A4B] text-white' : 'bg-white border border-slate-200 text-slate-600'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'pipeline' && data && (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          <form onSubmit={handleAddProspect} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 h-fit">
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#0B7A4B]" />
              <h2 className="font-extrabold text-slate-900 text-sm">Tambah Prospek Mitra Baru</h2>
            </div>
            <input
              type="text"
              required
              value={newProspect.business_name}
              onChange={(e) => setNewProspect({ ...newProspect, business_name: e.target.value })}
              placeholder="Nama Usaha (mis. Bakmi Nusantara — Kemang)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <CustomSelect
                value={newProspect.category_slug}
                onChange={(v) => setNewProspect({ ...newProspect, category_slug: v })}
                ariaLabel="Kategori"
                size="sm"
                options={[
                  { value: 'food', label: 'FOOD' },
                  { value: 'fun', label: 'FUN' },
                ]}
              />
              <input
                type="text"
                required
                value={newProspect.city}
                onChange={(e) => setNewProspect({ ...newProspect, city: e.target.value })}
                placeholder="Kota"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={newProspect.contact_name}
                onChange={(e) => setNewProspect({ ...newProspect, contact_name: e.target.value })}
                placeholder="Nama PIC / Pemilik"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
              <input
                type="text"
                value={newProspect.contact_phone}
                onChange={(e) => setNewProspect({ ...newProspect, contact_phone: e.target.value })}
                placeholder="No. WhatsApp PIC"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={newProspect.notes}
              onChange={(e) => setNewProspect({ ...newProspect, notes: e.target.value })}
              placeholder="Catatan penawaran & kesiapan kuota gratis..."
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-xs cursor-pointer"
            >
              Simpan Prospek
            </button>
          </form>

          <div className={`${isMobileView ? '' : 'col-span-2'} space-y-3`}>
            {data.prospects.map((p) => (
              <div key={p.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                        p.category_slug === 'fun' ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-[#0B7A4B]'
                      }`}>
                        {p.category_slug.toUpperCase()}
                      </span>
                      <span className="text-xs font-bold text-slate-500">{p.city}</span>
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-sm mt-1">{p.business_name}</h3>
                    <p className="text-xs text-slate-500">
                      PIC: {p.contact_name} {p.contact_phone ? `(${p.contact_phone})` : ''} • Estimasi kuota: {p.estimated_monthly_quota}/bln
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                    {STAGE_LABEL[p.stage] || p.stage}
                  </span>
                </div>
                {p.notes && <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl">{p.notes}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(['prospek', 'dihubungi', 'negosiasi', 'siap_aktif', 'ditolak'] as const).map((stg) => (
                    <button
                      key={stg}
                      type="button"
                      onClick={() => handleUpdateStage(p.id, stg)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                        p.stage === stg
                          ? 'bg-[#0B7A4B] text-white'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                      }`}
                    >
                      {STAGE_LABEL[stg]}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'coverage' && data && (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#0B7A4B]" />
              Sebaran Mitra per Kota (MP-06)
            </h2>
            <div className="space-y-2">
              {data.city_coverage.map((c) => (
                <div key={c.city} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">{c.city}</span>
                  <span className="text-slate-600">
                    <strong className="text-[#0B7A4B]">{c.partners_count}</strong> mitra • {c.branches_count} cabang aktif
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
            <h2 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#0B7A4B]" />
              Relasi Mitra Aktif Teratas (MP-05)
            </h2>
            <div className="space-y-2">
              {data.partner_relations.slice(0, 8).map((p) => (
                <div key={p.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{p.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {p.category_focus.toUpperCase()} • {p.active_offers_count} penawaran aktif
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-extrabold text-[#0B7A4B]">{p.total_claims_count} klaim</p>
                    <p className="text-[10px] text-slate-500">{p.redeemed_count} ditebus</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'campaigns' && data && (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          <form onSubmit={handleAddCampaign} className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 h-fit">
            <h2 className="font-extrabold text-slate-900 text-sm">Buat Kampanye Promosi (MP-07)</h2>
            <input
              type="text"
              required
              value={newCampaign.title}
              onChange={(e) => setNewCampaign({ ...newCampaign, title: e.target.value })}
              placeholder="Judul kampanye"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <CustomSelect
                value={newCampaign.category_slug}
                onChange={(v) => setNewCampaign({ ...newCampaign, category_slug: v })}
                ariaLabel="Kategori"
                size="sm"
                options={[
                  { value: 'food', label: 'FOOD' },
                  { value: 'fun', label: 'FUN' },
                  { value: 'all', label: 'Semua' },
                ]}
              />
              <input
                type="text"
                value={newCampaign.city}
                onChange={(e) => setNewCampaign({ ...newCampaign, city: e.target.value })}
                placeholder="Kota (opsional)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <input
              type="number"
              min={10}
              value={newCampaign.target_claims}
              onChange={(e) => setNewCampaign({ ...newCampaign, target_claims: Number(e.target.value) })}
              placeholder="Target Klaim"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-xs cursor-pointer"
            >
              Luncurkan Kampanye
            </button>
          </form>

          <div className={`${isMobileView ? '' : 'col-span-2'} space-y-3`}>
            {data.campaigns.map((c) => {
              const pct = c.target_claims > 0 ? Math.min(100, Math.round((c.achieved_claims / c.target_claims) * 100)) : 0;
              return (
                <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-emerald-100 text-[#0B7A4B]">
                        {c.category_slug.toUpperCase()} {c.city ? `• ${c.city}` : '• Nasional'}
                      </span>
                      <h3 className="font-extrabold text-slate-900 text-sm mt-1">{c.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleCampaign(c)}
                      className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {c.status === 'active' ? <PauseCircle className="w-3.5 h-3.5" /> : <PlayCircle className="w-3.5 h-3.5" />}
                      {c.status === 'active' ? 'Jeda' : 'Aktifkan'}
                    </button>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full bg-[#F5B700] rounded-full" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="text-xs text-slate-500">
                    Realisasi: <strong>{c.achieved_claims}</strong> / {c.target_claims} klaim ({pct}%)
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
