import type { MarketingCampaign, PartnerProspect } from '../../types/gratoz';

export interface PartnerRelationRow {
  id: number;
  owner_id?: number;
  name: string;
  slug: string;
  category_focus: string;
  business_type: string;
  status: string;
  rating: number;
  review_count?: number;
  logo_url?: string | null;
  cover_url?: string | null;
  phone?: string | null;
  description?: string | null;
  created_at?: string;
  offers_count?: number;
  active_offers_count: number;
  total_claims_count: number;
  redeemed_count: number;
  owner?: { id: number; name: string; email?: string | null; phone?: string | null } | null;
  branches?: {
    id: number;
    partner_id: number;
    city: string;
    district?: string | null;
    address: string;
    phone?: string | null;
  }[];
  offers?: {
    id: number;
    partner_id: number;
    title: string;
    slug: string;
    benefit_label: string;
    quota_total: number;
    quota_remaining: number;
    starts_at?: string | null;
    ends_at?: string | null;
    image_url?: string | null;
    status: string;
  }[];
}

export interface MarketingOverviewResponse {
  kpi: {
    total_prospects: number;
    negotiating_count: number;
    ready_to_activate: number;
    active_partners: number;
    active_campaigns: number;
    covered_cities: number;
    total_members?: number;
    new_members_today?: number;
    member_growth_pct?: number;
    total_active_offers?: number;
    redeemed_vouchers_30d?: number;
    active_vouchers_30d?: number;
    expired_vouchers_30d?: number;
    total_vouchers_30d?: number;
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
  partner_relations: PartnerRelationRow[];
}

export type MarketingView =
  | 'dashboard'
  | 'prospects'
  | 'partners'
  | 'campaigns'
  | 'coverage';

export const STAGE_META: Record<
  PartnerProspect['stage'],
  { label: string; short: string; cls: string; score: number }
> = {
  prospek: { label: 'Baru', short: 'Baru', cls: 'bg-sky-100 text-sky-800', score: 40 },
  dihubungi: { label: 'Dalam Proses', short: 'Proses', cls: 'bg-blue-100 text-blue-800', score: 62 },
  negosiasi: { label: 'Dalam Proses', short: 'Proses', cls: 'bg-indigo-100 text-indigo-800', score: 78 },
  siap_aktif: { label: 'Siap Aktivasi', short: 'Siap Aktivasi', cls: 'bg-amber-100 text-amber-800', score: 92 },
  ditolak: { label: 'Dibatalkan', short: 'Batal', cls: 'bg-rose-100 text-rose-700', score: 15 },
};

export function computePotentialScore(p: PartnerProspect): number {
  const base = STAGE_META[p.stage]?.score ?? 50;
  const quotaBonus = p.estimated_monthly_quota >= 400 ? 8 : p.estimated_monthly_quota >= 200 ? 5 : 2;
  return Math.min(99, Math.max(10, base + quotaBonus));
}

export function getCategoryThumb(categorySlug?: string, text?: string): string {
  const hay = `${categorySlug || ''} ${text || ''}`.toLowerCase();
  if (hay.includes('karaoke') || hay.includes('nyanyi') || hay.includes('sing')) return '/images/karaoke-fun.jpg';
  if (hay.includes('biliar') || hay.includes('billiard') || hay.includes('cue')) return '/images/biliar-fun.jpg';
  if (hay.includes('spa') || hay.includes('relaks') || hay.includes('care')) return '/images/spa-lounge.jpg';
  if (hay.includes('wahana') || hay.includes('taman') || hay.includes('splash')) return '/images/wahana-fun.jpg';
  if (hay.includes('kopi') || hay.includes('kafe') || hay.includes('coffee')) return '/images/kopi-susu.jpg';
  if (hay.includes('matcha') || hay.includes('teh')) return '/images/matcha-latte.jpg';
  if (hay.includes('dimsum')) return '/images/dimsum-sore.jpg';
  if (hay.includes('mie') || hay.includes('bakso')) return '/images/mie-ayam.jpg';
  if (hay.includes('fun')) return '/images/karaoke-fun.jpg';
  return '/images/ayam-geprek.jpg';
}

export function toWaHref(phone?: string | null): string | null {
  const digits = (phone || '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith('0') ? `62${digits.slice(1)}` : digits}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]) {
  const esc = (v: string | number | null | undefined) => {
    const s = String(v ?? '');
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function EmeraldWaveSvg({ idPrefix = 'mktWave' }: { idPrefix?: string }) {
  return (
    <svg
      viewBox="0 0 420 120"
      fill="none"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${idPrefix}B`} x1="180" y1="0" x2="420" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34D399" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.48" />
        </linearGradient>
        <linearGradient id={`${idPrefix}D`} x1="0" y1="120" x2="260" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#023F27" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d="M0 84C90 104 190 62 292 86C352 100 390 58 420 34V120H0V84Z" fill={`url(#${idPrefix}B)`} />
      <path d="M0 0H120C82 22 50 62 0 106V0Z" fill={`url(#${idPrefix}D)`} />
    </svg>
  );
}
