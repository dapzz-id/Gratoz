import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
  StickyNote,
  Store,
  TrendingUp,
  User,
  UserPlus,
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
      <div className="space-y-3">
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

        {/* Emerald Wave Hero (Image 3 vs Image 4 header) */}
        <section
          className={`relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
            isMobileView ? 'rounded-[20px] px-4 py-3.5' : 'rounded-3xl px-6 py-5'
          }`}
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
                <h2 className="text-[15px] sm:text-lg font-extrabold leading-tight">
                  {detailTab === 'activity'
                    ? 'Aktivitas Komunikasi & Follow-up'
                    : 'Detail Calon Mitra (Prospek)'}
                </h2>
                <p className="text-[10.5px] sm:text-xs text-emerald-50/90 mt-0.5 leading-snug">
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

        {/* Prospect Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3.5 flex items-start gap-3">
          <img
            src={getCategoryThumb(selectedProspect.category_slug, selectedProspect.business_name)}
            alt={selectedProspect.business_name}
            className="w-[74px] h-[74px] rounded-2xl object-cover border border-slate-200/70 shrink-0"
          />
          <div className="flex-1 min-w-0 space-y-0.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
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

        {/* 5-Tab Bar */}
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

        {/* TAB: RINGKASAN (Image 3) */}
        {detailTab === 'summary' && (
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
        )}

        {/* TAB: AKTIVITAS (Image 4) */}
        {detailTab === 'activity' && (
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

        {/* Sticky-style Bottom 3-Button Action Bar */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {waHref ? (
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              className="gratoz-press py-2.5 px-2 rounded-full bg-white border border-emerald-200 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-2xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              {detailTab === 'activity' ? 'Kirim Pesan' : 'Hubungi'}
            </a>
          ) : (
            <button
              type="button"
              onClick={() => showToast('Nomor telepon prospek belum tercatat.', 'info')}
              className="py-2.5 px-2 rounded-full bg-white border border-slate-200 text-slate-500 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Phone className="w-3.5 h-3.5" />
              Hubungi
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setScheduleDate(selectedProspect.next_follow_up_at || '');
              setActivityModalOpen(true);
            }}
            className="gratoz-press py-2.5 px-2 rounded-full bg-white border border-slate-200 text-slate-800 text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-2xs cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-[#0B7A4B]" />
            Jadwalkan
          </button>
          <button
            type="button"
            onClick={() =>
              detailTab === 'activity' ? setActivityModalOpen(true) : setStatusModalOpen(true)
            }
            className="gratoz-press py-2.5 px-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {detailTab === 'activity' ? 'Aktivitas' : 'Update Status'}
          </button>
        </div>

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
          {/* Diagonal green wave ribbons */}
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
              <ProspectClipboardSvg className="w-9 h-10 sm:w-11 sm:h-12 shrink-0" />
              <div className="min-w-0 space-y-0.5">
                <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                  Daftar Calon Mitra (Prospek Bisnis)
                </h2>
                <p className="text-[10px] sm:text-xs text-emerald-50/92 leading-snug">
                  Kelola prospek mitra, pantau status, dan tindak lanjut hingga menjadi mitra aktif GRATOZ.
                </p>
              </div>
            </div>
            <ProspectStorePlusSvg className="w-[68px] h-[64px] sm:w-[84px] sm:h-[78px] shrink-0 -mr-1" />
          </div>
        </section>

        {/* Overlapping White Rounded Sheet (Search + Filter + 4 Pastel KPIs) */}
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

          {/* 4 Soft Flat Pastel KPI Cards (borderless matching reference) */}
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center">
              <KpiUsersGreenSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[17px] sm:text-xl font-extrabold text-slate-900 leading-none">{prospects.length}</p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1 leading-tight">Total Prospek</p>
            </div>
            <div className="rounded-2xl bg-[#EEF6FF] px-1.5 py-2.5 text-center flex flex-col items-center">
              <KpiClockBlueSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[17px] sm:text-xl font-extrabold text-slate-900 leading-none">{processCount}</p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1 leading-tight">Dalam Proses</p>
            </div>
            <div className="rounded-2xl bg-[#FFF9EB] px-1.5 py-2.5 text-center flex flex-col items-center">
              <KpiCheckGoldSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[17px] sm:text-xl font-extrabold text-slate-900 leading-none">{stageCounts.siap_aktif}</p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1 leading-tight">Siap Aktivasi</p>
            </div>
            <div className="rounded-2xl bg-[#EEFBF3] px-1.5 py-2.5 text-center flex flex-col items-center">
              <KpiHandshakeGreenSvg className="w-6.5 h-6.5 mb-1" />
              <p className="text-[17px] sm:text-xl font-extrabold text-slate-900 leading-none">{activePartnersCount}</p>
              <p className="text-[9px] sm:text-[10px] font-semibold text-slate-700 mt-1 leading-tight">Menjadi Mitra</p>
            </div>
          </div>
        </div>
      </div>

      {/* Stage Filter Pills (includes Mitra shortcut matching reference) */}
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

      {/* Prospect Cards (Crisp individual soft rows matching Reference Image 2) */}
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

      {/* Pagination Row */}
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

      {/* Bottom Dual Pill CTAs */}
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
