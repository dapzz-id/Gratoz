import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgePercent,
  BarChart3,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Coins,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Filter,
  Flower2,
  Gamepad2,
  Gift,
  Handshake,
  MapPin,
  MessageCircle,
  Mic,
  Phone,
  Plus,
  PlusCircle,
  Search,
  SquarePen,
  Star,
  StickyNote,
  Target,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateId } from '../../utils/format';
import {
  KpiGiftBlueSvg,
  KpiGrowthBarsSvg,
  KpiStoreSvg,
  KpiUsersGreenSvg,
  KpiVoucherPercentSvg,
  PartnerChecklistHandshakeSvg,
  PartnerStoreCheck3DSvg,
  PartnerStoreCheckOutlineSvg,
  PartnerStoreOutlineWhiteSvg,
} from './MarketingHeroArtwork.tsx';
import {
  downloadCsv,
  getCategoryThumb,
  type PartnerRelationRow,
  toWaHref,
} from './MarketingTypes.tsx';

interface PartnersModuleProps {
  partners: PartnerRelationRow[];
  totalActiveOffers: number;
  redeemedVouchers30d: number;
  memberGrowthPct: number;
  onAddNewPartnerProspect: () => void;
}

type PartnerDetailTab = 'summary' | 'program' | 'perf' | 'coop' | 'contact' | 'notes';
const PAGE_SIZE = 5;

export function PartnersModule({
  partners,
  totalActiveOffers,
  redeemedVouchers30d,
  memberGrowthPct,
  onAddNewPartnerProspect,
}: PartnersModuleProps) {
  const { user, isMobileView } = useAuth();
  const { showToast } = useToast();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<PartnerDetailTab>('summary');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | 'food' | 'fun'>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const selected = useMemo(
    () => (selectedId ? partners.find((p) => p.id === selectedId) || null : null),
    [partners, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return partners.filter((p) => {
      if (catFilter !== 'all' && p.category_focus !== catFilter && p.category_focus !== 'both') {
        return false;
      }
      if (!q) return true;
      const city = p.branches?.[0]?.city || '';
      return (
        p.name.toLowerCase().includes(q) ||
        p.business_type.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q)
      );
    });
  }, [partners, search, catFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const foodCount = partners.filter((p) => p.category_focus === 'food' || p.category_focus === 'both').length;
  const funCount = partners.filter((p) => p.category_focus === 'fun' || p.category_focus === 'both').length;

  const handleExport = () => {
    downloadCsv(
      'daftar-mitra-aktif-gratoz.csv',
      ['ID Mitra', 'Nama Mitra', 'Kategori', 'Jenis Usaha', 'Kota', 'Status', 'Program Aktif', 'Total Klaim', 'Voucher Terpakai', 'Rating'],
      filtered.map((p) => [
        `MT-${String(p.id).padStart(5, '0')}`,
        p.name,
        p.category_focus.toUpperCase(),
        p.business_type,
        p.branches?.[0]?.city || '-',
        p.status,
        p.active_offers_count,
        p.total_claims_count,
        p.redeemed_count,
        p.rating.toFixed(1),
      ])
    );
    showToast('Daftar mitra aktif berhasil diunduh (CSV).', 'success');
  };

  // DETAIL VIEW (Matches Reference Image pixel-for-pixel)
  if (selected) {
    const primaryBranch = selected.branches?.[0] || null;
    const cityLabel = primaryBranch
      ? `${primaryBranch.district ? `${primaryBranch.district}, ` : ''}${primaryBranch.city}`
      : 'Indonesia';
    const partnerPhone = selected.phone || primaryBranch?.phone || selected.owner?.phone || '';
    const waHref = toWaHref(partnerPhone);
    const activeOffers = selected.offers || [];
    const partnerCode = `MT-${String(selected.id).padStart(6, '0')}`;
    const hayDet = `${selected.category_focus} ${selected.business_type} ${selected.name}`.toLowerCase();
    const DetCatIcon = hayDet.includes('karaoke') || hayDet.includes('sing')
      ? Mic
      : hayDet.includes('biliar') || hayDet.includes('billiard') || hayDet.includes('cue')
      ? Gamepad2
      : hayDet.includes('spa') || hayDet.includes('relaks') || hayDet.includes('care')
      ? Flower2
      : hayDet.includes('kopi') || hayDet.includes('kafe') || hayDet.includes('coffee') || hayDet.includes('matcha') || hayDet.includes('teh')
      ? Coffee
      : Utensils;

    const handleCopyCode = async () => {
      try {
        await navigator.clipboard.writeText(partnerCode);
        showToast(`ID Mitra ${partnerCode} disalin.`, 'success');
      } catch {
        showToast(`ID Mitra: ${partnerCode}`, 'info');
      }
    };

    const tabs: Array<{ key: PartnerDetailTab; label: string; icon: typeof FileText }> = [
      { key: 'summary', label: 'Ringkasan', icon: FileText },
      { key: 'program', label: 'Program', icon: Gift },
      { key: 'perf', label: 'Performa', icon: BarChart3 },
      { key: 'coop', label: 'Kerja Sama', icon: Handshake },
      { key: 'contact', label: 'Kontak & Tim', icon: Users },
      { key: 'notes', label: 'Catatan', icon: StickyNote },
    ];

    const waGreenSvg = (cls = 'w-4 h-4') => (
      <svg viewBox="0 0 24 24" fill="currentColor" className={cls} aria-hidden="true">
        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
      </svg>
    );

    const activeProgramCard = (
      <div className="bg-white rounded-2xl border border-slate-200/85 p-4 shadow-2xs space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className={`${isMobileView ? 'text-[12px]' : 'text-[17px]'} font-extrabold text-slate-900 flex items-center gap-2`}>
            <Gift className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B]`} />
            Program yang Berjalan
          </h4>
          <Link
            to="/business"
            className={`gratoz-press rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/45 text-[#044B2F] font-extrabold inline-flex items-center gap-1 shrink-0 transition ${
              isMobileView ? 'px-2.5 py-1 text-[10px]' : 'px-3.5 py-1.5 text-[12px]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah Program
          </Link>
        </div>
        {activeOffers.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center">Belum ada penawaran aktif.</p>
        ) : (
          activeOffers.slice(0, 2).map((o) => {
            const used = Math.max(0, o.quota_total - o.quota_remaining);
            const pct = o.quota_total > 0 ? ((used / o.quota_total) * 100).toFixed(1).replace('.', ',') : '0';
            const barPct = o.quota_total > 0 ? Math.min(100, Math.round((used / o.quota_total) * 100)) : 0;
            return (
              <Link
                key={o.id}
                to={`/offers/${o.slug}`}
                className={`flex items-center gap-3 p-2.5 rounded-2xl bg-white hover:bg-emerald-50/40 border border-slate-100 transition ${
                  isMobileView ? '' : 'shadow-[0_2px_10px_-8px_rgba(15,23,42,0.18)]'
                }`}
              >
                <img
                  src={o.image_url || getCategoryThumb(selected.category_focus, o.title)}
                  alt={o.title}
                  className={`${
                    isMobileView ? 'w-[74px] h-[56px]' : 'w-[104px] h-[74px]'
                  } rounded-xl object-cover shrink-0 border border-slate-100`}
                />
                <div className="flex-1 min-w-0 space-y-0.5">
                  <p className={`${isMobileView ? 'text-[12px]' : 'text-[14.5px]'} font-extrabold text-slate-900 truncate leading-snug`}>
                    {o.title}
                  </p>
                  <p className={`${isMobileView ? 'text-[9.5px]' : 'text-[11.5px]'} text-slate-600 truncate`}>
                    {o.benefit_label}
                  </p>
                  <p className={`${isMobileView ? 'text-[9px]' : 'text-[11px]'} text-slate-600 inline-flex items-center gap-1 truncate`}>
                    <Calendar className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span>s.d. {formatDateId(o.ends_at)}</span>
                  </p>
                  <p className={`${isMobileView ? 'text-[9px]' : 'text-[11px]'} text-slate-600 flex items-center gap-1 truncate`}>
                    <Users className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span>Kuota: {o.quota_total} voucher</span>
                  </p>
                </div>
                <div
                  className={`shrink-0 rounded-xl bg-[#EEFBF3] border border-emerald-100 px-3 py-2 space-y-1 ${
                    isMobileView ? 'w-[108px]' : 'w-[138px]'
                  }`}
                >
                  <p className={`${isMobileView ? 'text-[8.5px]' : 'text-[10.5px]'} font-bold text-slate-600`}>
                    Realisasi
                  </p>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className={`${isMobileView ? 'text-[11px]' : 'text-[13.5px]'} font-extrabold text-slate-900 tabular-nums`}>
                      {used} <span className="text-[10px] font-semibold text-slate-500">/ {o.quota_total}</span>
                    </span>
                    <span className={`${isMobileView ? 'text-[8.5px]' : 'text-[10.5px]'} font-bold text-[#044B2F]`}>
                      ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#22C55E]"
                      style={{ width: `${Math.max(barPct > 0 ? 6 : 0, barPct)}%` }}
                    />
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </Link>
            );
          })
        )}
      </div>
    );

    const cooperationCard = (
      <div className="bg-white rounded-2xl border border-slate-200/85 p-4 sm:p-5 shadow-2xs space-y-3">
        <h4 className={`${isMobileView ? 'text-[12px]' : 'text-[17px]'} font-extrabold text-slate-900 flex items-center gap-2`}>
          <FileText className={`${isMobileView ? 'w-4 h-4' : 'w-5 h-5'} text-[#0B7A4B]`} />
          Detail Kerja Sama
        </h4>
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${isMobileView ? 'gap-3 text-[10.5px]' : 'gap-4 text-[12.5px]'}`}>
          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-500 font-semibold">Bergabung Sejak</p>
                <p className="font-extrabold text-slate-900 mt-0.5">{formatDateId(selected.created_at)}</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <BadgePercent className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-500 font-semibold">Skema Program</p>
                <p className="font-bold text-slate-800 mt-0.5">Menu Gratis (sponsorship mitra)</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Coins className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-500 font-semibold">Kontribusi Mitra</p>
                <p className="text-slate-700 leading-snug mt-0.5">Penyediaan menu sesuai kuota &amp; jadwal program</p>
              </div>
            </div>
          </div>
          <div className="space-y-3 sm:border-l sm:border-slate-100 sm:pl-4">
            <div className="flex items-start gap-2.5">
              <Target className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-500 font-semibold">Tujuan Program</p>
                <p className="text-slate-700 leading-snug mt-0.5">
                  Promosi usaha, peningkatan kunjungan, dan akuisisi pelanggan baru.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <FileText className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0 mt-0.5" />
              <div>
                <p className="text-slate-500 font-semibold">Ketentuan Utama</p>
                <ul className="text-slate-700 leading-snug list-disc pl-4 space-y-0.5 mt-0.5">
                  <li>Tanpa syarat pembelian wajib</li>
                  <li>Berlaku sesuai jadwal program</li>
                  <li>Evaluasi performa tiap bulan</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    );

    const extraTabCard =
      detailTab === 'program' ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-4 space-y-2.5 shadow-2xs">
          <h4 className="text-sm font-extrabold text-slate-900">Semua Program Aktif ({activeOffers.length})</h4>
          {activeOffers.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">Belum ada program aktif.</p>
          ) : (
            activeOffers.map((o) => (
              <Link
                key={o.id}
                to={`/offers/${o.slug}`}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100 hover:bg-emerald-50/50 transition"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 truncate">{o.title}</p>
                  <p className="text-[11px] text-slate-500">
                    Sisa {o.quota_remaining}/{o.quota_total} • s.d. {formatDateId(o.ends_at)}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            ))
          )}
        </div>
      ) : detailTab === 'perf' ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-4 grid grid-cols-3 gap-2.5 text-center shadow-2xs">
          <div className="rounded-xl bg-emerald-50 p-3.5">
            <p className="text-xl font-extrabold text-[#044B2F]">{selected.redeemed_count}</p>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5">Voucher Dipakai</p>
          </div>
          <div className="rounded-xl bg-sky-50 p-3.5">
            <p className="text-xl font-extrabold text-sky-900">{selected.total_claims_count}</p>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5">Total Klaim</p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3.5">
            <p className="text-xl font-extrabold text-slate-900">
              {selected.total_claims_count > 0
                ? `${Math.round((selected.redeemed_count / selected.total_claims_count) * 100)}%`
                : '0%'}
            </p>
            <p className="text-[11px] font-bold text-slate-600 mt-0.5">Redemption</p>
          </div>
        </div>
      ) : detailTab === 'coop' ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-4 space-y-2 text-xs text-slate-700 leading-relaxed shadow-2xs">
          <h4 className="font-extrabold text-slate-900 text-sm">Prinsip Kerja Sama GRATOZ</h4>
          <p>• Seluruh penawaran berlabel GRATIS wajib diberikan murni tanpa minimal pembelian.</p>
          <p>• Pembelian tambahan di kasir mitra bersifat 100% sukarela.</p>
          <p>• Kuota &amp; jadwal operasional dapat disesuaikan pemilik mitra melalui portal GRATOZ Business.</p>
        </div>
      ) : detailTab === 'contact' ? (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-4 space-y-2 text-xs shadow-2xs">
          <h4 className="font-extrabold text-slate-900 text-sm">Kontak Pemilik &amp; Cabang</h4>
          <p className="text-slate-700">Pemilik: <strong>{selected.owner?.name || '-'}</strong></p>
          <p className="text-slate-700">Email: <strong>{selected.owner?.email || '-'}</strong></p>
          <p className="text-slate-700">Telepon: <strong>{selected.phone || primaryBranch?.phone || '-'}</strong></p>
          <p className="text-slate-500">Jumlah cabang aktif: {selected.branches?.length || 0}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/85 p-4 space-y-2 text-xs shadow-2xs">
          <h4 className="font-extrabold text-slate-900 text-sm">Deskripsi Mitra</h4>
          <p className="text-slate-600 leading-relaxed">
            {selected.description || 'Belum ada catatan atau deskripsi tambahan untuk mitra ini.'}
          </p>
        </div>
      );

    if (!isMobileView) {
      return (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => {
              setSelectedId(null);
              setDetailTab('summary');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#044B2F] hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Kembali ke Daftar Mitra Aktif
          </button>

          {/* Desktop Hero Banner */}
          <section
            className="relative overflow-hidden text-white rounded-[22px] px-8 py-5 min-h-[112px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
            style={{
              background:
                'linear-gradient(114deg, #056A3D 0%, #09884E 46%, #12A358 80%, #19B45A 100%)',
            }}
          >
            <svg
              viewBox="0 0 1200 130"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0H260C165 52 96 88 0 128V0Z" fill="#4ADE80" fillOpacity="0.32" />
              <path d="M0 44C95 72 175 104 245 130H0V44Z" fill="#045A38" fillOpacity="0.3" />
              <path d="M840 130C950 92 1070 48 1200 14V130H840Z" fill="#4ADE80" fillOpacity="0.36" />
              <path d="M980 130C1065 102 1138 72 1200 48V130H980Z" fill="#A3E635" fillOpacity="0.48" />
            </svg>

            <div className="relative z-10 flex items-center gap-6 min-w-0 flex-1">
              <PartnerStoreOutlineWhiteSvg className="w-[56px] h-[56px] shrink-0" />
              <span className="h-[60px] w-px bg-white/38 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[29px] font-black leading-tight tracking-tight text-white">
                  Detail Mitra &amp; Hubungan Kerja Sama
                </h2>
                <p className="text-[14px] text-emerald-50/95 font-medium">
                  Informasi mitra, program yang berjalan, performa, serta detail kerja sama dengan GRATOZ.
                </p>
              </div>
            </div>

            <PartnerChecklistHandshakeSvg className="relative z-10 w-[114px] h-[94px] shrink-0 mr-1 drop-shadow-[0_8px_16px_rgba(2,63,39,0.28)]" />
          </section>

          {/* Upper 3-Column Bento Row: Partner Card | Performa | Status Kemitraan */}
          <div className="grid grid-cols-[minmax(0,1.45fr)_minmax(0,0.88fr)_minmax(0,0.55fr)] gap-4 items-stretch">
            {/* Partner Identity Card */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex items-center gap-4 min-w-0">
              <img
                src={selected.logo_url || selected.cover_url || getCategoryThumb(selected.category_focus, selected.name)}
                alt={selected.name}
                className="w-[126px] h-[104px] rounded-2xl object-cover border border-slate-200/70 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-[20px] font-black text-slate-900 truncate leading-tight">
                    {selected.name}
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[10.5px] font-extrabold shrink-0 inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#DCFCE7]" />
                    {selected.status === 'active' ? 'Aktif' : selected.status}
                  </span>
                </div>
                <p className="text-[12.5px] text-slate-700 flex items-center gap-1.5 truncate">
                  <DetCatIcon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">
                    <span className="uppercase font-bold">{selected.category_focus}</span> – {selected.business_type}
                  </span>
                </p>
                <p className="text-[12.5px] text-slate-700 flex items-center gap-1.5 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{cityLabel}</span>
                </p>
                <p className="text-[12.5px] text-slate-700 flex items-center gap-1.5 truncate">
                  <User className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{selected.owner?.name || 'Pemilik Mitra'}</span>
                </p>
                <p className="text-[12.5px] font-semibold text-slate-800 flex items-center gap-1.5 truncate">
                  {waGreenSvg('w-3.5 h-3.5 text-[#16A34A] shrink-0')}
                  <span className="truncate">{partnerPhone || '-'}</span>
                </p>
              </div>
              <div className="shrink-0 pl-3.5 border-l border-slate-200 space-y-2 text-[11px] min-w-[132px]">
                <div>
                  <p className="text-slate-500 font-semibold">ID Mitra</p>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-50 hover:bg-emerald-50 border border-slate-200 font-mono font-bold text-slate-800 cursor-pointer"
                  >
                    <span>{partnerCode}</span>
                    <Copy className="w-3 h-3 text-[#0B7A4B]" />
                  </button>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">Bergabung Sejak</p>
                  <p className="font-bold text-slate-800 inline-flex items-center gap-1 mt-0.5 whitespace-nowrap">
                    <Calendar className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    {formatDateId(selected.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500 font-semibold">PIC Marketing</p>
                  <p className="font-bold text-slate-800 inline-flex items-center gap-1 mt-0.5 truncate max-w-[128px]">
                    <User className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">{user?.name?.split('(')[0]?.trim() || 'Marketing'}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Performa Card */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex flex-col justify-between gap-2.5 min-w-0">
              <h4 className="text-[15.5px] font-black text-slate-900 flex items-center gap-1.5">
                <BarChart3 className="w-5 h-5 text-[#0B7A4B]" />
                <span>Performa</span>
                <span className="text-[11.5px] font-semibold text-slate-500">(Total Mitra)</span>
              </h4>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#FFF9EB] py-2.5 px-1.5 flex flex-col items-center">
                  <KpiVoucherPercentSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[18px] font-black text-slate-900 leading-none tabular-nums">
                    {selected.redeemed_count}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-600 leading-tight mt-1">
                    Voucher Digunakan
                  </p>
                </div>
                <div className="rounded-xl bg-[#EEFBF3] py-2.5 px-1.5 flex flex-col items-center">
                  <KpiUsersGreenSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[18px] font-black text-slate-900 leading-none tabular-nums">
                    {selected.total_claims_count}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-600 leading-tight mt-1">
                    Total Klaim
                  </p>
                </div>
                <div className="rounded-xl bg-[#FFF9EB] py-2.5 px-1.5 flex flex-col items-center">
                  <Star className="w-6 h-6 text-[#F5B700] fill-[#FEF08A] mb-1" />
                  <p className="text-[18px] font-black text-slate-900 leading-none tabular-nums">
                    {selected.rating.toFixed(1).replace('.', ',')}
                  </p>
                  <p className="text-[10px] font-semibold text-slate-600 leading-tight mt-1">
                    Rating Member
                  </p>
                </div>
              </div>
            </div>

            {/* Status Kemitraan Card */}
            <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-4 flex flex-col justify-between gap-2 min-w-0">
              <p className="text-[15px] font-black text-slate-900 flex items-center gap-1.5 leading-tight">
                <Handshake className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span>Status Kemitraan</span>
              </p>
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[13px] font-extrabold w-fit">
                <CheckCircle2 className="w-4 h-4 fill-[#0B7A4B] text-[#DCFCE7]" />
                {selected.status === 'active' ? 'Aktif' : selected.status}
              </span>
              <p className="text-[12px] text-slate-600 leading-snug">
                Program berjalan sesuai kesepakatan.
              </p>
            </div>
          </div>

          {/* Middle 2-Column Workspace */}
          <div className="grid grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] gap-4 items-start">
            <div className="space-y-4 min-w-0">
              {/* 6-Tab Icon Bar */}
              <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs p-1.5 grid grid-cols-6 gap-1">
                {tabs.map((t) => {
                  const Icon = t.icon;
                  const active = detailTab === t.key;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setDetailTab(t.key)}
                      className={`gratoz-press py-2 px-1 rounded-xl flex flex-col items-center gap-1 text-[11px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                        active
                          ? 'bg-[#0B6B43] text-white shadow-sm'
                          : 'text-slate-700 hover:bg-emerald-50/70'
                      }`}
                    >
                      <Icon className={`w-4.5 h-4.5 ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              {detailTab === 'summary' ? activeProgramCard : extraTabCard}
            </div>

            {cooperationCard}
          </div>

          {/* Bottom 3-Button Full-Width Action Bar */}
          <div className="grid grid-cols-3 gap-4 pt-1 pb-2">
            {waHref ? (
              <a
                href={waHref}
                target="_blank"
                rel="noreferrer"
                className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[2px] border-[#0B7A4B]/70 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs transition"
              >
                {waGreenSvg('w-5 h-5 text-[#16A34A] shrink-0')}
                <span>Kirim Pesan</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => showToast('Nomor WhatsApp mitra belum tersedia.', 'info')}
                className="py-3.5 px-6 rounded-full bg-white border-[2px] border-slate-200 text-slate-500 text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {waGreenSvg('w-5 h-5 shrink-0')}
                <span>Kirim Pesan</span>
              </button>
            )}
            <a
              href={partnerPhone ? `tel:${partnerPhone}` : undefined}
              onClick={(e) => {
                if (!partnerPhone) {
                  e.preventDefault();
                  showToast('Nomor telepon mitra belum tersedia.', 'info');
                }
              }}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[2px] border-[#0B7A4B]/70 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs transition"
            >
              <Phone className="w-5 h-5 text-[#0B7A4B]" />
              <span>Telepon</span>
            </a>
            <Link
              to="/business"
              className="gratoz-press py-3.5 px-6 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-md transition"
            >
              <SquarePen className="w-5 h-5" />
              <span>Update Program</span>
            </Link>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setDetailTab('summary');
          }}
          className="inline-flex items-center gap-1.5 text-[11.5px] font-extrabold text-[#044B2F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Daftar Mitra Aktif
        </button>

        {/* Seamless Diagonal Emerald Hero + Overlapping White Partner Info Sheet */}
        <div
          className={`${
            isMobileView ? '-mx-3.5 rounded-none' : 'rounded-3xl overflow-hidden shadow-md'
          }`}
        >
          <section
            className={`relative overflow-hidden text-white ${
              isMobileView ? 'px-4 pt-3.5 pb-8' : 'px-7 pt-5 pb-10'
            }`}
            style={{
              background:
                'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
            }}
          >
            <svg
              viewBox="0 0 420 120"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="ptdRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                  <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
                </linearGradient>
                <linearGradient id="ptdRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
                </linearGradient>
              </defs>
              <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#ptdRibL)" />
              <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#ptdRibR)" />
            </svg>

            <div className="relative z-10 flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PartnerStoreOutlineWhiteSvg className="w-9 h-9 sm:w-11 sm:h-11 shrink-0" />
                <div className="min-w-0 space-y-0.5">
                  <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                    Detail Mitra &amp; Hubungan Kerja Sama
                  </h2>
                  <p className="text-[10px] sm:text-xs text-emerald-50/92 leading-snug">
                    Informasi mitra, program yang berjalan, performa, serta detail kerja sama dengan GRATOZ.
                  </p>
                </div>
              </div>
              <PartnerChecklistHandshakeSvg className="w-[70px] h-[64px] sm:w-[86px] sm:h-[78px] shrink-0 -mr-1" />
            </div>
          </section>

          {/* Overlapping White Partner Info Card (2 Columns matching reference) */}
          <div
            className={`relative z-10 -mt-5 bg-white ${
              isMobileView ? 'rounded-t-[24px] px-3 pt-3 pb-3' : 'rounded-t-[28px] px-5 pt-4 pb-4'
            } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] border-b border-slate-100`}
          >
            <div className="flex items-start gap-2.5">
              <img
                src={selected.logo_url || selected.cover_url || getCategoryThumb(selected.category_focus, selected.name)}
                alt={selected.name}
                className="w-[74px] h-[74px] sm:w-[88px] sm:h-[88px] rounded-2xl object-cover border border-slate-200/70 shadow-2xs shrink-0"
              />

              {/* Left Main Details */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="font-extrabold text-[14px] sm:text-base text-slate-900 truncate leading-tight">
                    {selected.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold shrink-0 inline-flex items-center gap-0.5">
                    <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#DCFCE7]" />
                    {selected.status === 'active' ? 'Aktif' : selected.status}
                  </span>
                </div>
                <p className="text-[10.5px] text-slate-700 flex items-center gap-1 truncate">
                  <DetCatIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">
                    <span className="uppercase font-bold">{selected.category_focus}</span> – {selected.business_type}
                  </span>
                </p>
                <p className="text-[10.5px] text-slate-700 flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{cityLabel}</span>
                </p>
                <p className="text-[10.5px] text-slate-700 flex items-center gap-1 truncate">
                  <User className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{selected.owner?.name || 'Pemilik Mitra'}</span>
                </p>
                <p className="text-[10.5px] font-semibold text-slate-700 flex items-center gap-1 truncate">
                  <Phone className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{partnerPhone || '-'}</span>
                </p>
              </div>

              {/* Right Meta Column */}
              <div className="shrink-0 pl-2.5 border-l border-slate-100 space-y-1.5 text-[9.5px] max-w-[116px]">
                <div>
                  <p className="text-slate-400 font-semibold">ID Mitra</p>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-50 hover:bg-emerald-50 border border-slate-200 font-mono font-bold text-slate-800 cursor-pointer"
                  >
                    <span>{partnerCode}</span>
                    <Copy className="w-2.5 h-2.5 text-[#0B7A4B]" />
                  </button>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold">Bergabung Sejak</p>
                  <p className="font-bold text-slate-800 inline-flex items-center gap-1 mt-0.5 whitespace-nowrap">
                    <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                    {formatDateId(selected.created_at)}
                  </p>
                </div>
                <div>
                  <p className="text-slate-400 font-semibold">PIC Marketing</p>
                  <p className="font-bold text-slate-800 inline-flex items-center gap-1 mt-0.5 truncate max-w-full">
                    <User className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                    <span className="truncate">{user?.name?.split('(')[0]?.trim() || 'Marketing'}</span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 6-Tab Icon Strip */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = detailTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setDetailTab(t.key)}
                className={`gratoz-press flex-1 min-w-[58px] py-2 px-1 rounded-xl flex flex-col items-center gap-0.5 text-[9.5px] font-extrabold whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#0B6B43] text-white shadow-xs' : 'text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-[#044B2F]'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB: RINGKASAN (Matches Reference Image pixel-for-pixel) */}
        {detailTab === 'summary' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-12 gap-2">
              {/* Performa (3 pastel tiles with custom icons) */}
              <div className="col-span-8 bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs space-y-2">
                <h4 className="text-[11.5px] font-extrabold text-slate-900 flex items-center gap-1">
                  <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Performa <span className="text-[9.5px] font-medium text-slate-500">(Total Mitra)</span>
                </h4>
                <div className="grid grid-cols-3 gap-1.5 text-center">
                  <div className="rounded-xl bg-[#FFF9EB] py-2 px-1 flex flex-col items-center">
                    <KpiVoucherPercentSvg className="w-5.5 h-5.5 mb-0.5" />
                    <p className="text-sm font-extrabold text-slate-900 leading-none">{selected.redeemed_count}</p>
                    <p className="text-[8px] font-semibold text-slate-600 leading-tight mt-1">Voucher Digunakan</p>
                  </div>
                  <div className="rounded-xl bg-[#EEFBF3] py-2 px-1 flex flex-col items-center">
                    <KpiUsersGreenSvg className="w-5.5 h-5.5 mb-0.5" />
                    <p className="text-sm font-extrabold text-slate-900 leading-none">{selected.total_claims_count}</p>
                    <p className="text-[8px] font-semibold text-slate-600 leading-tight mt-1">Total Klaim</p>
                  </div>
                  <div className="rounded-xl bg-[#FFF9EB] py-2 px-1 flex flex-col items-center">
                    <Star className="w-5 h-5 text-[#F5B700] fill-[#FEF08A] mb-0.5" />
                    <p className="text-sm font-extrabold text-slate-900 leading-none">
                      {selected.rating.toFixed(1).replace('.', ',')}
                    </p>
                    <p className="text-[8px] font-semibold text-slate-600 leading-tight mt-1">Rating Member</p>
                  </div>
                </div>
              </div>

              {/* Status Kemitraan */}
              <div className="col-span-4 bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs flex flex-col justify-between gap-1.5">
                <p className="text-[10.5px] font-extrabold text-slate-900 flex items-center gap-1 leading-tight">
                  <Handshake className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  <span>Status Kemitraan</span>
                </p>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[10px] font-extrabold w-fit">
                  <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#DCFCE7]" />
                  {selected.status === 'active' ? 'Aktif' : selected.status}
                </span>
                <p className="text-[9.5px] text-slate-600 leading-snug">
                  Program berjalan sesuai kesepakatan.
                </p>
              </div>
            </div>

            {/* Program yang Berjalan */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-[12px] font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-[#0B7A4B]" />
                  Program yang Berjalan
                </h4>
                <Link
                  to="/business"
                  className="gratoz-press px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 border border-slate-200 text-[#044B2F] text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Tambah Program
                </Link>
              </div>
              {activeOffers.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada penawaran aktif.</p>
              ) : (
                activeOffers.slice(0, 2).map((o) => {
                  const used = Math.max(0, o.quota_total - o.quota_remaining);
                  const pct = o.quota_total > 0 ? ((used / o.quota_total) * 100).toFixed(1).replace('.', ',') : '0';
                  const barPct = o.quota_total > 0 ? Math.min(100, Math.round((used / o.quota_total) * 100)) : 0;
                  return (
                    <Link
                      key={o.id}
                      to={`/offers/${o.slug}`}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white hover:bg-emerald-50/40 border border-slate-100"
                    >
                      <img
                        src={o.image_url || getCategoryThumb(selected.category_focus, o.title)}
                        alt={o.title}
                        className="w-[74px] h-[56px] rounded-xl object-cover shrink-0 border border-slate-100"
                      />
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <p className="text-[12px] font-extrabold text-slate-900 truncate leading-snug">
                          {o.title}
                        </p>
                        <p className="text-[9.5px] text-slate-600 truncate">{o.benefit_label}</p>
                        <p className="text-[9px] text-slate-500 inline-flex items-center gap-1 truncate">
                          <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                          <span>s.d. {formatDateId(o.ends_at)}</span>
                        </p>
                        <p className="text-[9px] text-slate-500 flex items-center gap-1 truncate">
                          <Users className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                          <span>Kuota: {o.quota_total} voucher</span>
                        </p>
                      </div>
                      <div className="shrink-0 rounded-xl bg-[#EEFBF3] border border-emerald-100 px-2.5 py-2 w-[108px] space-y-1">
                        <p className="text-[8.5px] font-bold text-slate-600">Realisasi</p>
                        <div className="flex items-baseline justify-between gap-1">
                          <span className="text-[11px] font-extrabold text-slate-900">
                            {used} <span className="text-[9px] font-semibold text-slate-500">/ {o.quota_total}</span>
                          </span>
                          <span className="text-[8.5px] font-bold text-[#044B2F]">({pct}%)</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-emerald-100 overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#22C55E]" style={{ width: `${Math.max(barPct > 0 ? 6 : 0, barPct)}%` }} />
                        </div>
                      </div>
                      <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                    </Link>
                  );
                })
              )}
            </div>

            {/* Detail Kerja Sama (2-column icon grid matching reference) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5 text-[10.5px]">
              <h4 className="text-[12px] font-extrabold text-slate-900 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#0B7A4B]" />
                Detail Kerja Sama
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-2.5">
                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 font-semibold">Bergabung Sejak</p>
                      <p className="font-extrabold text-slate-900">{formatDateId(selected.created_at)}</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <BadgePercent className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 font-semibold">Skema Program</p>
                      <p className="font-bold text-slate-800">Menu Gratis (sponsorship mitra)</p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Coins className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 font-semibold">Kontribusi Mitra</p>
                      <p className="text-slate-700 leading-snug">Penyediaan menu sesuai kuota &amp; jadwal program</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2.5 sm:border-l sm:border-slate-100 sm:pl-3">
                  <div className="flex items-start gap-2">
                    <Target className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 font-semibold">Tujuan Program</p>
                      <p className="text-slate-700 leading-snug">
                        Promosi usaha, peningkatan kunjungan, dan akuisisi pelanggan baru.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-slate-500 font-semibold">Ketentuan Utama</p>
                      <ul className="text-slate-700 leading-snug list-disc pl-3.5 space-y-0.5 mt-0.5">
                        <li>Tanpa syarat pembelian wajib</li>
                        <li>Berlaku sesuai jadwal program</li>
                        <li>Evaluasi performa tiap bulan</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {detailTab === 'program' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 space-y-2.5">
            <h4 className="text-xs font-extrabold text-slate-900">Semua Program Aktif ({activeOffers.length})</h4>
            {activeOffers.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada program aktif.</p>
            ) : (
              activeOffers.map((o) => (
                <Link
                  key={o.id}
                  to={`/offers/${o.slug}`}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-100 hover:bg-emerald-50/50"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-slate-900 truncate">{o.title}</p>
                    <p className="text-[10px] text-slate-500">
                      Sisa {o.quota_remaining}/{o.quota_total} • s.d. {formatDateId(o.ends_at)}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </Link>
              ))
            )}
          </div>
        )}

        {detailTab === 'perf' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-xl font-extrabold text-[#044B2F]">{selected.redeemed_count}</p>
              <p className="text-[10px] font-bold text-slate-600">Voucher Dipakai</p>
            </div>
            <div className="rounded-xl bg-sky-50 p-3">
              <p className="text-xl font-extrabold text-sky-900">{selected.total_claims_count}</p>
              <p className="text-[10px] font-bold text-slate-600">Total Klaim</p>
            </div>
            <div className="rounded-xl bg-amber-50 p-3">
              <p className="text-xl font-extrabold text-slate-900">
                {selected.total_claims_count > 0
                  ? `${Math.round((selected.redeemed_count / selected.total_claims_count) * 100)}%`
                  : '0%'}
              </p>
              <p className="text-[10px] font-bold text-slate-600">Redemption</p>
            </div>
          </div>
        )}

        {detailTab === 'coop' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs text-slate-700 leading-relaxed">
            <h4 className="font-extrabold text-slate-900">Prinsip Kerja Sama GRATOZ</h4>
            <p>• Seluruh penawaran berlabel GRATIS wajib diberikan murni tanpa minimal pembelian.</p>
            <p>• Pembelian tambahan di kasir mitra bersifat 100% sukarela.</p>
            <p>• Kuota &amp; jadwal operasional dapat disesuaikan pemilik mitra melalui portal GRATOZ Business.</p>
          </div>
        )}

        {detailTab === 'contact' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs">
            <h4 className="font-extrabold text-slate-900">Kontak Pemilik &amp; Cabang</h4>
            <p className="text-slate-700">Pemilik: <strong>{selected.owner?.name || '-'}</strong></p>
            <p className="text-slate-700">Email: <strong>{selected.owner?.email || '-'}</strong></p>
            <p className="text-slate-700">Telepon: <strong>{selected.phone || primaryBranch?.phone || '-'}</strong></p>
            <p className="text-slate-500">Jumlah cabang aktif: {selected.branches?.length || 0}</p>
          </div>
        )}

        {detailTab === 'notes' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2 text-xs">
            <h4 className="font-extrabold text-slate-900">Deskripsi Mitra</h4>
            <p className="text-slate-600 leading-relaxed">
              {selected.description || 'Belum ada catatan atau deskripsi tambahan untuk mitra ini.'}
            </p>
          </div>
        )}

        {/* Bottom Action Bar */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="gratoz-press py-2.5 px-2 rounded-full bg-white border border-emerald-200 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center justify-center gap-1"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Kirim Pesan
            </a>
          ) : (
            <button
              type="button"
              onClick={() => showToast('Nomor WhatsApp mitra belum tersedia.', 'info')}
              className="py-2.5 px-2 rounded-full bg-white border border-slate-200 text-slate-500 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Kirim Pesan
            </button>
          )}
          <a
            href={selected.phone ? `tel:${selected.phone}` : undefined}
            onClick={(e) => {
              if (!selected.phone) {
                e.preventDefault();
                showToast('Nomor telepon mitra belum tersedia.', 'info');
              }
            }}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border border-slate-200 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1"
          >
            <Phone className="w-3.5 h-3.5 text-[#0B7A4B]" />
            Telepon
          </a>
          <Link
            to={`/mitra/${selected.slug}`}
            className="gratoz-press py-2.5 px-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-sm"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Profil Publik
          </Link>
        </div>
      </div>
    );
  }

  // LIST VIEW (Matches Reference Image pixel-for-pixel)
  if (!isMobileView) {
    return (
      <div className="space-y-4">
        {/* Desktop Emerald Wave Hero Banner */}
        <section
          className="relative overflow-hidden rounded-[26px] text-white px-8 py-5 min-h-[124px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
          style={{
            background:
              'linear-gradient(112deg, #035A38 0%, #098A4E 50%, #16A34A 82%, #22C55E 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 140"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 0H280C205 46 110 82 0 128V0Z" fill="#023F27" fillOpacity="0.28" />
            <path d="M700 140C865 92 1030 62 1200 16V140H700Z" fill="#4ADE80" fillOpacity="0.34" />
          </svg>

          <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
            <PartnerStoreCheckOutlineSvg className="w-16 h-16 shrink-0" />
            <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
                Daftar Mitra Aktif GRATOZ
              </h2>
              <p className="text-[14.5px] text-emerald-50/95 font-medium">
                Kelola data mitra yang sudah aktif, pantau program, kinerja, dan status kerjasama.
              </p>
            </div>
          </div>

          <PartnerStoreCheck3DSvg className="relative z-10 w-[116px] h-[102px] -my-2 shrink-0" />
        </section>

        {/* Full-Width Search + Filter Pill */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama mitra, kategori, atau lokasi..."
              className="w-full pl-12 pr-4 py-3 rounded-full bg-white border border-slate-300/85 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`gratoz-press px-6 py-3 rounded-full border text-[14px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer shadow-2xs transition ${
              showFilters || catFilter !== 'all'
                ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                : 'bg-white border-slate-300/85 text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Filter className="w-4 h-4 text-[#0A6A42]" />
            <span>Filter</span>
            <ChevronDown className="w-4 h-4 text-[#0A6A42]" />
          </button>
        </div>

        {/* Inline 4 Pastel KPI Cards + Category Filter Pills */}
        <div className="grid grid-cols-12 gap-4 items-center">
          <div className="col-span-8 grid grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] px-4 py-4 flex items-center gap-3 shadow-2xs">
              <KpiStoreSvg className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                  {partners.length.toLocaleString('id-ID')}
                </p>
                <p className="text-[11.5px] font-semibold text-slate-700 mt-1 truncate">
                  Mitra Aktif
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#EEF6FF] border border-[#D7E9FF] px-4 py-4 flex items-center gap-3 shadow-2xs">
              <KpiGiftBlueSvg className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                  {totalActiveOffers.toLocaleString('id-ID')}
                </p>
                <p className="text-[11.5px] font-semibold text-slate-700 mt-1 truncate">
                  Program Aktif
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] px-4 py-4 flex items-center gap-3 shadow-2xs">
              <KpiVoucherPercentSvg className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                  {redeemedVouchers30d.toLocaleString('id-ID')}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                  Voucher (30 Hari)
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF1F3] border border-[#FCD9DF] px-4 py-4 flex items-center gap-3 shadow-2xs">
              <KpiGrowthBarsSvg className="w-9 h-9 shrink-0" />
              <div className="min-w-0">
                <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                  +{memberGrowthPct}%
                </p>
                <p className="text-[11px] font-semibold text-slate-700 mt-1 leading-tight truncate">
                  Pertumbuhan
                </p>
              </div>
            </div>
          </div>

          <div className="col-span-4 flex flex-wrap items-center gap-2 justify-start lg:justify-end">
            {(
              [
                { key: 'all', label: `Semua (${partners.length})` },
                { key: 'food', label: `FOOD (${foodCount})` },
                { key: 'fun', label: `FUN (${funCount})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setCatFilter(pill.key);
                  setPage(1);
                }}
                className={`gratoz-press px-4 py-2 rounded-full text-[13px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  catFilter === pill.key
                    ? 'bg-[#0B6B43] text-white shadow-xs'
                    : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Wide Single-Card Partner Table List */}
        <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] divide-y divide-slate-100 overflow-hidden">
          {pageItems.length === 0 ? (
            <p className="p-12 text-center text-xs text-slate-400">
              Tidak ada mitra aktif yang sesuai filter pencarian.
            </p>
          ) : (
            pageItems.map((p) => {
              const branch = p.branches?.[0];
              const loc = branch ? `${branch.district || branch.city}` : 'Indonesia';
              const hay = `${p.category_focus} ${p.business_type} ${p.name}`.toLowerCase();
              const CatIcon = hay.includes('karaoke') || hay.includes('sing')
                ? Mic
                : hay.includes('biliar') || hay.includes('billiard') || hay.includes('cue')
                ? Gamepad2
                : hay.includes('spa') || hay.includes('relaks') || hay.includes('care')
                ? Flower2
                : hay.includes('kopi') || hay.includes('kafe') || hay.includes('coffee') || hay.includes('matcha') || hay.includes('teh')
                ? Coffee
                : Utensils;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setDetailTab('summary');
                  }}
                  className="w-full px-5 py-3 flex items-center gap-5 text-left hover:bg-emerald-50/40 cursor-pointer transition"
                >
                  <img
                    src={p.logo_url || p.cover_url || getCategoryThumb(p.category_focus, p.name)}
                    alt={p.name}
                    className="w-[106px] h-[60px] rounded-xl object-cover shrink-0 border border-slate-200/60"
                  />

                  <div className="w-[260px] min-w-0 shrink-0 space-y-0.5">
                    <h4 className="font-black text-[15.5px] text-slate-900 truncate leading-snug">
                      {p.name}
                    </h4>
                    <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                      <CatIcon className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                      <span className="truncate">
                        <span className="uppercase font-extrabold">{p.category_focus}</span> – {p.business_type}
                      </span>
                    </p>
                  </div>

                  <div className="flex-1 min-w-0">
                    <p className="text-[13.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                      <MapPin className="w-4 h-4 text-[#0A6A42] shrink-0" />
                      <span className="truncate">{loc}</span>
                    </p>
                  </div>

                  <span className="h-10 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                  <div className="w-[190px] shrink-0 flex items-center gap-2.5">
                    <BarChart3 className="w-7 h-7 text-[#0B9E4E] shrink-0" />
                    <div className="leading-tight">
                      <p className="text-[11.5px] font-semibold text-slate-600">
                        Penggunaan Voucher
                      </p>
                      <p className="text-[14.5px] font-black text-slate-900">
                        {p.redeemed_count} <span className="font-semibold text-slate-600">kali</span>
                      </p>
                    </div>
                  </div>

                  <span className="min-w-[104px] justify-center inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[13px] font-extrabold shrink-0">
                    <CheckCircle2 className="w-4 h-4 fill-[#0B7A4B] text-[#DCFCE7]" />
                    <span>{p.status === 'active' ? 'Aktif' : p.status}</span>
                  </span>

                  <ChevronRight className="w-5 h-5 text-[#0A6A42] stroke-[2.3] shrink-0" />
                </button>
              );
            })
          )}
        </div>

        {/* Pagination Row */}
        <div className="flex items-center justify-between gap-4 text-[13px] text-slate-600 px-1">
          <span>
            Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
            {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} mitra
          </span>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              {(() => {
                const pages: (number | 'dots')[] = [];
                if (totalPages <= 5) {
                  for (let i = 1; i <= totalPages; i++) pages.push(i);
                } else {
                  const start = Math.max(1, Math.min(safePage - 1, totalPages - 3));
                  for (let i = start; i <= Math.min(totalPages - 1, start + 2); i++) pages.push(i);
                  if (start + 2 < totalPages - 1) pages.push('dots');
                  pages.push(totalPages);
                }
                return pages.map((entry, idx) =>
                  entry === 'dots' ? (
                    <span key={`dots-d-${idx}`} className="px-1.5 text-slate-400 font-bold">
                      …
                    </span>
                  ) : (
                    <button
                      key={entry}
                      type="button"
                      onClick={() => setPage(entry)}
                      className={`w-8 h-8 rounded-lg text-[13px] font-extrabold flex items-center justify-center cursor-pointer ${
                        entry === safePage
                          ? 'bg-[#0B6B43] text-white shadow-2xs'
                          : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {entry}
                    </button>
                  )
                );
              })()}
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Dual Pill CTAs */}
        <div className="grid grid-cols-2 gap-5 pt-0.5">
          <button
            type="button"
            onClick={handleExport}
            className="gratoz-press py-3.5 px-6 rounded-full bg-white border-[1.5px] border-[#0A6A42]/65 hover:bg-emerald-50 text-[#044B2F] text-[16px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer transition"
          >
            <Download className="w-5 h-5 text-[#0A6A42]" />
            <span>Unduh Daftar</span>
          </button>
          <button
            type="button"
            onClick={onAddNewPartnerProspect}
            className="gratoz-press py-3.5 px-6 rounded-full text-white text-[16px] font-black inline-flex items-center justify-center gap-2.5 shadow-[0_10px_22px_-6px_rgba(11,122,75,0.6)] cursor-pointer transition"
            style={{
              background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
            }}
          >
            <PlusCircle className="w-5 h-5" />
            <span>Tambah Mitra Baru</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Seamless Diagonal Emerald Hero + Overlapping White Search & 4-KPI Sheet */}
      <div
        className={`${
          isMobileView ? '-mx-3.5 -mt-3 rounded-none' : 'rounded-3xl overflow-hidden shadow-md'
        }`}
      >
        <section
          className={`relative overflow-hidden text-white ${
            isMobileView ? 'px-4 pt-3.5 pb-8' : 'px-7 pt-5 pb-10'
          }`}
          style={{
            background:
              'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
          }}
        >
          <svg
            viewBox="0 0 420 120"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ptRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
              </linearGradient>
              <linearGradient id="ptRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
              </linearGradient>
            </defs>
            <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#ptRibL)" />
            <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#ptRibR)" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <PartnerStoreCheckOutlineSvg className="w-10 h-10 sm:w-12 sm:h-12 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[15.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Daftar Mitra Aktif GRATOZ
                </h2>
                <p className="text-[10px] sm:text-xs text-emerald-50/92 leading-snug">
                  Kelola data mitra yang sudah aktif, pantau program, kinerja, dan status kerjasama.
                </p>
              </div>
            </div>
            <PartnerStoreCheck3DSvg className="w-[68px] h-[62px] sm:w-[84px] sm:h-[76px] shrink-0 -mr-1" />
          </div>
        </section>

        {/* Overlapping White Rounded Sheet */}
        <div
          className={`relative z-10 -mt-5 bg-white ${
            isMobileView ? 'rounded-t-[24px] px-3 pt-3 pb-3' : 'rounded-t-[28px] px-5 pt-4 pb-4'
          } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-2.5`}
        >
          {/* Search + Filter Pill */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#0B7A4B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama mitra, kategori, atau lokasi..."
                className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
                showFilters || catFilter !== 'all'
                  ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                  : 'bg-white border-slate-200/90 text-slate-700'
              }`}
            >
              <Filter className="w-3.5 h-3.5 text-[#0B7A4B]" />
              <span>Filter</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#0B7A4B]" />
            </button>
          </div>

          {showFilters && (
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-2.5 flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'all', label: 'Semua Kategori' },
                  { key: 'food', label: 'FOOD' },
                  { key: 'fun', label: 'FUN' },
                ] as const
              ).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => {
                    setCatFilter(c.key);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                    catFilter === c.key ? 'bg-[#0B7A4B] text-white' : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}

          {/* 4 Soft Flat Pastel KPI Cards */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiStoreSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {partners.length.toLocaleString('id-ID')}
              </p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-tight">
                Mitra Aktif
              </p>
            </div>
            <div className="rounded-2xl bg-[#EEF6FF] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiGiftBlueSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {totalActiveOffers.toLocaleString('id-ID')}
              </p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-tight">
                Program Aktif
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF9EB] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiVoucherPercentSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                {redeemedVouchers30d.toLocaleString('id-ID')}
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Voucher Terpakai
                <br />
                <span className="text-slate-500 font-medium">(30 Hari)</span>
              </p>
            </div>
            <div className="rounded-2xl bg-[#FFF1F3] px-1.5 py-2.5 text-center flex flex-col items-center justify-center">
              <KpiGrowthBarsSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[16px] sm:text-xl font-extrabold text-slate-900 leading-none tracking-tight">
                +{memberGrowthPct}%
              </p>
              <p className="text-[8.5px] sm:text-[10px] font-semibold text-slate-700 mt-1.5 leading-[1.15]">
                Pertumbuhan
                <br />
                Mitra
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { key: 'all', label: `Semua (${partners.length})` },
            { key: 'food', label: `FOOD (${foodCount})` },
            { key: 'fun', label: `FUN (${funCount})` },
          ] as const
        ).map((pill) => (
          <button
            key={pill.key}
            type="button"
            onClick={() => {
              setCatFilter(pill.key);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer ${
              catFilter === pill.key
                ? 'bg-[#0B7A4B] text-white shadow-xs'
                : 'bg-white border border-slate-200 text-slate-600'
            }`}
          >
            {pill.label}
          </button>
        ))}
      </div>

      {/* Partner Rows (Matches Reference Image pixel-for-pixel) */}
      <div className="space-y-1.5">
        {pageItems.map((p) => {
          const branch = p.branches?.[0];
          const loc = branch ? `${branch.district || branch.city}` : 'Indonesia';
          const hay = `${p.category_focus} ${p.business_type} ${p.name}`.toLowerCase();
          const CatIcon = hay.includes('karaoke') || hay.includes('sing')
            ? Mic
            : hay.includes('biliar') || hay.includes('billiard') || hay.includes('cue')
            ? Gamepad2
            : hay.includes('spa') || hay.includes('relaks') || hay.includes('care')
            ? Flower2
            : hay.includes('kopi') || hay.includes('kafe') || hay.includes('coffee') || hay.includes('matcha') || hay.includes('teh')
            ? Coffee
            : Utensils;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setSelectedId(p.id);
                setDetailTab('summary');
              }}
              className="w-full text-left bg-white rounded-2xl border border-slate-200/70 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2 hover:border-emerald-300 cursor-pointer transition"
            >
              <img
                src={p.logo_url || p.cover_url || getCategoryThumb(p.category_focus, p.name)}
                alt={p.name}
                className="w-[68px] h-[52px] rounded-xl object-cover shrink-0 border border-slate-100"
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <h4 className="font-extrabold text-[12.5px] text-slate-900 truncate leading-snug">
                  {p.name}
                </h4>
                <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                  <CatIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">
                    <span className="uppercase font-bold">{p.category_focus}</span> – {p.business_type}
                  </span>
                </p>
                <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                  <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">{loc}</span>
                </p>
              </div>
              <div className="text-left shrink-0 flex flex-col items-start gap-1 pl-1">
                <div className="flex items-start gap-1">
                  <BarChart3 className="w-3.5 h-3.5 text-[#0B9E4E] shrink-0 mt-0.5" />
                  <div className="leading-tight">
                    <p className="text-[8.5px] font-semibold text-slate-500 whitespace-nowrap">
                      Penggunaan Voucher
                    </p>
                    <p className="text-[10px] font-extrabold text-slate-900 whitespace-nowrap">
                      {p.redeemed_count} <span className="font-semibold text-slate-600">kali</span>
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold">
                  <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#DCFCE7]" />
                  {p.status === 'active' ? 'Aktif' : p.status}
                </span>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Pagination (Matches Reference Image) */}
      <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5">
        <span>
          Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
          {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} mitra
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            {(() => {
              const pages: (number | 'dots')[] = [];
              if (totalPages <= 5) {
                for (let i = 1; i <= totalPages; i++) pages.push(i);
              } else {
                const start = Math.max(1, Math.min(safePage - 1, totalPages - 3));
                for (let i = start; i <= Math.min(totalPages - 1, start + 2); i++) pages.push(i);
                if (start + 2 < totalPages - 1) pages.push('dots');
                pages.push(totalPages);
              }
              return pages.map((entry, idx) =>
                entry === 'dots' ? (
                  <span key={`dots-${idx}`} className="px-1 text-slate-400 font-bold">
                    ...
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setPage(entry)}
                    className={`w-6.5 h-6.5 rounded-lg text-[10.5px] font-extrabold flex items-center justify-center cursor-pointer ${
                      entry === safePage
                        ? 'bg-[#0B7A4B] text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {entry}
                  </button>
                )
              );
            })()}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="w-6.5 h-6.5 rounded-lg bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Bottom Dual Pill CTAs (Matches Reference Image) */}
      <div className="grid grid-cols-2 gap-2.5 pt-1">
        <button
          type="button"
          onClick={handleExport}
          className="gratoz-press py-2.5 px-3 rounded-full bg-white border-2 border-[#0B7A4B]/65 hover:bg-emerald-50 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#0B7A4B]" />
          Unduh Daftar
        </button>
        <button
          type="button"
          onClick={onAddNewPartnerProspect}
          className="gratoz-press py-2.5 px-3 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
        >
          <PlusCircle className="w-4 h-4" />
          Tambah Mitra Baru
        </button>
      </div>
    </div>
  );
}
