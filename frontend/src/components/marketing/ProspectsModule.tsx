import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  CalendarPlus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Coffee,
  Download,
  FileText,
  Filter,
  Flower2,
  Gamepad2,
  Handshake,
  Hourglass,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Phone,
  Plus,
  Search,
  SquarePen,
  StickyNote,
  Store,
  Target,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { PartnerProspect } from '../../types/gratoz';
import { formatDateId, formatDateTimeId } from '../../utils/format';
import {
  KpiCheckGoldSvg,
  KpiClockBlueSvg,
  KpiHandshakeGreenSvg,
  KpiUsersGreenSvg,
  ProspectClipboardSvg,
  ProspectStorePlusSvg,
} from './MarketingHeroArtwork.tsx';
import {
  computePotentialScore,
  downloadCsv,
  EmeraldWaveSvg,
  getCategoryThumb,
  STAGE_META,
  toWaHref,
} from './MarketingTypes.tsx';

interface ProspectsModuleProps {
  prospects: PartnerProspect[];
  stageCounts: {
    prospek: number;
    dihubungi: number;
    negosiasi: number;
    siap_aktif: number;
    ditolak: number;
  };
  activePartnersCount?: number;
  onReload: () => void;
  onBackDashboard: () => void;
  onOpenPartners?: () => void;
  openAddOnMount?: boolean;
  onConsumeAddOnMount?: () => void;
}

type DetailTab = 'summary' | 'activity' | 'docs' | 'plan' | 'notes';
const PAGE_SIZE = 5;

export function ProspectsModule({
  prospects,
  stageCounts,
  activePartnersCount = 0,
  onReload,
  onOpenPartners,
  openAddOnMount,
  onConsumeAddOnMount,
}: ProspectsModuleProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('summary');
  const [search, setSearch] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | 'prospek' | 'process' | 'siap_aktif' | 'ditolak'>('all');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [page, setPage] = useState(1);

  const [addOpen, setAddOpen] = useState(Boolean(openAddOnMount));
  const [activityFilter, setActivityFilter] = useState<'all' | 'note' | 'system'>('all');
  const [activityModalOpen, setActivityModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [activityNote, setActivityNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    business_name: '',
    category_slug: 'food',
    city: 'Bekasi',
    contact_name: '',
    contact_phone: '',
    estimated_monthly_quota: 200,
    notes: '',
    next_follow_up_at: '',
  });

  useEffect(() => {
    if (openAddOnMount) {
      setAddOpen(true);
      onConsumeAddOnMount?.();
    }
  }, [openAddOnMount, onConsumeAddOnMount]);

  const selectedProspect = useMemo(
    () => (selectedId ? prospects.find((p) => p.id === selectedId) || null : null),
    [prospects, selectedId]
  );

  const processCount = stageCounts.dihubungi + stageCounts.negosiasi;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return prospects.filter((p) => {
      if (stageFilter === 'prospek' && p.stage !== 'prospek') return false;
      if (stageFilter === 'process' && p.stage !== 'dihubungi' && p.stage !== 'negosiasi') return false;
      if (stageFilter === 'siap_aktif' && p.stage !== 'siap_aktif') return false;
      if (stageFilter === 'ditolak' && p.stage !== 'ditolak') return false;
      if (catFilter !== 'all' && p.category_slug !== catFilter) return false;
      if (!q) return true;
      return (
        p.business_name.toLowerCase().includes(q) ||
        p.contact_name.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q) ||
        p.category_slug.toLowerCase().includes(q)
      );
    });
  }, [prospects, search, stageFilter, catFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleAddProspect = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>('/operations/marketing/prospects', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          next_follow_up_at: form.next_follow_up_at || undefined,
        }),
      });
      showToast(res.message, 'success');
      setAddOpen(false);
      setForm({
        business_name: '',
        category_slug: 'food',
        city: 'Bekasi',
        contact_name: '',
        contact_phone: '',
        estimated_monthly_quota: 200,
        notes: '',
        next_follow_up_at: '',
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambah prospek', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProspect = async (
    prospectId: number,
    patch: { stage?: string; notes?: string; next_follow_up_at?: string | null },
    successMsg?: string
  ) => {
    setSaving(true);
    try {
      const res = await apiRequest<{ message: string }>(`/operations/marketing/prospects/${prospectId}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      showToast(successMsg || res.message, 'success');
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui prospek', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAppendActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProspect || (!activityNote.trim() && !scheduleDate)) return;
    const stamp = new Date().toLocaleString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const combinedNote = activityNote.trim()
      ? `${selectedProspect.notes ? `${selectedProspect.notes}\n` : ''}[${stamp}] ${activityNote.trim()}`
      : selectedProspect.notes || '';
    await handleUpdateProspect(
      selectedProspect.id,
      {
        notes: combinedNote.slice(-980),
        next_follow_up_at: scheduleDate || selectedProspect.next_follow_up_at || null,
      },
      'Aktivitas follow-up berhasil dicatat.'
    );
    setActivityNote('');
    setScheduleDate('');
    setActivityModalOpen(false);
  };

  const handleExportCsv = () => {
    downloadCsv(
      'daftar-calon-mitra-gratoz.csv',
      ['ID', 'Nama Bisnis', 'Kategori', 'Kota', 'Kontak', 'Telepon', 'Stage', 'Est. Kuota/Bulan', 'Follow-up', 'Catatan'],
      filtered.map((p) => [
        `PR-${String(p.id).padStart(5, '0')}`,
        p.business_name,
        p.category_slug.toUpperCase(),
        p.city,
        p.contact_name,
        p.contact_phone || '',
        STAGE_META[p.stage]?.label || p.stage,
        p.estimated_monthly_quota,
        p.next_follow_up_at || '',
        p.notes || '',
      ])
    );
    showToast('Daftar calon mitra berhasil diunduh (CSV).', 'success');
  };

  // DETAIL VIEW (Images 3 & 4)
  if (selectedProspect) {
    const score = computePotentialScore(selectedProspect);
    const waHref = toWaHref(selectedProspect.contact_phone);
    const stageIdx =
      selectedProspect.stage === 'prospek'
        ? 0
        : selectedProspect.stage === 'dihubungi' || selectedProspect.stage === 'negosiasi'
        ? 1
        : selectedProspect.stage === 'siap_aktif'
        ? 2
        : 0;
    const noteLines = (selectedProspect.notes || '')
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    const timelineItems = [
      ...noteLines
        .slice()
        .reverse()
        .map((line, i) => ({
          id: `note-${i}`,
          title: line.startsWith('[') ? 'Catatan Follow-up' : 'Catatan Prospek',
          body: line.replace(/^\[[^\]]+\]\s*/, ''),
          time: line.match(/^\[([^\]]+)\]/)?.[1] || formatDateId(selectedProspect.created_at),
          icon: MessageCircle,
        })),
      {
        id: 'created',
        title: 'Prospek ditambahkan ke pipeline',
        body: `Didaftarkan oleh ${selectedProspect.assigned_to?.name || 'Tim Marketing'}.`,
        time: formatDateTimeId(selectedProspect.created_at),
        icon: ClipboardList,
      },
    ];

    const detailTabs: Array<{ key: DetailTab; label: string; icon: typeof ClipboardList }> = [
      { key: 'summary', label: 'Ringkasan', icon: ClipboardList },
      { key: 'activity', label: 'Aktivitas', icon: MessageSquare },
      { key: 'docs', label: 'Dokumen', icon: FileText },
      { key: 'plan', label: 'Rencana', icon: Calendar },
      { key: 'notes', label: 'Catatan', icon: StickyNote },
    ];

    return (
      <div className="space-y-4">
        {/* Back Strip */}
        <button
          type="button"
          onClick={() => {
            setSelectedId(null);
            setDetailTab('summary');
          }}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#044B2F] hover:underline cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Daftar Calon Mitra
        </button>

        {isMobileView ? (
          <>
            {/* Emerald Wave Hero (Mobile) */}
            <section
              className="relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] rounded-[20px] px-4 py-3.5"
              style={{
                background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
              }}
            >
              <EmeraldWaveSvg idPrefix="prDetWave" />
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                    {detailTab === 'activity' ? (
                      <MessageSquare className="w-6 h-6 text-white" />
                    ) : (
                      <Store className="w-6 h-6 text-white" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[15px] font-extrabold leading-tight">
                      {detailTab === 'activity'
                        ? 'Aktivitas Komunikasi & Follow-up'
                        : 'Detail Calon Mitra (Prospek)'}
                    </h2>
                    <p className="text-[10.5px] text-emerald-50/90 mt-0.5 leading-snug">
                      {detailTab === 'activity'
                        ? 'Catat setiap komunikasi, hasil pembahasan, dan rencana tindak lanjut.'
                        : 'Informasi lengkap prospek, riwayat komunikasi, dan rencana tindak lanjut.'}
                    </p>
                  </div>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-[#FFD23F] text-slate-950 flex items-center justify-center shadow-md shrink-0">
                  <Handshake className="w-6 h-6 text-[#044B2F]" />
                </div>
              </div>
            </section>

            {/* Prospect Summary Card (Mobile) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 flex items-start gap-3">
              <img
                src={getCategoryThumb(selectedProspect.category_slug, selectedProspect.business_name)}
                alt={selectedProspect.business_name}
                className="w-[74px] h-[74px] rounded-2xl object-cover border border-slate-200/70 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-extrabold text-sm text-slate-900 truncate">
                    {selectedProspect.business_name}
                  </h3>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                      STAGE_META[selectedProspect.stage]?.cls || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {STAGE_META[selectedProspect.stage]?.label || selectedProspect.stage}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 flex items-center gap-1">
                  <Utensils className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span className="uppercase font-bold">{selectedProspect.category_slug}</span>
                  <span>• {selectedProspect.city}</span>
                </p>
                <p className="text-[11px] text-slate-600 flex items-center gap-1 truncate">
                  <User className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                  <span>PIC: {selectedProspect.contact_name}</span>
                </p>
                <div className="flex items-center justify-between gap-2 flex-wrap pt-0.5">
                  <span className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1">
                    <Phone className="w-3 h-3 text-[#0B7A4B]" />
                    {selectedProspect.contact_phone || 'Belum ada nomor'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-[9.5px] font-bold text-slate-600">
                    PR-{String(selectedProspect.id).padStart(5, '0')}
                  </span>
                </div>
              </div>
            </div>

            {/* 5-Tab Bar (Mobile) */}
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 grid grid-cols-5 gap-1">
              {detailTabs.map((t) => {
                const Icon = t.icon;
                const active = detailTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setDetailTab(t.key)}
                    className={`gratoz-press py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[9.5px] font-extrabold cursor-pointer transition ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-xs'
                        : 'text-slate-600 hover:bg-emerald-50/70'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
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

              <div className="relative z-10 flex items-center gap-5 min-w-0">
                {detailTab === 'activity' ? (
                  <>
                    <svg width="74" height="58" viewBox="0 0 84 64" fill="none" className="shrink-0" aria-hidden="true">
                      <path
                        d="M12 22C12 13.7 21.8 7 34 7C46.2 7 56 13.7 56 22C56 30.3 46.2 37 34 37C30.4 37 27 36.4 24 35.4L13.5 40L16.5 31C13.6 28.4 12 25.3 12 22Z"
                        stroke="#FFFFFF"
                        strokeWidth="4.2"
                        strokeLinejoin="round"
                      />
                      <circle cx="26.5" cy="22" r="2.6" fill="#FFFFFF" />
                      <circle cx="34.5" cy="22" r="2.6" fill="#FFFFFF" />
                      <circle cx="42.5" cy="22" r="2.6" fill="#FFFFFF" />
                      <path
                        d="M42 40C42 33.4 49.6 28 59 28C68.4 28 76 33.4 76 40C76 46.6 68.4 52 59 52C56.2 52 53.5 51.5 51.2 50.6L43.5 54L45.8 47.4C43.4 45.4 42 42.8 42 40Z"
                        fill="#087E4A"
                        stroke="#FFFFFF"
                        strokeWidth="3.5"
                        strokeLinejoin="round"
                      />
                      <circle cx="54" cy="40" r="2" fill="#FFFFFF" />
                      <circle cx="60" cy="40" r="2" fill="#FFFFFF" />
                      <circle cx="66" cy="40" r="2" fill="#FFFFFF" />
                    </svg>
                    <span className="h-[60px] w-px bg-white/38 shrink-0" aria-hidden="true" />
                  </>
                ) : (
                  <Store className="w-14 h-14 text-white shrink-0 stroke-[1.9]" />
                )}
                <div className="min-w-0 space-y-1">
                  <h2 className="text-[31px] font-black leading-[1.08] tracking-tight text-white">
                    {detailTab === 'activity'
                      ? 'Aktivitas Komunikasi & Follow-up'
                      : 'Detail Calon Mitra (Prospek)'}
                  </h2>
                  <p className="text-[14.5px] text-emerald-50/95 font-medium">
                    {detailTab === 'activity'
                      ? 'Catat setiap komunikasi, hasil pembahasan, dan rencana tindak lanjut dengan calon mitra.'
                      : 'Informasi lengkap prospek, riwayat komunikasi, dan rencana tindak lanjut.'}
                  </p>
                </div>
              </div>

              {detailTab === 'activity' ? (
                /* Calendar Checklist + Yellow Clock SVG */
                <svg
                  width="112"
                  height="90"
                  viewBox="0 0 112 90"
                  fill="none"
                  className="relative z-10 shrink-0 mr-2 drop-shadow-[0_10px_18px_rgba(2,56,34,0.34)]"
                  aria-hidden="true"
                >
                  <rect x="10" y="14" width="68" height="62" rx="10" fill="#FFFFFF" />
                  <path d="M10 24C10 18.5 14.5 14 20 14H68C73.5 14 78 18.5 78 24V30H10V24Z" fill="#FFD23F" />
                  <rect x="24" y="6" width="8" height="15" rx="4" fill="#EAB308" />
                  <rect x="56" y="6" width="8" height="15" rx="4" fill="#EAB308" />
                  <path d="M20 42L23.5 45.5L30 39" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="36" y1="42.5" x2="66" y2="42.5" stroke="#BBF7D0" strokeWidth="4" strokeLinecap="round" />
                  <path d="M20 55L23.5 58.5L30 52" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="36" y1="55.5" x2="60" y2="55.5" stroke="#BBF7D0" strokeWidth="4" strokeLinecap="round" />
                  <path d="M20 67L23.5 70.5L30 64" stroke="#16A34A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="36" y1="67.5" x2="54" y2="67.5" stroke="#BBF7D0" strokeWidth="4" strokeLinecap="round" />
                  <circle cx="80" cy="62" r="21" fill="#FFFFFF" />
                  <circle cx="80" cy="62" r="16.5" fill="#FFD23F" />
                  <circle cx="80" cy="62" r="12" fill="#FFFBEB" />
                  <path d="M80 54V62L85.5 65" stroke="#D97706" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                /* Handshake + Checklist Clipboard SVG */
                <svg
                  width="136"
                  height="96"
                  viewBox="0 0 140 98"
                  fill="none"
                  className="relative z-10 shrink-0 mr-1 drop-shadow-[0_10px_18px_rgba(2,56,34,0.38)]"
                  aria-hidden="true"
                >
                  <rect x="64" y="10" width="64" height="78" rx="11" fill="#FFFFFF" stroke="#FFD23F" strokeWidth="4.5" />
                  <rect x="82" y="3" width="28" height="14" rx="5" fill="#0B7A4B" stroke="#FFFFFF" strokeWidth="2.5" />
                  <path d="M76 31L80 35L87 27" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="93" y="30" width="24" height="4.5" rx="2.2" fill="#94A3B8" />
                  <path d="M76 49L80 53L87 45" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="93" y="48" width="24" height="4.5" rx="2.2" fill="#94A3B8" />
                  <path d="M76 67L80 71L87 63" stroke="#16A34A" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="93" y="66" width="24" height="4.5" rx="2.2" fill="#94A3B8" />
                  <g transform="translate(8 38)">
                    <path d="M2 24L18 10L34 24L48 14L66 28L52 46L34 36L20 46L2 24Z" fill="#FFD23F" stroke="#044B2F" strokeWidth="3" strokeLinejoin="round" />
                    <path d="M22 30L34 20M28 36L40 26" stroke="#044B2F" strokeWidth="2.8" strokeLinecap="round" />
                  </g>
                </svg>
              )}
            </section>

            {/* Upper 2-Column Row: Identity Card + 5-Tab Bar Card */}
            <div className="grid grid-cols-12 gap-5 items-stretch">
              <div className="col-span-6 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-4 flex items-center gap-4">
                <img
                  src={getCategoryThumb(selectedProspect.category_slug, selectedProspect.business_name)}
                  alt={selectedProspect.business_name}
                  className="w-[132px] h-[112px] rounded-2xl object-cover border border-slate-200/70 shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-[20px] font-black text-slate-900 truncate leading-tight">
                    {selectedProspect.business_name}
                  </h3>
                  <p className="text-[12.5px] text-slate-700 font-semibold flex items-center gap-1.5 truncate">
                    <Utensils className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                    <span className="uppercase">{selectedProspect.category_slug}</span>
                  </p>
                  <p className="text-[12.5px] text-slate-700 font-medium flex items-center gap-1.5 truncate">
                    <MapPin className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                    <span className="truncate">{selectedProspect.city}</span>
                  </p>
                  <p className="text-[12.5px] text-slate-700 font-medium flex items-center gap-1.5 truncate">
                    <User className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                    <span className="truncate">Pemilik: {selectedProspect.contact_name}</span>
                  </p>
                  <p className="text-[12.5px] font-bold text-slate-800 flex items-center gap-1.5 truncate">
                    <Phone className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                    <span>{selectedProspect.contact_phone || 'Belum ada nomor'}</span>
                  </p>
                </div>

                <div className="border-l border-slate-100 pl-3.5 space-y-2 shrink-0 min-w-[132px] text-center">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-extrabold ${
                      STAGE_META[selectedProspect.stage]?.cls || 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{STAGE_META[selectedProspect.stage]?.label || selectedProspect.stage}</span>
                  </span>
                  <div className="space-y-0.5">
                    <p className="text-[10.5px] font-semibold text-slate-500">ID Prospek</p>
                    <span className="inline-block px-3 py-1 rounded-lg bg-slate-100 border border-slate-200/80 font-mono text-[12px] font-extrabold text-slate-800">
                      PR-{String(selectedProspect.id).padStart(5, '0')}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[10.5px] font-semibold text-slate-500">PIC Marketing</p>
                    <p className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1 justify-center truncate max-w-[128px]">
                      <Users className="w-3 h-3 text-[#0A6A42] shrink-0" />
                      <span className="truncate">{selectedProspect.assigned_to?.name || 'Tim Marketing'}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Right 5-Tab Navigation Card */}
              <div className="col-span-6 bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-3 flex items-center">
                {detailTabs.map((t, idx) => {
                  const Icon = t.icon;
                  const active = detailTab === t.key;
                  const showDiv = idx > 0 && !active && detailTab !== detailTabs[idx - 1].key;
                  return (
                    <div key={t.key} className="flex items-center flex-1 h-full min-w-0">
                      {showDiv && (
                        <span className="h-14 w-px bg-slate-200/80 shrink-0" aria-hidden="true" />
                      )}
                      <button
                        type="button"
                        onClick={() => setDetailTab(t.key)}
                        className={`gratoz-press w-full h-full min-h-[96px] px-2 py-3 rounded-2xl flex flex-col items-center justify-center gap-2 text-[13px] font-extrabold cursor-pointer transition ${
                          active
                            ? 'bg-[#0B6B43] text-white shadow-sm'
                            : 'text-slate-800 hover:bg-emerald-50/70'
                        }`}
                      >
                        <Icon className="w-6 h-6 stroke-[2]" />
                        <span className="truncate max-w-full">{t.label}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* TAB: RINGKASAN */}
        {detailTab === 'summary' && (
          isMobileView ? (
          <div className="space-y-3">
            <div className="grid grid-cols-12 gap-2.5">
              {/* Tahap Prospek Stepper */}
              <div className="col-span-8 bg-white rounded-2xl border border-slate-200/80 p-3 shadow-2xs space-y-2.5">
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <ClipboardList className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Tahap Prospek
                </h4>
                <div className="flex items-start justify-between relative pt-1">
                  <div className="absolute top-[13px] left-4 right-4 h-[2px] bg-slate-200" />
                  <div
                    className="absolute top-[13px] left-4 h-[2px] bg-[#0B7A4B] transition-all"
                    style={{ width: `${Math.min(100, (stageIdx / 3) * 85)}%` }}
                  />
                  {[
                    { label: 'Baru', done: stageIdx >= 0 },
                    { label: 'Proses', done: stageIdx >= 1 },
                    { label: 'Siap Aktif', done: stageIdx >= 2 },
                    { label: 'Mitra', done: false },
                  ].map((st, idx) => (
                    <div key={st.label} className="relative z-10 flex flex-col items-center gap-1 w-1/4">
                      <span
                        className={`w-5 h-5 rounded-full flex items-center justify-center border-2 ${
                          st.done
                            ? idx === stageIdx
                              ? 'bg-white border-[#0B7A4B] text-[#0B7A4B]'
                              : 'bg-[#0B7A4B] border-[#0B7A4B] text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        {idx < stageIdx ? (
                          <Check className="w-3 h-3 stroke-[3]" />
                        ) : (
                          <span className={`w-2 h-2 rounded-full ${st.done ? 'bg-[#0B7A4B]' : ''}`} />
                        )}
                      </span>
                      <span className={`text-[9px] leading-tight text-center ${idx === stageIdx ? 'font-extrabold text-[#044B2F]' : 'font-semibold text-slate-500'}`}>
                        {st.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Skor Potensi */}
              <div className="col-span-4 rounded-2xl bg-gradient-to-br from-[#FFFBEB] to-[#FEF3C7]/70 border border-amber-200/80 p-3 shadow-2xs text-center flex flex-col justify-center">
                <p className="text-[9.5px] font-extrabold text-amber-900 flex items-center justify-center gap-1">
                  <TrendingUp className="w-3 h-3 text-amber-600" />
                  Skor Potensi
                </p>
                <p className="text-xl font-extrabold text-slate-900 mt-1">
                  {score}
                  <span className="text-[11px] text-slate-500 font-bold"> /100</span>
                </p>
                <span className="mt-1 inline-block px-2 py-0.5 rounded-full bg-emerald-100 text-[#044B2F] text-[9px] font-extrabold mx-auto">
                  {score >= 80 ? 'Potensi Tinggi' : score >= 55 ? 'Potensi Sedang' : 'Perlu Edukasi'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2 text-xs">
                <h4 className="font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Store className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Informasi Usaha
                </h4>
                <dl className="space-y-1 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Kategori</dt>
                    <dd className="font-bold text-slate-900 uppercase">{selectedProspect.category_slug}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Est. Kuota / Bln</dt>
                    <dd className="font-bold text-[#0B7A4B]">{selectedProspect.estimated_monthly_quota} voucher</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Target Follow-up</dt>
                    <dd className="font-bold text-slate-800">{formatDateId(selectedProspect.next_follow_up_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">PIC Marketing</dt>
                    <dd className="font-semibold text-slate-800 truncate">{selectedProspect.assigned_to?.name || 'Tim Marketing'}</dd>
                  </div>
                </dl>
              </div>

              <div className="bg-[#F1FAF5] rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs space-y-1.5 text-xs">
                <h4 className="font-extrabold text-[#044B2F] flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Catatan Singkat
                </h4>
                <p className="text-[11px] text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedProspect.notes || 'Belum ada catatan prospek. Tekan Tambah Aktivitas untuk mencatat hasil komunikasi.'}
                </p>
              </div>
            </div>

            {/* Aktivitas Terakhir */}
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Aktivitas Terakhir
                </h4>
                <button
                  type="button"
                  onClick={() => setDetailTab('activity')}
                  className="text-[11px] font-bold text-[#0B7A4B] cursor-pointer hover:underline"
                >
                  Lihat Semua ›
                </button>
              </div>
              <div className="space-y-2.5">
                {timelineItems.slice(0, 3).map((ev) => {
                  const Icon = ev.icon;
                  return (
                    <div key={ev.id} className="flex items-start gap-2.5 text-[11px]">
                      <span className="w-7 h-7 rounded-full bg-emerald-50 border border-emerald-200 text-[#0B7A4B] flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-extrabold text-slate-900">{ev.title}</p>
                        <p className="text-slate-600 line-clamp-2">{ev.body}</p>
                      </div>
                      <span className="text-[9.5px] text-slate-400 shrink-0">{ev.time}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          ) : (
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* Left Column (col-span-6): Tahap Prospek + Informasi Usaha + Catatan Singkat */}
            <div className="col-span-6 space-y-4">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4">
                <h4 className="text-[16.5px] font-black text-slate-900 flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#0A6A42]" />
                  <span>Tahap Prospek</span>
                </h4>
                <div className="flex items-start justify-between relative pt-1">
                  <div className="absolute top-[16px] left-[12.5%] right-[12.5%] h-[3px] bg-slate-200" />
                  <div
                    className="absolute top-[16px] left-[12.5%] h-[3px] bg-[#16A34A] transition-all"
                    style={{ width: `${Math.min(75, (stageIdx / 3) * 75)}%` }}
                  />
                  {[
                    { label: 'Baru', date: formatDateId(selectedProspect.created_at), done: stageIdx >= 0 },
                    { label: 'Dalam Proses', date: '', done: stageIdx >= 1 },
                    { label: 'Siap Aktivasi', date: '', done: stageIdx >= 2 },
                    { label: 'Menjadi Mitra', date: '', done: false },
                  ].map((st, idx) => (
                    <div key={st.label} className="relative z-10 flex flex-col items-center gap-1.5 w-1/4">
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center border-[3px] ${
                          st.done
                            ? idx === stageIdx
                              ? 'bg-white border-[#16A34A] text-[#16A34A] shadow-2xs'
                              : 'bg-[#16A34A] border-[#16A34A] text-white'
                            : 'bg-white border-slate-300 text-transparent'
                        }`}
                      >
                        {idx < stageIdx ? (
                          <Check className="w-4 h-4 stroke-[3.2]" />
                        ) : (
                          <span className={`w-2.5 h-2.5 rounded-full ${st.done ? 'bg-[#16A34A]' : ''}`} />
                        )}
                      </span>
                      <span className={`text-[12.5px] leading-tight text-center ${idx === stageIdx ? 'font-black text-slate-950' : idx < stageIdx ? 'font-extrabold text-slate-800' : 'font-semibold text-slate-500'}`}>
                        {st.label}
                      </span>
                      {st.date && (
                        <span className="text-[10.5px] text-slate-500 font-medium">{st.date}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 items-stretch">
                <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.16)] p-5 space-y-3">
                  <h4 className="text-[15.5px] font-black text-slate-900 flex items-center gap-2">
                    <Store className="w-5 h-5 text-[#0A6A42]" />
                    <span>Informasi Usaha</span>
                  </h4>
                  <dl className="space-y-2 text-[13px]">
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-5 text-slate-600">Kategori</dt>
                      <dd className="col-span-7 font-extrabold text-slate-900 uppercase">
                        : {selectedProspect.category_slug}
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-5 text-slate-600">Est. Kuota</dt>
                      <dd className="col-span-7 font-extrabold text-[#0A6A42]">
                        : {selectedProspect.estimated_monthly_quota}/bln
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-5 text-slate-600">Target</dt>
                      <dd className="col-span-7 font-bold text-slate-900">
                        : {formatDateId(selectedProspect.next_follow_up_at)}
                      </dd>
                    </div>
                    <div className="grid grid-cols-12 gap-1">
                      <dt className="col-span-5 text-slate-600">Nilai Potensi</dt>
                      <dd className="col-span-7 font-extrabold text-slate-900">
                        : {score >= 80 ? 'Tinggi' : score >= 55 ? 'Sedang' : 'Rendah'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.16)] p-5 space-y-2.5 flex flex-col">
                  <h4 className="text-[15.5px] font-black text-slate-900 flex items-center gap-2">
                    <StickyNote className="w-5 h-5 text-[#0A6A42]" />
                    <span>Catatan Singkat</span>
                  </h4>
                  <div className="flex-1 rounded-xl bg-[#EEF9F2] border border-emerald-100 p-3 text-[12.5px] text-slate-800 leading-relaxed whitespace-pre-line">
                    {selectedProspect.notes || 'Belum ada catatan prospek. Klik Jadwalkan untuk menambahkan hasil komunikasi.'}
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column (col-span-6): Skor Potensi + Aktivitas Terakhir */}
            <div className="col-span-6 space-y-4">
              <div className="rounded-[22px] bg-[#FFFBEB] border border-[#F3E2A2] shadow-2xs px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <TrendingUp className="w-9 h-9 text-[#F59E0B] shrink-0" />
                  <div>
                    <p className="text-[14px] font-extrabold text-slate-800">Skor Potensi</p>
                    <p className="text-[32px] font-black text-slate-950 leading-none tabular-nums">
                      {score}
                      <span className="text-[18px] text-slate-600 font-bold"> / 100</span>
                    </p>
                  </div>
                </div>
                <span className="h-10 w-px bg-amber-200/80 shrink-0" aria-hidden="true" />
                <span className="px-5 py-2 rounded-full bg-[#DCFCE7] text-[#054A2E] text-[14px] font-extrabold shrink-0">
                  {score >= 80 ? 'Potensi Tinggi' : score >= 55 ? 'Potensi Sedang' : 'Perlu Edukasi'}
                </span>
              </div>

              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-5 space-y-3.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[16.5px] font-black text-slate-900 flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#0A6A42]" />
                    <span>Aktivitas Terakhir</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => setDetailTab('activity')}
                    className="text-[13px] font-extrabold text-[#0A6A42] inline-flex items-center gap-0.5 cursor-pointer hover:underline"
                  >
                    <span>Lihat Semua</span>
                    <ChevronRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>

                <div className="relative pl-6 space-y-4">
                  <div className="absolute left-[7px] top-3 bottom-3 w-[2px] bg-[#16A34A]/50" aria-hidden="true" />
                  {timelineItems.slice(0, 3).map((ev) => {
                    const Icon = ev.icon;
                    return (
                      <div key={ev.id} className="relative flex items-start gap-3">
                        <span className="absolute -left-[21px] top-2.5 w-3 h-3 rounded-full bg-[#16A34A] ring-4 ring-white" />
                        <span className="w-9 h-9 rounded-xl bg-[#EAF7EF] border border-emerald-100 text-[#0A6A42] flex items-center justify-center shrink-0">
                          <Icon className="w-4.5 h-4.5" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[13.5px] font-extrabold text-slate-900 truncate">
                            {ev.title}
                          </p>
                          <p className="text-[12px] text-slate-600 line-clamp-2 leading-snug">
                            {ev.body}
                          </p>
                        </div>
                        <span className="text-[11.5px] font-semibold text-slate-500 shrink-0 whitespace-nowrap pt-0.5">
                          {ev.time}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
          )
        )}

        {/* TAB: AKTIVITAS (Image 4 & Desktop Follow-up Reference) */}
        {detailTab === 'activity' && (
          isMobileView ? (
            <div className="space-y-3">
              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-3">
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Riwayat Komunikasi
                </h4>
                <div className="space-y-3 relative pl-3 border-l-2 border-emerald-200 ml-3">
                  {timelineItems.map((ev) => {
                    const Icon = ev.icon;
                    return (
                      <div key={ev.id} className="relative flex items-start gap-2.5 text-[11px]">
                        <span className="absolute -left-[25px] top-0 w-6 h-6 rounded-full bg-white border-2 border-[#0B7A4B] text-[#0B7A4B] flex items-center justify-center">
                          <Icon className="w-3 h-3" />
                        </span>
                        <div className="flex-1 min-w-0 bg-slate-50/70 rounded-xl p-2.5 border border-slate-100">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-extrabold text-slate-900">{ev.title}</p>
                            <span className="text-[9.5px] text-slate-400 shrink-0">{ev.time}</span>
                          </div>
                          <p className="text-slate-600 mt-0.5 leading-relaxed">{ev.body}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFFBEB] border border-amber-200/80 p-3.5 shadow-2xs space-y-2">
                <h4 className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  Rencana Tindak Lanjut (Follow-up)
                </h4>
                <div className="grid grid-cols-2 gap-2.5 text-[11px]">
                  <div>
                    <p className="text-slate-500 font-semibold">Jadwal Berikutnya</p>
                    <p className="font-extrabold text-slate-900 mt-0.5">
                      {formatDateId(selectedProspect.next_follow_up_at)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500 font-semibold">Status Saat Ini</p>
                    <p className="font-extrabold text-[#044B2F] mt-0.5">
                      {STAGE_META[selectedProspect.stage]?.label || selectedProspect.stage}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs space-y-2 text-xs">
                <h4 className="font-extrabold text-slate-900">Status &amp; Tindakan</h4>
                <select
                  value={selectedProspect.stage}
                  onChange={(e) => handleUpdateProspect(selectedProspect.id, { stage: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B]"
                >
                  <option value="prospek">Baru</option>
                  <option value="dihubungi">Sudah Dihubungi (Dalam Proses)</option>
                  <option value="negosiasi">Negosiasi Manfaat (Dalam Proses)</option>
                  <option value="siap_aktif">Siap Aktivasi</option>
                  <option value="ditolak">Dibatalkan</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.92fr)] gap-5 items-start">
              {/* Left: Riwayat Komunikasi */}
              <div className="bg-white rounded-[24px] border border-slate-200/85 shadow-[0_8px_24px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4 min-w-0">
                <div className="flex items-center justify-between gap-3">
                  <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2.5">
                    <Clock className="w-6 h-6 text-[#0B7A4B]" />
                    <span>Riwayat Komunikasi</span>
                  </h4>
                  <div className="relative">
                    <select
                      value={activityFilter}
                      onChange={(e) => setActivityFilter(e.target.value as 'all' | 'note' | 'system')}
                      aria-label="Filter aktivitas"
                      className="appearance-none pl-4 pr-9 py-1.5 rounded-full bg-white border border-slate-200 text-[12.5px] font-bold text-slate-800 cursor-pointer focus:outline-none focus:border-[#0B7A4B]"
                    >
                      <option value="all">Semua Aktivitas</option>
                      <option value="note">Catatan Follow-up</option>
                      <option value="system">Riwayat Sistem</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#0B7A4B] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="relative pl-6 space-y-1">
                  <div className="absolute left-[7px] top-5 bottom-5 w-[2px] bg-[#0B7A4B]/45" aria-hidden="true" />
                  {timelineItems
                    .filter((ev) =>
                      activityFilter === 'note'
                        ? ev.id !== 'created'
                        : activityFilter === 'system'
                        ? ev.id === 'created'
                        : true
                    )
                    .map((ev) => {
                      const Icon = ev.icon;
                      return (
                        <div
                          key={ev.id}
                          className="relative flex items-center gap-3.5 py-2.5 border-b border-slate-100 last:border-b-0"
                        >
                          <span className="w-3 h-3 rounded-full bg-[#0B7A4B] ring-4 ring-emerald-50 absolute -left-[22px] top-1/2 -translate-y-1/2" />
                          <span className="w-11 h-11 rounded-2xl bg-[#EEF8F2] text-[#0B7A4B] flex items-center justify-center shrink-0">
                            <Icon className="w-5 h-5" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14.5px] font-extrabold text-slate-900 truncate">
                              {ev.title}
                            </p>
                            <p className="text-[12.5px] text-slate-600 line-clamp-2 leading-snug">
                              {ev.body}
                            </p>
                          </div>
                          <span className="text-[11.5px] font-medium text-slate-600 text-right shrink-0 max-w-[116px] leading-snug">
                            {ev.time}
                          </span>
                          <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Right: Follow-up Plan + Status & Tindakan + 3 CTA Pills */}
              <div className="space-y-4 min-w-0">
                <div className="rounded-[24px] bg-[#FFF9E8] border border-[#F3E2A2] p-5 space-y-3.5 shadow-2xs">
                  <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2.5">
                    <Calendar className="w-6 h-6 text-[#EAB308] shrink-0" />
                    <span>Rencana Tindak Lanjut (Follow-up)</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-4 items-start pt-1">
                    <div className="flex items-start gap-2.5">
                      <Calendar className="w-5 h-5 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div>
                        <p className="text-[12px] font-medium text-slate-600">Jadwal Berikutnya</p>
                        <p className="text-[15.5px] font-black text-slate-900 mt-0.5">
                          {formatDateId(selectedProspect.next_follow_up_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5 pl-4 border-l border-[#F0D98A]">
                      <Target className="w-5 h-5 text-[#0B7A4B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-[12px] font-medium text-slate-600">Agenda</p>
                        <p className="text-[12.5px] font-semibold text-slate-800 mt-0.5 leading-snug line-clamp-3">
                          {noteLines.length > 0
                            ? noteLines[noteLines.length - 1].replace(/^\[[^\]]+\]\s*/, '')
                            : selectedProspect.stage === 'siap_aktif'
                            ? 'Finalisasi skema program, kuota, dan jadwal aktivasi.'
                            : 'Tindak lanjut komunikasi dan verifikasi kebutuhan calon mitra.'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-[24px] bg-[#F0FAF4] border border-[#D3EFE0] p-5 space-y-3.5 shadow-2xs">
                  <h4 className="text-[19px] font-black text-slate-900 flex items-center gap-2.5">
                    <ClipboardCheck className="w-6 h-6 text-[#0B7A4B] shrink-0" />
                    <span>Status &amp; Tindakan</span>
                  </h4>
                  <div className="grid grid-cols-2 gap-3.5">
                    <div className="space-y-1.5">
                      <label className="block text-[12.5px] font-bold text-slate-700">
                        Status Prospek
                      </label>
                      <div className="relative">
                        <select
                          value={selectedProspect.stage}
                          onChange={(e) => handleUpdateProspect(selectedProspect.id, { stage: e.target.value })}
                          className="w-full appearance-none pl-4 pr-9 py-2.5 rounded-full bg-white border border-slate-200 text-[13px] font-extrabold text-[#0369A1] focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
                        >
                          <option value="prospek">Baru</option>
                          <option value="dihubungi">Dalam Proses (Dihubungi)</option>
                          <option value="negosiasi">Dalam Proses (Negosiasi)</option>
                          <option value="siap_aktif">Siap Aktivasi</option>
                          <option value="ditolak">Dibatalkan</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#0B7A4B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[12.5px] font-bold text-slate-700">
                        Tindak Lanjut Berikutnya
                      </label>
                      <div className="relative">
                        <select
                          defaultValue=""
                          onChange={(e) => {
                            const val = e.target.value;
                            e.target.value = '';
                            if (val === 'activity') {
                              setScheduleDate(selectedProspect.next_follow_up_at || '');
                              setActivityModalOpen(true);
                            } else if (val === 'siap_aktif') {
                              handleUpdateProspect(selectedProspect.id, { stage: 'siap_aktif' });
                            } else if (val === 'notes') {
                              setDetailTab('notes');
                            }
                          }}
                          className="w-full appearance-none pl-4 pr-9 py-2.5 rounded-full bg-white border border-slate-200 text-[13px] font-bold text-slate-800 focus:outline-none focus:border-[#0B7A4B] cursor-pointer shadow-2xs"
                        >
                          <option value="" disabled>Pilih tindakan cepat...</option>
                          <option value="activity">Jadwalkan / Catat Follow-up</option>
                          <option value="siap_aktif">Tandai Siap Aktivasi</option>
                          <option value="notes">Buka Semua Catatan</option>
                        </select>
                        <ChevronDown className="w-4 h-4 text-[#0B7A4B] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-[1fr_1fr_1.3fr] gap-3 pt-1">
                  {waHref ? (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noreferrer"
                      className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0B7A4B]/65 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 shadow-2xs transition whitespace-nowrap"
                    >
                      <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5 text-[#16A34A] shrink-0" aria-hidden="true">
                        <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.225 8.225 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.32a8.188 8.188 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24Zm-3.53 4.1c-.16 0-.43.06-.65.3-.23.25-.86.84-.86 2.05 0 1.21.88 2.38 1 2.54.13.17 1.71 2.74 4.22 3.73 2.09.82 2.51.66 2.97.62.45-.04 1.46-.6 1.67-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.16-.48-.29-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.13-.17.25-.64.8-.78.97-.15.16-.29.18-.54.06-.25-.12-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.13-.15.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.13-.54-1.34-.76-1.83-.19-.45-.39-.38-.54-.39h-.46Z" />
                      </svg>
                      <span>Kirim Pesan</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showToast('Nomor telepon prospek belum tercatat.', 'info')}
                      className="py-3 px-4 rounded-full bg-white border border-slate-200 text-slate-500 text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <MessageCircle className="w-4.5 h-4.5 shrink-0" />
                      <span>Kirim Pesan</span>
                    </button>
                  )}

                  {selectedProspect.contact_phone ? (
                    <a
                      href={`tel:${selectedProspect.contact_phone.replace(/[^\d+]/g, '')}`}
                      className="gratoz-press py-3 px-4 rounded-full bg-white hover:bg-emerald-50 border-[1.8px] border-[#0B7A4B]/65 text-[#044B2F] text-[14px] font-extrabold inline-flex items-center justify-center gap-2 shadow-2xs transition whitespace-nowrap"
                    >
                      <Phone className="w-4.5 h-4.5 text-[#0B7A4B] shrink-0" />
                      <span>Telepon</span>
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => showToast('Nomor telepon prospek belum tercatat.', 'info')}
                      className="py-3 px-4 rounded-full bg-white border border-slate-200 text-slate-500 text-[14px] font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <Phone className="w-4.5 h-4.5 shrink-0" />
                      <span>Telepon</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setScheduleDate(selectedProspect.next_follow_up_at || '');
                      setActivityModalOpen(true);
                    }}
                    className="gratoz-press py-3 px-5 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[14px] font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition whitespace-nowrap"
                  >
                    <CalendarPlus className="w-5 h-5 shrink-0" />
                    <span>Tambah Aktivitas</span>
                  </button>
                </div>
              </div>
            </div>
          )
        )}

        {/* TAB: DOKUMEN / RENCANA / CATATAN */}
        {detailTab === 'docs' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 text-center space-y-2">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-extrabold text-slate-800">Checklist Dokumen Onboarding</p>
            <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
              Kelengkapan dokumen (form kemitraan, logo gerai, daftar menu gratis/berbayar) diverifikasi saat prospek mencapai tahap <strong>Siap Aktivasi</strong>.
            </p>
          </div>
        )}

        {detailTab === 'plan' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5 text-xs">
            <h4 className="font-extrabold text-slate-900">Rencana Aktivasi &amp; Kuota</h4>
            <p className="text-slate-600">
              Estimasi kuota awal: <strong className="text-[#0B7A4B]">{selectedProspect.estimated_monthly_quota} voucher/bulan</strong>
            </p>
            <p className="text-slate-600">
              Jadwal tindak lanjut: <strong>{formatDateId(selectedProspect.next_follow_up_at)}</strong>
            </p>
            <button
              type="button"
              onClick={() => setActivityModalOpen(true)}
              className="gratoz-press px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-[#044B2F] text-xs font-extrabold cursor-pointer"
            >
              Atur Jadwal Follow-up
            </button>
          </div>
        )}

        {detailTab === 'notes' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5 text-xs">
            <h4 className="font-extrabold text-slate-900">Semua Catatan Prospek</h4>
            <p className="text-slate-700 leading-relaxed whitespace-pre-line">
              {selectedProspect.notes || 'Belum ada catatan tambahan.'}
            </p>
            <button
              type="button"
              onClick={() => setActivityModalOpen(true)}
              className="gratoz-press px-4 py-2 rounded-full bg-[#0B7A4B] text-white text-xs font-extrabold cursor-pointer"
            >
              + Tambah Catatan
            </button>
          </div>
        )}

        {/* Bottom 3-Button Action Bar (hidden on desktop activity tab which embeds its own 3 buttons) */}
        {(isMobileView || detailTab !== 'activity') && (
        <div className={`grid grid-cols-3 pt-1 ${isMobileView ? 'gap-2' : 'gap-5'}`}>
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className={`gratoz-press rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0A6A42]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center gap-2 shadow-2xs transition ${
                isMobileView ? 'py-2.5 px-2 text-[11px]' : 'py-3.5 px-6 text-[15.5px]'
              }`}
            >
              {isMobileView ? <MessageCircle className="w-3.5 h-3.5" /> : <Phone className="w-5 h-5" />}
              {detailTab === 'activity' ? 'Kirim Pesan' : 'Hubungi'}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => showToast('Nomor telepon prospek belum tercatat.', 'info')}
              className={`rounded-full bg-white border-[1.5px] border-slate-200 text-slate-500 font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                isMobileView ? 'py-2.5 px-2 text-[11px]' : 'py-3.5 px-6 text-[15.5px]'
              }`}
            >
              <Phone className={isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
              Hubungi
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setScheduleDate(selectedProspect.next_follow_up_at || '');
              setActivityModalOpen(true);
            }}
            className={`gratoz-press rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0A6A42]/65 text-[#044B2F] font-extrabold inline-flex items-center justify-center gap-2 shadow-2xs cursor-pointer transition ${
              isMobileView ? 'py-2.5 px-2 text-[11px]' : 'py-3.5 px-6 text-[15.5px]'
            }`}
          >
            <Calendar className={`${isMobileView ? 'w-3.5 h-3.5' : 'w-5 h-5'} text-[#0A6A42]`} />
            Jadwalkan
          </button>
          <button
            type="button"
            onClick={() =>
              detailTab === 'activity' ? setActivityModalOpen(true) : setStatusModalOpen(true)
            }
            className={`gratoz-press rounded-full text-white font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_8px_18px_-6px_rgba(11,122,75,0.6)] cursor-pointer transition ${
              isMobileView ? 'py-2.5 px-2 text-[11px]' : 'py-3.5 px-6 text-[15.5px]'
            }`}
            style={{
              background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
            }}
          >
            {isMobileView ? <Plus className="w-3.5 h-3.5" /> : <SquarePen className="w-5 h-5" />}
            {detailTab === 'activity' ? 'Aktivitas' : 'Update Status'}
          </button>
        </div>
        )}

        {/* Add Activity / Schedule Modal */}
        {activityModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setActivityModalOpen(false)}
              className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`gratoz-pop w-full max-w-md bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
              >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-slate-900">Catat Aktivitas &amp; Follow-up</h4>
                  <button type="button" onClick={() => setActivityModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <form onSubmit={handleAppendActivity} className="p-4 space-y-3 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tanggal Follow-up Berikutnya</label>
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Ringkasan Komunikasi / Catatan</label>
                    <textarea
                      rows={3}
                      value={activityNote}
                      onChange={(e) => setActivityNote(e.target.value)}
                      placeholder="Contoh: Follow-up via WhatsApp, pemilik tertarik skema makan gratis 30 porsi/hari."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={saving}
                    className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] text-white font-extrabold cursor-pointer"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Aktivitas'}
                  </button>
                </form>
              </div>
            </div>,
            (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
          )}

        {/* Quick Update Status Modal */}
        {statusModalOpen &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setStatusModalOpen(false)}
              className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`gratoz-pop w-full max-w-sm bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
              >
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h4 className="font-extrabold text-sm text-slate-900">Perbarui Status Prospek</h4>
                  <button type="button" onClick={() => setStatusModalOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="p-4 space-y-2">
                  {(
                    [
                      { key: 'prospek', label: 'Baru' },
                      { key: 'dihubungi', label: 'Sudah Dihubungi (Proses)' },
                      { key: 'negosiasi', label: 'Negosiasi Manfaat (Proses)' },
                      { key: 'siap_aktif', label: 'Siap Aktivasi' },
                      { key: 'ditolak', label: 'Dibatalkan' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={async () => {
                        await handleUpdateProspect(selectedProspect.id, { stage: opt.key });
                        setStatusModalOpen(false);
                      }}
                      className={`w-full py-2.5 px-4 rounded-xl text-xs font-extrabold text-left border cursor-pointer flex items-center justify-between ${
                        selectedProspect.stage === opt.key
                          ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {selectedProspect.stage === opt.key && <Check className="w-4 h-4 text-[#0B7A4B]" />}
                    </button>
                  ))}
                </div>
              </div>
            </div>,
            (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
          )}
      </div>
    );
  }

  // LIST VIEW (Matches Reference Images 1 & 2 pixel-for-pixel)
  const getProspectCatInfo = (p: PartnerProspect) => {
    const hay = `${p.category_slug} ${p.business_name}`.toLowerCase();
    if (hay.includes('karaoke') || hay.includes('sing')) return { icon: Mic, label: 'Hiburan – Karaoke' };
    if (hay.includes('biliar') || hay.includes('billiard') || hay.includes('cue')) return { icon: Gamepad2, label: 'Hiburan – Biliar' };
    if (hay.includes('spa') || hay.includes('relaks') || hay.includes('care')) return { icon: Flower2, label: 'Perawatan – Spa & Relaksasi' };
    if (hay.includes('kopi') || hay.includes('kafe') || hay.includes('coffee') || hay.includes('matcha') || hay.includes('teh')) return { icon: Coffee, label: 'Kafe & Minuman' };
    if (p.category_slug === 'fun') return { icon: Gamepad2, label: 'FUN – Hiburan' };
    return { icon: Utensils, label: 'Kuliner – Rumah Makan' };
  };

  const getStageBadge = (stage: PartnerProspect['stage']) => {
    switch (stage) {
      case 'prospek':
        return { icon: UserPlus, label: 'Baru', cls: 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF]', datePrefix: 'Entri' };
      case 'dihubungi':
      case 'negosiasi':
        return { icon: Clock, label: 'Dalam Proses', cls: 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#0369A1]', datePrefix: 'Follow up' };
      case 'siap_aktif':
        return { icon: Hourglass, label: 'Siap Aktivasi', cls: 'bg-[#FFF9EB] border border-[#FCD34D]/80 text-[#92400E]', datePrefix: 'Target' };
      default:
        return { icon: X, label: 'Dibatalkan', cls: 'bg-rose-50 border border-rose-200 text-rose-700', datePrefix: 'Update' };
    }
  };

  const pageNumbers = Array.from({ length: totalPages }, (_, i) => i + 1).slice(
    Math.max(0, safePage - 2),
    Math.max(3, safePage + 1)
  );

  return (
    <div className="space-y-3.5">
      {isMobileView ? (
        <>
          {/* Mobile Seamless Diagonal Emerald Hero + Overlapping White Search & 4-KPI Sheet */}
          <div className="-mx-3.5 -mt-3 rounded-none">
            <section
              className="relative overflow-hidden text-white px-4 pt-3.5 pb-8"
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
                  <linearGradient id="prRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
                    <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
                  </linearGradient>
                  <linearGradient id="prRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
                    <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
                  </linearGradient>
                </defs>
                <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#prRibL)" />
                <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#prRibR)" />
              </svg>

              <div className="relative z-10 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <ProspectClipboardSvg className="w-9 h-10 shrink-0" />
                  <div className="min-w-0 space-y-0.5">
                    <h2 className="text-[14.5px] font-extrabold leading-tight tracking-tight">
                      Daftar Calon Mitra (Prospek Bisnis)
                    </h2>
                    <p className="text-[10px] text-emerald-50/92 leading-snug">
                      Kelola prospek mitra, pantau status, dan tindak lanjut hingga menjadi mitra aktif GRATOZ.
                    </p>
                  </div>
                </div>
                <ProspectStorePlusSvg className="w-[68px] h-[64px] shrink-0 -mr-1" />
              </div>
            </section>

            {/* Mobile Overlapping White Rounded Sheet */}
            <div className="relative z-10 -mt-5 bg-white rounded-t-[24px] px-3 pt-3 pb-3 shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-2.5">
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
                    placeholder="Cari nama bisnis, pemilik, atau lokasi..."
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
                  {['all', 'food', 'fun', 'care', 'travel', 'daily'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setCatFilter(c);
                        setPage(1);
                      }}
                      className={`px-3 py-1 rounded-full text-[10.5px] font-bold uppercase cursor-pointer ${
                        catFilter === c ? 'bg-[#0B7A4B] text-white' : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {c === 'all' ? 'Semua Kategori' : c}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2">
                <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center">
                  <KpiUsersGreenSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[17px] font-extrabold text-slate-900 leading-none">{prospects.length}</p>
                  <p className="text-[9px] font-semibold text-slate-700 mt-1 leading-tight">Total Prospek</p>
                </div>
                <div className="rounded-2xl bg-[#EEF6FF] px-1.5 py-2.5 text-center flex flex-col items-center">
                  <KpiClockBlueSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[17px] font-extrabold text-slate-900 leading-none">{processCount}</p>
                  <p className="text-[9px] font-semibold text-slate-700 mt-1 leading-tight">Dalam Proses</p>
                </div>
                <div className="rounded-2xl bg-[#FFF9EB] px-1.5 py-2.5 text-center flex flex-col items-center">
                  <KpiCheckGoldSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[17px] font-extrabold text-slate-900 leading-none">{stageCounts.siap_aktif}</p>
                  <p className="text-[9px] font-semibold text-slate-700 mt-1 leading-tight">Siap Aktivasi</p>
                </div>
                <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center">
                  <KpiHandshakeGreenSvg className="w-6.5 h-6.5 mb-1" />
                  <p className="text-[17px] font-extrabold text-slate-900 leading-none">{activePartnersCount}</p>
                  <p className="text-[9px] font-semibold text-slate-700 mt-1 leading-tight">Menjadi Mitra</p>
                </div>
              </div>
            </div>
          </div>

          {/* Mobile Stage Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {(
              [
                { key: 'all', label: `Semua (${prospects.length})` },
                { key: 'prospek', label: `Baru (${stageCounts.prospek})` },
                { key: 'process', label: `Proses (${processCount})` },
                { key: 'siap_aktif', label: `Siap Aktivasi (${stageCounts.siap_aktif})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setStageFilter(pill.key);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  stageFilter === pill.key
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {pill.label}
              </button>
            ))}
            {onOpenPartners && (
              <button
                type="button"
                onClick={onOpenPartners}
                className="px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer bg-white border border-slate-200 text-[#0B7A4B] hover:bg-emerald-50 transition"
              >
                Mitra ({activePartnersCount})
              </button>
            )}
            {stageCounts.ditolak > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStageFilter('ditolak');
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  stageFilter === 'ditolak'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                Batal ({stageCounts.ditolak})
              </button>
            )}
          </div>

          {/* Mobile Prospect Cards */}
          {pageItems.length === 0 ? (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
              <ClipboardList className="w-8 h-8 text-slate-300 mx-auto" />
              <p className="text-xs font-bold text-slate-700">Belum ada calon mitra pada filter ini.</p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {pageItems.map((p) => {
                const cat = getProspectCatInfo(p);
                const CatIcon = cat.icon;
                const st = getStageBadge(p.stage);
                const StIcon = st.icon;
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
                      src={getCategoryThumb(p.category_slug, p.business_name)}
                      alt={p.business_name}
                      className="w-[68px] h-[52px] rounded-xl object-cover shrink-0 border border-slate-100"
                    />
                    <div className="flex-1 min-w-0 space-y-0.5">
                      <h4 className="font-extrabold text-[12.5px] text-slate-900 truncate leading-snug">
                        {p.business_name}
                      </h4>
                      <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                        <CatIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{cat.label}</span>
                      </p>
                      <p className="text-[10px] text-slate-600 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{p.city}</span>
                      </p>
                    </div>
                    <div className="text-right shrink-0 flex flex-col items-end gap-1">
                      <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold inline-flex items-center gap-1 whitespace-nowrap ${st.cls}`}>
                        <StIcon className="w-2.5 h-2.5 shrink-0" />
                        <span>{st.label}</span>
                      </span>
                      <span className="text-[8.5px] text-slate-500 inline-flex items-center gap-0.5 whitespace-nowrap">
                        <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        <span>{st.datePrefix}: {formatDateId(p.next_follow_up_at)}</span>
                      </span>
                    </div>
                    <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {/* Mobile Pagination */}
          <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5">
            <span>
              Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
              {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} prospek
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
                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`w-6.5 h-6.5 rounded-lg text-[10.5px] font-extrabold flex items-center justify-center cursor-pointer ${
                      num === safePage
                        ? 'bg-[#0B7A4B] text-white shadow-2xs'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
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

          {/* Mobile Bottom CTAs */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleExportCsv}
              className="gratoz-press py-2.5 px-3 rounded-full bg-white border border-slate-200 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Daftar
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="gratoz-press py-2.5 px-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Tambah Prospek Baru
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-3.5">
          {/* Desktop Full-Width Emerald Wave Hero Banner */}
          <section
            className="relative overflow-hidden text-white rounded-[22px] px-8 py-5 min-h-[114px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
            style={{
              background:
                'linear-gradient(116deg, #067A44 0%, #0A8C4F 44%, #109E56 76%, #18B458 100%)',
            }}
          >
            <svg
              viewBox="0 0 1200 130"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0H280C170 50 96 86 0 126V0Z" fill="#4ADE80" fillOpacity="0.34" />
              <path d="M0 44C95 72 175 102 245 130H0V44Z" fill="#045A38" fillOpacity="0.3" />
              <path d="M840 130C950 90 1070 48 1200 12V130H840Z" fill="#4ADE80" fillOpacity="0.36" />
              <path d="M980 130C1065 102 1138 72 1200 46V130H980Z" fill="#A3E635" fillOpacity="0.48" />
            </svg>

            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <ProspectClipboardSvg className="w-[58px] h-[64px] shrink-0" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[28px] font-black leading-tight tracking-tight text-white">
                  Daftar Calon Mitra (Prospek Bisnis)
                </h2>
                <p className="text-[14px] text-emerald-50/95 font-medium leading-snug">
                  Kelola prospek mitra, pantau status, dan tindak lanjut hingga menjadi mitra aktif GRATOZ.
                </p>
              </div>
            </div>

            <ProspectStorePlusSvg className="relative z-10 w-[108px] h-[94px] shrink-0 mr-2 drop-shadow-[0_8px_16px_rgba(2,63,39,0.28)]" />
          </section>

          {/* Desktop 1-Row Search + Filter + 4 Horizontal Pastel KPI Cards */}
          <div className="grid grid-cols-[minmax(0,1.45fr)_auto_repeat(4,minmax(122px,0.52fr))] gap-2.5 items-center">
            <div className="relative min-w-0">
              <Search className="w-4.5 h-4.5 text-[#0B7A4B] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama bisnis, pemilik, atau lokasi..."
                className="w-full pl-11 pr-4 py-3 rounded-full bg-white border border-slate-200 text-[13.5px] text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`px-4 py-3 rounded-full border text-[13.5px] font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition shadow-2xs ${
                showFilters || catFilter !== 'all'
                  ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                  : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4 text-[#0B7A4B]" />
              <span>Filter</span>
              <ChevronDown className="w-4 h-4 text-[#0B7A4B]" />
            </button>

            <div className="rounded-2xl bg-[#EEFBF3] px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs min-w-0">
              <KpiUsersGreenSvg className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-[21px] font-black text-slate-900 leading-none tabular-nums">
                  {prospects.length}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  Total Prospek
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#EEF6FF] px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs min-w-0">
              <KpiClockBlueSvg className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-[21px] font-black text-slate-900 leading-none tabular-nums">
                  {processCount}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  Dalam Proses
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF9EB] px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs min-w-0">
              <KpiCheckGoldSvg className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-[21px] font-black text-slate-900 leading-none tabular-nums">
                  {stageCounts.siap_aktif}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  Siap Aktivasi
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-[#EEFBF3] px-3.5 py-2.5 flex items-center gap-2.5 shadow-2xs min-w-0">
              <KpiHandshakeGreenSvg className="w-8 h-8 shrink-0" />
              <div className="min-w-0">
                <p className="text-[21px] font-black text-slate-900 leading-none tabular-nums">
                  {activePartnersCount}
                </p>
                <p className="text-[11px] font-semibold text-slate-700 truncate mt-0.5">
                  Menjadi Mitra
                </p>
              </div>
            </div>
          </div>

          {showFilters && (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3 flex flex-wrap items-center gap-2 shadow-2xs">
              <span className="text-xs font-extrabold text-slate-600 mr-1">Kategori:</span>
              {['all', 'food', 'fun', 'care', 'travel', 'daily'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCatFilter(c);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold uppercase cursor-pointer transition ${
                    catFilter === c
                      ? 'bg-[#0B6B43] text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-emerald-50'
                  }`}
                >
                  {c === 'all' ? 'Semua Kategori' : c}
                </button>
              ))}
            </div>
          )}

          {/* Equal-Width Stage Filter Bar */}
          <div className={`grid gap-2.5 ${stageCounts.ditolak > 0 ? 'grid-cols-6' : 'grid-cols-5'}`}>
            {(
              [
                { key: 'all', label: `Semua (${prospects.length})` },
                { key: 'prospek', label: `Baru (${stageCounts.prospek})` },
                { key: 'process', label: `Proses (${processCount})` },
                { key: 'siap_aktif', label: `Siap Aktivasi (${stageCounts.siap_aktif})` },
              ] as const
            ).map((pill) => (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setStageFilter(pill.key);
                  setPage(1);
                }}
                className={`py-2.5 px-4 rounded-full text-[13.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  stageFilter === pill.key
                    ? 'bg-[#0B6B43] text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                {pill.label}
              </button>
            ))}
            {onOpenPartners && (
              <button
                type="button"
                onClick={onOpenPartners}
                className="py-2.5 px-4 rounded-full text-[13.5px] font-extrabold whitespace-nowrap cursor-pointer bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50 hover:text-[#044B2F] transition"
              >
                Mitra ({activePartnersCount})
              </button>
            )}
            {stageCounts.ditolak > 0 && (
              <button
                type="button"
                onClick={() => {
                  setStageFilter('ditolak');
                  setPage(1);
                }}
                className={`py-2.5 px-4 rounded-full text-[13.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                  stageFilter === 'ditolak'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-rose-50'
                }`}
              >
                Batal ({stageCounts.ditolak})
              </button>
            )}
          </div>

          {/* Crisp Desktop Prospect Table Card */}
          <div className="bg-white rounded-[22px] border border-slate-200/85 shadow-[0_8px_22px_-16px_rgba(4,75,47,0.2)] overflow-hidden">
            {pageItems.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <ClipboardList className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">
                  Belum ada calon mitra pada filter ini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {pageItems.map((p) => {
                  const cat = getProspectCatInfo(p);
                  const CatIcon = cat.icon;
                  const st = getStageBadge(p.stage);
                  const StIcon = st.icon;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(p.id);
                        setDetailTab('summary');
                      }}
                      className="w-full px-5 py-3 flex items-center gap-4 text-left hover:bg-emerald-50/35 cursor-pointer transition"
                    >
                      <img
                        src={getCategoryThumb(p.category_slug, p.business_name)}
                        alt={p.business_name}
                        className="w-[116px] h-[54px] rounded-xl object-cover shrink-0 border border-slate-200/70"
                      />

                      <div className="flex-1 min-w-0 space-y-0.5">
                        <h4 className="font-extrabold text-[15.5px] text-slate-900 truncate leading-snug">
                          {p.business_name}
                        </h4>
                        <div className="flex items-center gap-5 text-[12.5px] text-slate-600 font-medium flex-wrap">
                          <span className="inline-flex items-center gap-1.5">
                            <CatIcon className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                            <span>{cat.label}</span>
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                            <span>{p.city}</span>
                          </span>
                        </div>
                      </div>

                      <span className="h-10 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                      <div className="w-[210px] shrink-0 space-y-1">
                        <span
                          className={`px-3 py-0.5 rounded-full text-[12px] font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap ${st.cls}`}
                        >
                          <StIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>{st.label}</span>
                        </span>
                        <p className="text-[12px] text-slate-600 font-medium inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Calendar className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                          <span>
                            {st.datePrefix}: {formatDateId(p.next_follow_up_at)}
                          </span>
                        </p>
                      </div>

                      <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Pagination Row */}
          <div className="flex items-center justify-between gap-4 text-[13px] font-medium text-slate-600 px-1">
            <span>
              Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
              {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} prospek
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {pageNumbers.map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setPage(num)}
                    className={`w-8 h-8 rounded-full text-[13px] font-extrabold flex items-center justify-center cursor-pointer transition ${
                      num === safePage
                        ? 'bg-[#0B6B43] text-white shadow-xs'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="w-8 h-8 rounded-full bg-white border border-slate-200 flex items-center justify-center disabled:opacity-40 cursor-pointer hover:bg-slate-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom 2-Button Full-Width Pill Row */}
          <div className="grid grid-cols-2 gap-4 pt-1 pb-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white hover:bg-emerald-50 border-[2px] border-[#0B7A4B]/70 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-2xs cursor-pointer transition"
            >
              <Download className="w-5 h-5" />
              <span>Unduh Daftar</span>
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="gratoz-press py-3.5 px-6 rounded-full bg-[#0B6B43] hover:bg-[#065233] text-white text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-md cursor-pointer transition"
            >
              <span className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center">
                <Plus className="w-4 h-4 stroke-[2.8]" />
              </span>
              <span>Tambah Prospek Baru</span>
            </button>
          </div>
        </div>
      )}

      {/* Add Prospect Modal */}
      {addOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setAddOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">Tambah Calon Mitra Baru</h4>
                <button type="button" onClick={() => setAddOpen(false)} className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAddProspect} className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Usaha</label>
                  <input required value={form.business_name} onChange={(e) => setForm({ ...form, business_name: e.target.value })} placeholder="Contoh: Bakso Mas Budi" className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select value={form.category_slug} onChange={(e) => setForm({ ...form, category_slug: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]">
                      <option value="food">FOOD</option>
                      <option value="fun">FUN</option>
                      <option value="care">CARE</option>
                      <option value="travel">TRAVEL</option>
                      <option value="daily">DAILY</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nama PIC / Pemilik</label>
                    <input required value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">No. HP / WA</label>
                    <input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} placeholder="0812..." className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Est. Kuota / Bulan</label>
                    <input type="number" min={10} value={form.estimated_monthly_quota} onChange={(e) => setForm({ ...form, estimated_monthly_quota: Number(e.target.value) })} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jadwal Follow-up</label>
                    <input type="date" value={form.next_follow_up_at} onChange={(e) => setForm({ ...form, next_follow_up_at: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan</label>
                  <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="Catatan awal hasil survei atau referensi..." className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]" />
                </div>
                <button type="submit" disabled={saving} className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer">
                  {saving ? 'Menyimpan...' : 'Simpan Prospek Baru'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
