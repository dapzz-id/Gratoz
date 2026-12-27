import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  Flower2,
  GraduationCap,
  Heart,
  Home,
  Info,
  LayoutGrid,
  Mic2,
  Plane,
  Rocket,
  Save,
  Settings,
  ShoppingCart,
  SlidersHorizontal,
  Target,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  AdminCategoryPartnerCount,
  AuditLogEntry,
  Category,
} from '../../types/gratoz';
import { formatDateTimeId } from '../../utils/format';
import {
  AdminHeroRibbonBg,
  AdminLayersStackSvg,
  AdminStorefrontGearSvg,
} from './AdminHeroArtwork';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';

type CatSubTab = 'settings' | 'roadmap' | 'schedule' | 'rules';

const DISPLAY_ORDER = ['food', 'daily', 'fun', 'care', 'travel', 'services', 'learn-events'];
const PREFS_STORAGE_KEY = 'gratoz_admin_category_prefs';

const CAT_VISUAL: Record<
  string,
  { label: string; boxBg: string; boxBorder: string; iconCls: string; Icon: typeof Utensils }
> = {
  food: {
    label: 'FOOD',
    boxBg: 'bg-[#EEFBF3]',
    boxBorder: 'border-[#D4F3E0]',
    iconCls: 'text-[#0B9E4E]',
    Icon: Utensils,
  },
  daily: {
    label: 'DAILY',
    boxBg: 'bg-[#FFF9EB]',
    boxBorder: 'border-[#FCE9BA]',
    iconCls: 'text-[#F59E0B]',
    Icon: ShoppingCart,
  },
  fun: {
    label: 'FUN',
    boxBg: 'bg-[#F5F3FF]',
    boxBorder: 'border-[#DDD6FE]',
    iconCls: 'text-[#7C3AED]',
    Icon: Mic2,
  },
  care: {
    label: 'CARE',
    boxBg: 'bg-[#FEFCE8]',
    boxBorder: 'border-[#FEF08A]',
    iconCls: 'text-[#D97706]',
    Icon: Heart,
  },
  travel: {
    label: 'TRAVEL',
    boxBg: 'bg-[#EEF6FF]',
    boxBorder: 'border-[#D7E9FF]',
    iconCls: 'text-[#0284C7]',
    Icon: Plane,
  },
  services: {
    label: 'HOME & SERVICES',
    boxBg: 'bg-[#ECFEFF]',
    boxBorder: 'border-[#CFFAFE]',
    iconCls: 'text-[#0D9488]',
    Icon: Home,
  },
  'learn-events': {
    label: 'LEARN & EVENTS',
    boxBg: 'bg-[#FFF1F3]',
    boxBorder: 'border-[#FCD9DF]',
    iconCls: 'text-[#E11D48]',
    Icon: GraduationCap,
  },
};

function ToggleSwitch({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean;
  disabled?: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={onToggle}
      className={`relative inline-flex items-center w-11 h-6 rounded-full p-0.5 transition-colors duration-200 shrink-0 cursor-pointer disabled:opacity-50 ${
        checked ? 'bg-[#0B7A4B]' : 'bg-slate-200'
      }`}
    >
      <span
        className={`w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );
}

export function AdminCategoryManagementView({
  categories,
  categoryPartnerCounts,
  auditLogs,
  onToggleCategory,
}: {
  categories: Category[];
  categoryPartnerCounts: AdminCategoryPartnerCount[];
  auditLogs: AuditLogEntry[];
  onToggleCategory: (
    cat: Category,
    nextStatus: 'active' | 'coming_soon',
    note?: string
  ) => Promise<void>;
}) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [subTab, setSubTab] = useState<CatSubTab>('settings');
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [selectedCat, setSelectedCat] = useState<Category | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const [prefs, setPrefs] = useState<{ showInactive: boolean; notifyOnChange: boolean }>(() => {
    try {
      const raw = localStorage.getItem(PREFS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { showInactive?: boolean; notifyOnChange?: boolean };
        return {
          showInactive: Boolean(parsed.showInactive),
          notifyOnChange: parsed.notifyOnChange !== false,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { showInactive: true, notifyOnChange: true };
  });

  const partnerCountMap = useMemo(() => {
    const map = new Map<string, number>();
    categoryPartnerCounts.forEach((row) => map.set(row.slug, row.partners_count));
    return map;
  }, [categoryPartnerCounts]);

  const orderedCategories = useMemo(
    () =>
      [...categories].sort((a, b) => {
        const ia = DISPLAY_ORDER.indexOf(a.slug);
        const ib = DISPLAY_ORDER.indexOf(b.slug);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
      }),
    [categories]
  );

  const activeCategories = orderedCategories.filter((c) => c.status === 'active');
  const inactiveCount = orderedCategories.length - activeCategories.length;

  const categoryAuditLogs = useMemo(
    () => auditLogs.filter((l) => l.entity_type === 'category'),
    [auditLogs]
  );

  const handleToggle = async (cat: Category) => {
    setTogglingId(cat.id);
    const nextStatus = cat.status === 'active' ? 'coming_soon' : 'active';
    try {
      await onToggleCategory(cat, nextStatus);
    } finally {
      setTogglingId(null);
    }
  };

  const openCatDetail = (cat: Category) => {
    setSelectedCat(cat);
    setNoteDraft(cat.activation_note || '');
  };

  const saveCatDetail = async (nextStatus: 'active' | 'coming_soon') => {
    if (!selectedCat) return;
    setTogglingId(selectedCat.id);
    try {
      await onToggleCategory(selectedCat, nextStatus, noteDraft.trim() || undefined);
      setSelectedCat(null);
    } finally {
      setTogglingId(null);
    }
  };

  const handleSavePrefs = () => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
      showToast('Pengaturan umum kategori berhasil disimpan.', 'success');
    } catch {
      showToast('Gagal menyimpan pengaturan lokal.', 'error');
    }
  };

  const subTabs: { id: CatSubTab; label: string; icon: typeof SlidersHorizontal }[] = [
    { id: 'settings', label: 'Pengaturan Kategori', icon: SlidersHorizontal },
    { id: 'roadmap', label: 'Prioritas & Roadmap', icon: CheckCircle2 },
    { id: 'schedule', label: 'Jadwal Aktivasi', icon: Calendar },
    { id: 'rules', label: 'Aturan Umum', icon: Settings },
  ];

  const renderDesktopSubTabPanel = () => {
    if (subTab === 'settings') {
      return (
        <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
            <SlidersHorizontal className="w-5 h-5 text-[#0B7A4B]" />
            <h3 className="text-[16.5px] font-black text-slate-950">
              Pengaturan Umum Kategori
            </h3>
          </div>
          <div className="divide-y divide-slate-100 px-5">
            <div className="py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Users className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span className="text-[13.5px] font-semibold text-slate-800 leading-snug">
                  Tampilkan kategori nonaktif di aplikasi member
                </span>
                <span
                  title="Jika aktif, kategori nonaktif tetap tampil sebagai Segera Hadir di aplikasi member."
                  className="text-slate-400 shrink-0"
                >
                  <Info className="w-4 h-4" />
                </span>
              </div>
              <ToggleSwitch
                checked={prefs.showInactive}
                label="Tampilkan kategori nonaktif"
                onToggle={() => setPrefs((p) => ({ ...p, showInactive: !p.showInactive }))}
              />
            </div>

            <button
              type="button"
              onClick={() => setSubTab('roadmap')}
              className="w-full py-4 flex items-center justify-between gap-3 hover:bg-emerald-50/40 cursor-pointer transition text-left -mx-2 px-2 rounded-xl"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Target className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span className="text-[13.5px] font-semibold text-slate-800">
                  Urutan tampil kategori di aplikasi member
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-[#0B7A4B] shrink-0" />
            </button>

            <div className="py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-5 h-5 text-[#0B7A4B] shrink-0" />
                <span className="text-[13.5px] font-semibold text-slate-800 leading-snug">
                  Notifikasi saat kategori diaktifkan atau dinonaktifkan
                </span>
              </div>
              <ToggleSwitch
                checked={prefs.notifyOnChange}
                label="Notifikasi perubahan kategori"
                onToggle={() => setPrefs((p) => ({ ...p, notifyOnChange: !p.notifyOnChange }))}
              />
            </div>
          </div>
        </section>
      );
    }

    if (subTab === 'roadmap') {
      return (
        <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
            <Target className="w-5 h-5 text-[#0B7A4B]" />
            <h3 className="text-[16.5px] font-black text-slate-950">
              Prioritas &amp; Urutan Peluncuran
            </h3>
          </div>
          <div className="p-4 space-y-2">
            {orderedCategories.map((cat, idx) => (
              <div
                key={cat.id}
                className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#0B6B43] text-white font-extrabold text-[11px] flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 truncate">{cat.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {cat.activation_note || cat.tagline}
                    </p>
                  </div>
                </div>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                    cat.status === 'active'
                      ? 'bg-[#DCFCE7] text-[#044B2F]'
                      : 'bg-white border border-slate-200 text-slate-600'
                  }`}
                >
                  {cat.status === 'active' ? 'Aktif' : 'Tahap Berikutnya'}
                </span>
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (subTab === 'schedule') {
      return (
        <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-[#0B7A4B]" />
            <h3 className="text-[16.5px] font-black text-slate-950">
              Jadwal &amp; Catatan Aktivasi
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {orderedCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => openCatDetail(cat)}
                className="w-full px-5 py-3 flex items-center justify-between gap-2.5 text-left hover:bg-emerald-50/40 cursor-pointer transition text-xs"
              >
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-900">{cat.name}</p>
                  <p className="text-[11.5px] text-slate-500 truncate">
                    {cat.activation_note || 'Belum ada catatan jadwal aktivasi.'}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </button>
            ))}
          </div>
        </section>
      );
    }

    return (
      <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2.5">
          <Settings className="w-5 h-5 text-[#0B7A4B]" />
          <h3 className="text-[16.5px] font-black text-slate-950">
            Aturan Aktivasi Terpusat (AD-06)
          </h3>
        </div>
        <div className="p-5 text-[13px] text-slate-700 space-y-2.5 leading-relaxed">
          <p>• Hanya Admin Operasional yang dapat mengaktifkan atau menahan status kategori.</p>
          <p>• Setiap perubahan status otomatis dicatat pada <strong>Jejak Audit</strong> beserta catatan aktivasi.</p>
          <p>• Kategori nonaktif tetap dapat tampil sebagai <strong>Segera Hadir</strong> untuk menjaring calon mitra baru.</p>
        </div>
      </section>
    );
  };

  return (
    <div
      className={
        isMobileView
          ? 'rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white'
          : 'space-y-3.5'
      }
    >
      {!isMobileView ? (
        <>
          {/* Desktop Full-Rounded Emerald Ribbon Hero */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[22px] text-white px-7 py-4.5 min-h-[108px] flex items-center justify-between gap-6 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.48)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <AdminHeroRibbonBg />
            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminLayersStackSvg className="w-[62px] h-[62px] shrink-0" />
              <span className="h-[56px] w-px bg-white/38 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[30px] font-black leading-[1.08] tracking-tight">
                  Manajemen Kategori &amp; Aktivasi Layanan
                </h2>
                <p className="text-[14px] text-emerald-50/95 font-medium leading-snug">
                  Kelola kategori layanan, atur status aktivasi, prioritas peluncuran, dan pengaturan utama tiap kategori.
                </p>
              </div>
            </div>
            <AdminStorefrontGearSvg className="relative z-10 w-[108px] h-[90px] -my-2 shrink-0 drop-shadow-[0_8px_16px_rgba(2,44,27,0.26)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* Desktop Upper Row: Launch Status Strip + 4 Stacked Sub-Tab Cards */}
          <div className="grid grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] gap-3.5 items-stretch">
            <div className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs px-5 py-3.5 flex items-center gap-4">
              <div className="flex items-center gap-3 min-w-0 shrink-0">
                <Rocket className="w-10 h-10 text-[#0B7A4B] stroke-[1.9] shrink-0" />
                <p className="text-[15.5px] font-black text-slate-950 leading-tight max-w-[190px]">
                  Status Peluncuran Layanan untuk Member
                </p>
              </div>
              <span className="h-11 w-px bg-slate-200 shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-[13px] font-extrabold text-[#065F3B]">
                  <CheckCircle2 className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                  <span className="truncate">
                    {inactiveCount === 0
                      ? 'Peluncuran Penuh'
                      : 'Tahap Awal / Peluncuran Terbatas'}
                  </span>
                </span>
                <p className="text-[11.5px] font-medium text-slate-700 truncate">
                  Aktif: {activeCategories.map((c) => c.name).join(', ') || '-'} &nbsp;|&nbsp; Pengembangan: {inactiveCount} kategori lainnya
                </p>
              </div>
            </div>

            <div className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs p-1.5 grid grid-cols-4 gap-1">
              {(
                [
                  { id: 'settings' as const, line1: 'Pengaturan', line2: 'Kategori', Icon: SlidersHorizontal },
                  { id: 'roadmap' as const, line1: 'Prioritas &', line2: 'Roadmap', Icon: Target },
                  { id: 'schedule' as const, line1: 'Jadwal', line2: 'Aktivasi', Icon: Calendar },
                  { id: 'rules' as const, line1: 'Aturan', line2: 'Umum', Icon: Settings },
                ]
              ).map((item, idx) => {
                const active = subTab === item.id;
                const Icon = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSubTab(item.id)}
                    className={`gratoz-press relative rounded-[14px] px-2 py-2 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition ${
                      active
                        ? 'bg-gradient-to-b from-[#16A34A] to-[#0B6B43] text-white shadow-sm'
                        : 'text-slate-800 hover:bg-emerald-50/70'
                    }`}
                  >
                    {idx > 0 && !active && (
                      <span
                        className="hidden sm:block absolute left-0 top-3 bottom-3 w-px bg-slate-200/75"
                        aria-hidden="true"
                      />
                    )}
                    <Icon className={`w-5.5 h-5.5 ${active ? 'text-white' : 'text-[#0B7A4B]'}`} />
                    <span className="text-[12px] font-extrabold leading-[1.15]">
                      {item.line1}
                      <br />
                      {item.line2}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desktop Main 2-Column Content */}
          <div className="grid grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)] gap-3.5 items-start">
            {/* Left: Daftar Kategori GRATOZ */}
            <section className="bg-white rounded-[20px] border border-slate-200/85 shadow-2xs overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2.5">
                <LayoutGrid className="w-5 h-5 text-[#0B7A4B]" />
                <h3 className="text-[16.5px] font-black text-slate-950">
                  Daftar Kategori GRATOZ
                </h3>
              </div>

              <div className="divide-y divide-slate-100">
                {orderedCategories.map((cat) => {
                  const vis = CAT_VISUAL[cat.slug] || CAT_VISUAL.food;
                  const DesktopIcon = cat.slug === 'care' ? Flower2 : vis.Icon;
                  const isActive = cat.status === 'active';
                  const partnersCount = partnerCountMap.get(cat.slug) ?? 0;
                  const offersCount = cat.active_offers_count ?? 0;

                  return (
                    <div
                      key={cat.id}
                      className="px-4 py-2.5 flex items-center gap-3 hover:bg-emerald-50/35 transition"
                    >
                      <button
                        type="button"
                        onClick={() => openCatDetail(cat)}
                        className={`gratoz-press w-11 h-11 rounded-xl ${vis.boxBg} border ${vis.boxBorder} flex items-center justify-center shrink-0 cursor-pointer`}
                      >
                        <DesktopIcon className={`w-6 h-6 ${vis.iconCls}`} />
                      </button>

                      <button
                        type="button"
                        onClick={() => openCatDetail(cat)}
                        className="flex-1 min-w-0 text-left grid grid-cols-[106px_1fr] items-center gap-2.5 cursor-pointer"
                      >
                        <span className="text-[14px] font-black text-slate-950 leading-tight uppercase">
                          {vis.label}
                        </span>
                        <span className="text-[12.5px] text-slate-700 leading-snug line-clamp-2">
                          {cat.tagline}
                        </span>
                      </button>

                      <div className="w-[152px] shrink-0 text-center space-y-0.5">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-extrabold text-[#065F3B] whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                            Aktif untuk Member
                          </span>
                        ) : offersCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            Pengembangan
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            Belum Aktif
                          </span>
                        )}
                        <p className="text-[11px] font-medium text-slate-600 truncate">
                          {isActive
                            ? `${offersCount} program | ${partnersCount} mitra`
                            : offersCount > 0
                            ? `${offersCount} program (internal)`
                            : `${offersCount} program | ${partnersCount} mitra`}
                        </p>
                      </div>

                      <ToggleSwitch
                        checked={isActive}
                        disabled={togglingId === cat.id}
                        label={`Ubah status ${cat.name}`}
                        onToggle={() => handleToggle(cat)}
                      />

                      <button
                        type="button"
                        onClick={() => openCatDetail(cat)}
                        aria-label={`Detail ${cat.name}`}
                        className="w-7 h-7 rounded-full hover:bg-emerald-100 flex items-center justify-center text-[#0B7A4B] shrink-0 cursor-pointer transition"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Right: Sub-tab panel + Warm Cream Keterangan Card */}
            <div className="space-y-3.5">
              {renderDesktopSubTabPanel()}

              <div className="rounded-[20px] bg-[#FFFBEB] border border-[#FDE68A]/85 px-5 py-4 flex items-start gap-3">
                <Info className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
                <div className="space-y-1 text-[13px] text-slate-800 leading-snug">
                  <p className="font-black text-slate-950">Keterangan:</p>
                  <p>• Hanya kategori berstatus &ldquo;Aktif untuk Member&rdquo; yang tampil di aplikasi member.</p>
                  <p>• Kategori lainnya tetap dikelola dan disiapkan untuk peluncuran bertahap.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Desktop Bottom 2 Equal Action Pill Buttons */}
          <div className="grid grid-cols-2 gap-4 pt-1">
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="gratoz-press w-full py-3.5 px-5 rounded-full bg-white hover:bg-emerald-50 border-2 border-[#0B6B43]/80 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition"
            >
              <FileText className="w-5 h-5 text-[#0B7A4B] shrink-0" />
              Riwayat Perubahan
            </button>

            <button
              type="button"
              onClick={handleSavePrefs}
              className="gratoz-press w-full py-3.5 px-5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#0B6B43] hover:from-[#15803D] hover:to-[#065232] text-white text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 shadow-md shadow-emerald-900/20 cursor-pointer transition"
            >
              <Save className="w-5 h-5 shrink-0" />
              Simpan Pengaturan
            </button>
          </div>
        </>
      ) : (
      <>
      {/* Emerald Ribbon Hero Banner */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3 pt-3.5 pb-8' : 'px-7 pt-5 pb-11'
        }`}
        style={{
          background:
            'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
        }}
      >
        <AdminHeroRibbonBg />
        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminLayersStackSvg
              className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'}
            />
            <div className="min-w-0 space-y-0.5">
              <h2
                className={`${
                  isMobileView ? 'text-[14px]' : 'text-xl'
                } font-extrabold leading-tight tracking-tight`}
              >
                Manajemen Kategori &amp; Aktivasi Layanan
              </h2>
              <p
                className={`${
                  isMobileView ? 'text-[9px] leading-[1.3]' : 'text-xs'
                } text-emerald-50/92 max-w-lg`}
              >
                Kelola kategori layanan, atur status aktivasi, prioritas peluncuran, dan pengaturan utama tiap kategori.
              </p>
            </div>
          </div>
          <AdminStorefrontGearSvg
            className={
              isMobileView ? 'w-[62px] h-[54px] shrink-0 -mr-1' : 'w-[86px] h-[74px] shrink-0'
            }
          />
        </div>
      </section>

      {/* Overlapping White Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView
            ? 'rounded-t-[20px] px-2.5 pt-3 pb-3 space-y-2.5'
            : 'rounded-t-[26px] px-5 pt-4 pb-5 space-y-3.5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)]`}
      >
        {/* Status Peluncuran Layanan untuk Member Strip */}
        <div
          className={`rounded-2xl border border-[#D4F3E0] bg-gradient-to-r from-[#F4FCF7] via-white to-[#EEFBF3] flex items-center justify-between gap-2.5 ${
            isMobileView ? 'px-2.5 py-2.5' : 'px-4 py-3'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`${
                isMobileView ? 'w-8 h-8' : 'w-9 h-9'
              } rounded-xl bg-white border border-emerald-200/80 text-[#0B7A4B] flex items-center justify-center shrink-0 shadow-2xs`}
            >
              <Rocket className={isMobileView ? 'w-4 h-4' : 'w-5 h-5'} />
            </span>
            <p
              className={`${
                isMobileView ? 'text-[10.5px] leading-tight' : 'text-sm'
              } font-extrabold text-slate-900`}
            >
              Status Peluncuran Layanan untuk Member
            </p>
          </div>
          <div className="text-right shrink-0 space-y-0.5 max-w-[54%]">
            <span
              className={`inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#044B2F] font-extrabold ${
                isMobileView ? 'px-2 py-0.5 text-[8.5px]' : 'px-3 py-1 text-[11px]'
              }`}
            >
              <CheckCircle2 className="w-3 h-3 text-[#0B7A4B] shrink-0" />
              <span className="truncate">
                {inactiveCount === 0
                  ? 'Peluncuran Penuh'
                  : 'Tahap Awal / Peluncuran Terbatas'}
              </span>
            </span>
            <p
              className={`${
                isMobileView ? 'text-[8px]' : 'text-[10.5px]'
              } text-slate-600 font-medium truncate`}
            >
              Aktif: {activeCategories.map((c) => c.name).join(', ') || '-'} | Pengembangan: {inactiveCount} kategori
            </p>
          </div>
        </div>

        {/* Daftar Kategori GRATOZ */}
        <section className="space-y-1.5">
          <div className="flex items-center gap-2 px-0.5 pt-0.5">
            <LayoutGrid className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <h3 className={`${isMobileView ? 'text-xs' : 'text-sm'} font-extrabold text-slate-900`}>
              Daftar Kategori GRATOZ
            </h3>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs divide-y divide-slate-100 overflow-hidden">
            {orderedCategories.map((cat) => {
              const vis = CAT_VISUAL[cat.slug] || CAT_VISUAL.food;
              const Icon = vis.Icon;
              const isActive = cat.status === 'active';
              const partnersCount = partnerCountMap.get(cat.slug) ?? 0;
              const offersCount = cat.active_offers_count ?? 0;

              return (
                <div
                  key={cat.id}
                  className={`flex items-center gap-2.5 ${
                    isMobileView ? 'px-2.5 py-2.5' : 'px-4 py-3'
                  } hover:bg-emerald-50/30 transition`}
                >
                  {/* Pastel Icon Tile */}
                  <button
                    type="button"
                    onClick={() => openCatDetail(cat)}
                    className={`gratoz-press ${
                      isMobileView ? 'w-10 h-10 rounded-xl' : 'w-11 h-11 rounded-xl'
                    } ${vis.boxBg} border ${vis.boxBorder} flex items-center justify-center shrink-0 cursor-pointer`}
                  >
                    <Icon className={`${isMobileView ? 'w-5 h-5' : 'w-5.5 h-5.5'} ${vis.iconCls}`} />
                  </button>

                  {/* Name & Description */}
                  <button
                    type="button"
                    onClick={() => openCatDetail(cat)}
                    className={`flex-1 min-w-0 text-left grid items-center gap-1.5 cursor-pointer ${
                      isMobileView ? 'grid-cols-[72px_1fr]' : 'grid-cols-[150px_1fr]'
                    }`}
                  >
                    <span
                      className={`${
                        isMobileView ? 'text-[10.5px]' : 'text-sm'
                      } font-extrabold text-slate-900 leading-tight uppercase`}
                    >
                      {vis.label}
                    </span>
                    <span
                      className={`${
                        isMobileView ? 'text-[9px]' : 'text-xs'
                      } text-slate-600 leading-snug line-clamp-2`}
                    >
                      {cat.tagline}
                    </span>
                  </button>

                  {/* Status Pill + Counts */}
                  <div className={`shrink-0 text-center ${isMobileView ? 'w-[100px]' : 'w-[164px]'}`}>
                    {isActive ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] border border-[#BBF7D0] text-[#044B2F] font-extrabold whitespace-nowrap ${
                          isMobileView ? 'px-1.5 py-0.5 text-[7.5px]' : 'px-2.5 py-0.5 text-[10.5px]'
                        }`}
                      >
                        <CheckCircle2 className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                        Aktif untuk Member
                      </span>
                    ) : (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 font-extrabold whitespace-nowrap ${
                          isMobileView ? 'px-1.5 py-0.5 text-[7.5px]' : 'px-2.5 py-0.5 text-[10.5px]'
                        }`}
                      >
                        <Clock className="w-2.5 h-2.5 text-slate-500 shrink-0" />
                        Belum Aktif
                      </span>
                    )}
                    <p
                      className={`${
                        isMobileView ? 'text-[7.5px]' : 'text-[10.5px]'
                      } text-slate-500 font-medium mt-0.5 truncate`}
                    >
                      {offersCount} program • {partnersCount} mitra
                    </p>
                  </div>

                  {/* Toggle Switch */}
                  <ToggleSwitch
                    checked={isActive}
                    disabled={togglingId === cat.id}
                    label={`Ubah status ${cat.name}`}
                    onToggle={() => handleToggle(cat)}
                  />

                  {/* Detail Chevron */}
                  <button
                    type="button"
                    onClick={() => openCatDetail(cat)}
                    aria-label={`Detail ${cat.name}`}
                    className="w-6 h-6 rounded-full hover:bg-emerald-100 flex items-center justify-center text-[#0B7A4B] shrink-0 cursor-pointer transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* Warm Cream Keterangan Info Box */}
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A]/85 px-3 py-2.5 flex items-start gap-2 text-[10px] sm:text-xs text-slate-700">
          <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <div className="space-y-0.5 leading-snug">
            <p className="font-extrabold text-slate-800">Keterangan:</p>
            <p>• Hanya kategori berstatus &ldquo;Aktif untuk Member&rdquo; yang tampil aktif di aplikasi member.</p>
            <p>• Kategori lainnya tetap dikelola dan disiapkan untuk peluncuran bertahap.</p>
          </div>
        </div>

        {/* 4-Pill Sub-Tab Bar (1 Horizontal Row!) */}
        <div
          className={
            isMobileView
              ? 'flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5'
              : 'grid grid-cols-4 gap-2'
          }
        >
          {subTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`gratoz-press rounded-full whitespace-nowrap inline-flex items-center justify-center gap-1 cursor-pointer transition shrink-0 font-extrabold ${
                  isMobileView ? 'px-2.5 py-1.5 text-[8.5px]' : 'px-3.5 py-2 text-xs'
                } ${
                  active
                    ? 'bg-gradient-to-b from-[#0D8E52] to-[#044B2F] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                <Icon
                  className={`${isMobileView ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0 ${
                    active ? 'text-white' : 'text-[#0B7A4B]'
                  }`}
                />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Sub-Tab Content Cards */}
        {subTab === 'settings' && (
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Pengaturan Umum Kategori
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Users className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-700">
                    Tampilkan kategori nonaktif di aplikasi member
                  </span>
                </div>
                <ToggleSwitch
                  checked={prefs.showInactive}
                  label="Tampilkan kategori nonaktif"
                  onToggle={() => setPrefs((p) => ({ ...p, showInactive: !p.showInactive }))}
                />
              </div>

              <button
                type="button"
                onClick={() => setSubTab('roadmap')}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-emerald-50/40 cursor-pointer transition text-left"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Target className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-700">
                    Urutan tampil kategori di aplikasi member
                  </span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
              </button>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Bell className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-700">
                    Notifikasi saat kategori diaktifkan atau dinonaktifkan
                  </span>
                </div>
                <ToggleSwitch
                  checked={prefs.notifyOnChange}
                  label="Notifikasi perubahan kategori"
                  onToggle={() => setPrefs((p) => ({ ...p, notifyOnChange: !p.notifyOnChange }))}
                />
              </div>
            </div>
          </section>
        )}

        {subTab === 'roadmap' && (
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Prioritas &amp; Urutan Peluncuran Kategori
              </h3>
            </div>
            <div className="p-3 space-y-2">
              {orderedCategories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#044B2F] text-white font-extrabold text-[11px] flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="font-extrabold text-slate-900 truncate">{cat.name}</p>
                      <p className="text-[10.5px] text-slate-500 truncate">
                        {cat.activation_note || cat.tagline}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                      cat.status === 'active'
                        ? 'bg-[#DCFCE7] text-[#044B2F]'
                        : 'bg-white border border-slate-200 text-slate-600'
                    }`}
                  >
                    {cat.status === 'active' ? 'Aktif' : 'Tahap Berikutnya'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {subTab === 'schedule' && (
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Jadwal &amp; Catatan Aktivasi
              </h3>
            </div>
            <div className="divide-y divide-slate-100">
              {orderedCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => openCatDetail(cat)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-emerald-50/40 cursor-pointer transition text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900">{cat.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {cat.activation_note || 'Belum ada catatan jadwal aktivasi.'}
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#0B7A4B] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        {subTab === 'rules' && (
          <section className="bg-white rounded-2xl border border-slate-200/85 shadow-2xs overflow-hidden">
            <div className="px-3.5 py-2.5 border-b border-emerald-100/80 bg-gradient-to-r from-[#EEFBF3] via-[#F6FCF8] to-white flex items-center gap-2">
              <Settings className="w-4 h-4 text-[#0B7A4B]" />
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Aturan Aktivasi Terpusat (AD-06)
              </h3>
            </div>
            <div className="p-3.5 text-xs text-slate-700 space-y-2 leading-relaxed">
              <p>• Hanya Admin Operasional yang dapat mengaktifkan atau menahan status kategori.</p>
              <p>• Setiap perubahan status otomatis dicatat pada <strong>Jejak Audit</strong> beserta catatan aktivasi.</p>
              <p>• Kategori nonaktif tetap dapat tampil sebagai <strong>Segera Hadir</strong> untuk menjaring calon mitra baru.</p>
            </div>
          </section>
        )}

        {/* Bottom 2 Action Pill Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={() => setHistoryOpen(true)}
            className="gratoz-press w-full py-2.5 px-3 rounded-full bg-white hover:bg-emerald-50 border-[1.5px] border-[#0B7A4B]/65 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition"
          >
            <FileText className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            Riwayat Perubahan
          </button>

          <button
            type="button"
            onClick={handleSavePrefs}
            className="gratoz-press w-full py-2.5 px-3 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] hover:from-[#15803D] hover:to-[#033A24] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md shadow-emerald-900/20 cursor-pointer transition"
          >
            <Save className="w-4 h-4 shrink-0" />
            Simpan Pengaturan
          </button>
        </div>
      </div>
      </>
      )}

      {/* Category Detail & Activation Note Modal */}
      {selectedCat &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelectedCat(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Pengaturan Kategori {selectedCat.name}
                </h4>
                <button
                  type="button"
                  onClick={() => setSelectedCat(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-3 text-xs">
                <p className="text-slate-600">{selectedCat.tagline}</p>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Catatan Aktivasi / Jadwal
                  </label>
                  <textarea
                    rows={3}
                    value={noteDraft}
                    onChange={(e) => setNoteDraft(e.target.value)}
                    placeholder="Contoh: Pilot aktivasi Bekasi Q1 2027..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white p-2.5 text-xs focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={togglingId === selectedCat.id}
                    onClick={() => saveCatDetail('coming_soon')}
                    className="gratoz-press py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Tahan / Nonaktifkan
                  </button>
                  <button
                    type="button"
                    disabled={togglingId === selectedCat.id}
                    onClick={() => saveCatDetail('active')}
                    className="gratoz-press py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Aktifkan
                  </button>
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Riwayat Perubahan Modal */}
      {historyOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setHistoryOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-md max-h-[82%] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Riwayat Perubahan Kategori
                </h4>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar space-y-2.5 text-xs">
                {categoryAuditLogs.length === 0 ? (
                  <p className="text-slate-500 text-center py-6">
                    Belum ada riwayat perubahan status kategori tercatat.
                  </p>
                ) : (
                  categoryAuditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900">
                          {log.from_status || '-'} → {log.to_status || '-'}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatDateTimeId(log.created_at)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600">
                        Oleh: {log.actor?.name || 'Admin'}
                        {log.reason ? ` • ${log.reason}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
