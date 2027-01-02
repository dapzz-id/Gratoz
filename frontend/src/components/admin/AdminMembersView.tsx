import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Ban,
  BarChart3,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Filter,
  Info,
  Phone,
  RefreshCw,
  Search,
  User as UserIcon,
  UserMinus,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatDateId } from '../../utils/format';
import {
  AdminMemberIdCardCheckSvg,
  AdminUsersOutlineWhiteSvg,
} from '../marketing/MarketingHeroArtwork.tsx';
import { downloadCsv } from '../marketing/MarketingTypes.tsx';
import { AdminDesktopHeroPortal } from './AdminHeroSlot';

export interface AdminMemberItem {
  id: number;
  member_number: string;
  name: string;
  email: string | null;
  phone: string | null;
  city: string;
  avatar_url?: string | null;
  is_verified?: boolean;
  account_status: 'active' | 'restricted' | 'suspended';
  risk_note: string | null;
  vouchers_count: number;
  redeemed_vouchers_count: number;
  no_show_count: number;
  created_at?: string;
}

interface AdminMembersViewProps {
  members: AdminMemberItem[];
  onReload: () => void;
  onOpenReport: () => void;
}

type MemberFilterKey = 'all' | 'active' | 'pending' | 'restricted' | 'suspended' | 'loyal';
const PAGE_SIZE = 5;

const AVATAR_GRADIENTS = [
  'from-[#0B7A4B] to-[#044B2F]',
  'from-sky-600 to-cyan-800',
  'from-amber-500 to-orange-600',
  'from-violet-600 to-purple-800',
  'from-emerald-500 to-teal-700',
];

export function AdminMembersView({
  members,
  onReload,
  onOpenReport,
}: AdminMembersViewProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [filter, setFilter] = useState<MemberFilterKey>('all');
  const [cityFilter, setCityFilter] = useState<string>('Semua');
  const [showFilters, setShowFilters] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<AdminMemberItem | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const [addOpen, setAddOpen] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    phone: '',
    email: '',
    city: 'Bekasi',
    is_verified: true,
  });

  const [notifyOpen, setNotifyOpen] = useState(false);
  const [notifyTargetId, setNotifyTargetId] = useState<number | ''>('');
  const [notifyTitle, setNotifyTitle] = useState('');
  const [notifyBody, setNotifyBody] = useState('');
  const [sendingNotify, setSendingNotify] = useState(false);

  const [rulesOpen, setRulesOpen] = useState(false);

  const counts = useMemo(() => {
    const active = members.filter((m) => m.account_status === 'active' && m.is_verified !== false).length;
    const pending = members.filter((m) => m.account_status === 'active' && m.is_verified === false).length;
    const restricted = members.filter((m) => m.account_status === 'restricted').length;
    const suspended = members.filter((m) => m.account_status === 'suspended').length;
    const loyal = members.filter((m) => m.redeemed_vouchers_count >= 2).length;
    return { total: members.length, active, pending, restricted, suspended, loyal };
  }, [members]);

  const cities = useMemo(() => {
    const set = new Set<string>();
    members.forEach((m) => {
      if (m.city) set.add(m.city);
    });
    return ['Semua', ...Array.from(set).sort()];
  }, [members]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (filter === 'active' && !(m.account_status === 'active' && m.is_verified !== false)) return false;
      if (filter === 'pending' && !(m.account_status === 'active' && m.is_verified === false)) return false;
      if (filter === 'restricted' && m.account_status !== 'restricted') return false;
      if (filter === 'suspended' && m.account_status !== 'suspended') return false;
      if (filter === 'loyal' && m.redeemed_vouchers_count < 2) return false;
      if (cityFilter !== 'Semua' && m.city !== cityFilter) return false;

      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (m.member_number || '').toLowerCase().includes(q) ||
        (m.city || '').toLowerCase().includes(q)
      );
    });
  }, [members, filter, cityFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const openMemberDetail = (m: AdminMemberItem) => {
    setSelected(m);
    setNoteInput(m.risk_note || '');
  };

  const handleStatusChange = async (
    member: AdminMemberItem,
    nextStatus: 'active' | 'restricted' | 'suspended'
  ) => {
    setUpdatingStatus(true);
    const defaultNote =
      nextStatus === 'active'
        ? 'Status akun dipulihkan ke aktif oleh Admin Operasional.'
        : nextStatus === 'restricted'
        ? 'Pembatasan klaim sementara untuk peninjauan aktivitas voucher.'
        : 'Akun dinonaktifkan / ditangguhkan oleh Admin Operasional.';
    const finalNote = noteInput.trim() || defaultNote;

    try {
      const res = await apiRequest<{ message: string }>(`/admin/members/${member.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          account_status: nextStatus,
          risk_note: nextStatus === 'active' ? (noteInput.trim() || null) : finalNote,
        }),
      });
      showToast(res.message, 'success');
      setSelected({
        ...member,
        account_status: nextStatus,
        risk_note: nextStatus === 'active' ? (noteInput.trim() || null) : finalNote,
      });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui status member', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdd(true);
    try {
      const res = await apiRequest<{ message: string }>('/admin/members', {
        method: 'POST',
        body: JSON.stringify({
          name: addForm.name,
          phone: addForm.phone,
          email: addForm.email || null,
          city: addForm.city,
          is_verified: addForm.is_verified,
        }),
      });
      showToast(res.message, 'success');
      setAddOpen(false);
      setAddForm({ name: '', phone: '', email: '', city: 'Bekasi', is_verified: true });
      onReload();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menambahkan member', 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const handleSendNotify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyTargetId) {
      showToast('Pilih member penerima terlebih dahulu.', 'error');
      return;
    }
    setSendingNotify(true);
    try {
      const res = await apiRequest<{ message: string }>(`/admin/members/${notifyTargetId}/notify`, {
        method: 'POST',
        body: JSON.stringify({ title: notifyTitle, body: notifyBody }),
      });
      showToast(res.message, 'success');
      setNotifyOpen(false);
      setNotifyTitle('');
      setNotifyBody('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim notifikasi', 'error');
    } finally {
      setSendingNotify(false);
    }
  };

  const handleExportCsv = () => {
    downloadCsv(
      'data-member-gratoz.csv',
      ['ID Member', 'Nama', 'Telepon', 'Email', 'Kota', 'Status', 'Terverifikasi', 'Total Klaim', 'Ditebus', 'No-Show', 'Catatan Risiko', 'Tanggal Daftar'],
      filtered.map((m) => [
        m.member_number,
        m.name,
        m.phone || '-',
        m.email || '-',
        m.city || '-',
        m.account_status,
        m.is_verified !== false ? 'Ya' : 'Belum',
        m.vouchers_count,
        m.redeemed_vouchers_count,
        m.no_show_count,
        m.risk_note || '-',
        m.created_at || '-',
      ])
    );
    showToast('Data member berhasil diunduh (CSV).', 'success');
  };

  const renderStatusPill = (m: AdminMemberItem) => {
    if (m.account_status === 'restricted') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF1F2] border border-rose-200 text-rose-700 text-[9px] font-extrabold whitespace-nowrap">
          <Ban className="w-2.5 h-2.5 shrink-0" />
          Dibatasi
        </span>
      );
    }
    if (m.account_status === 'suspended') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-[9px] font-extrabold whitespace-nowrap">
          <UserMinus className="w-2.5 h-2.5 shrink-0" />
          Nonaktif
        </span>
      );
    }
    if (m.is_verified === false) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFF9EB] border border-[#FCD34D]/80 text-[#92400E] text-[9px] font-extrabold whitespace-nowrap">
          <Clock className="w-2.5 h-2.5 shrink-0" />
          Menunggu Verifikasi
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9px] font-extrabold whitespace-nowrap">
        <CheckCircle2 className="w-2.5 h-2.5 fill-[#0B7A4B] text-[#DCFCE7] shrink-0" />
        Aktif
      </span>
    );
  };

  const statusPills: Array<{ key: MemberFilterKey; label: string; count: number }> = [
    { key: 'all', label: 'Semua Member', count: counts.total },
    { key: 'active', label: 'Aktif', count: counts.active },
    { key: 'pending', label: 'Menunggu', count: counts.pending },
    { key: 'restricted', label: 'Dibatasi', count: counts.restricted },
    { key: 'suspended', label: 'Nonaktif', count: counts.suspended },
  ];

  const quickActions = [
    {
      label: 'Tambah Member',
      icon: UserPlus,
      onClick: () => setAddOpen(true),
    },
    {
      label: 'Atur Status',
      icon: Users,
      onClick: () => {
        if (members[0]) openMemberDetail(members[0]);
      },
    },
    {
      label: 'Kelola Pembatasan',
      icon: Ban,
      onClick: () => {
        setFilter('restricted');
        setPage(1);
      },
    },
    {
      label: 'Reset Filter',
      icon: RefreshCw,
      onClick: () => {
        setFilter('all');
        setCityFilter('Semua');
        setSearch('');
        setPage(1);
      },
    },
    {
      label: 'Kirim Notifikasi',
      icon: Bell,
      onClick: () => {
        setNotifyTargetId(members[0]?.id ?? '');
        setNotifyOpen(true);
      },
    },
    {
      label: 'Lihat Aktivitas',
      icon: BarChart3,
      onClick: onOpenReport,
    },
  ];

  return (
    <>
      {!isMobileView ? (
        <div className="space-y-4">
          {/* Desktop Emerald Wave Hero Banner */}
          <AdminDesktopHeroPortal>
          <section
            className="relative overflow-hidden rounded-[26px] text-white px-7 py-5 min-h-[124px] flex items-center justify-between gap-6 shadow-[0_14px_34px_-16px_rgba(4,75,47,0.52)]"
            style={{
              background:
                'linear-gradient(112deg, #035A38 0%, #087A45 46%, #149A48 78%, #22B84F 100%)',
            }}
          >
            <svg
              viewBox="0 0 1200 140"
              fill="none"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <path d="M0 0H295C210 52 115 92 0 132V0Z" fill="#023F27" fillOpacity="0.28" />
              <path d="M680 140C855 88 1020 58 1200 10V140H680Z" fill="#4ADE80" fillOpacity="0.34" />
            </svg>

            <div className="relative z-10 flex items-center gap-5 min-w-0 flex-1">
              <AdminUsersOutlineWhiteSvg className="w-16 h-16 shrink-0" />
              <span className="h-[68px] w-px bg-white/35 shrink-0" aria-hidden="true" />
              <div className="min-w-0 space-y-1">
                <h2 className="text-[31px] font-black leading-[1.08] tracking-tight">
                  Manajemen Member &amp; Akun Pengguna
                </h2>
                <p className="text-[14.5px] text-emerald-50/95 font-medium">
                  Kelola data member, verifikasi akun, status keanggotaan, aktivitas, dan penanganan masalah akun.
                </p>
              </div>
            </div>

            <AdminMemberIdCardCheckSvg className="relative z-10 w-[112px] h-[96px] shrink-0 -my-2 drop-shadow-[0_8px_16px_rgba(2,44,27,0.28)]" />
          </section>
          </AdminDesktopHeroPortal>

          {/* 6 Clickable Pastel KPI Tiles Row */}
          <div className="grid grid-cols-6 gap-3">
            {[
              {
                key: 'all' as MemberFilterKey,
                value: counts.total,
                label: 'Total Member',
                cls: 'bg-[#EEFBF3] border-[#D4F3E0]',
                ring: 'ring-[#0B7A4B]/45',
                iconCls: 'text-[#0A6A42]',
                Icon: Users,
                title: undefined,
              },
              {
                key: 'active' as MemberFilterKey,
                value: counts.active,
                label: 'Akun Aktif',
                cls: 'bg-[#EEF6FF] border-[#D7E9FF]',
                ring: 'ring-emerald-500/45',
                iconCls: 'text-[#0A6A42]',
                Icon: CheckCircle2,
                title: undefined,
              },
              {
                key: 'pending' as MemberFilterKey,
                value: counts.pending,
                label: 'Menunggu Verifikasi',
                cls: 'bg-[#FFF9EB] border-[#FCE9BA]',
                ring: 'ring-amber-500/45',
                iconCls: 'text-amber-500',
                Icon: Clock,
                title: undefined,
              },
              {
                key: 'restricted' as MemberFilterKey,
                value: counts.restricted,
                label: 'Dibatasi/ Suspended',
                cls: 'bg-[#FFF1F3] border-[#FCD9DF]',
                ring: 'ring-rose-400/45',
                iconCls: 'text-rose-600',
                Icon: Ban,
                title: undefined,
              },
              {
                key: 'suspended' as MemberFilterKey,
                value: counts.suspended,
                label: 'Nonaktif',
                cls: 'bg-[#F3F4F6] border-[#E5E7EB]',
                ring: 'ring-slate-400/60',
                iconCls: 'text-slate-600',
                Icon: UserMinus,
                title: undefined,
              },
              {
                key: 'loyal' as MemberFilterKey,
                value: counts.loyal,
                label: 'Member Loyal',
                cls: 'bg-[#F4F0FF] border-[#E4DCFF]',
                ring: 'ring-violet-500/45',
                iconCls: 'text-violet-600',
                Icon: Crown,
                title: 'Member yang telah menebus minimal 2 voucher',
              },
            ].map((k) => {
              const Icon = k.Icon;
              return (
                <button
                  key={k.key}
                  type="button"
                  title={k.title}
                  onClick={() => {
                    setFilter(k.key);
                    setPage(1);
                  }}
                  className={`gratoz-press rounded-[20px] border px-3.5 py-3.5 flex items-center gap-3 text-left cursor-pointer transition ${k.cls} ${
                    filter === k.key ? `ring-2 ${k.ring}` : ''
                  }`}
                >
                  <Icon className={`w-9 h-9 shrink-0 stroke-[2] ${k.iconCls}`} />
                  <div className="min-w-0">
                    <p className="text-[24px] font-black text-slate-950 leading-none tabular-nums">
                      {k.value.toLocaleString('id-ID')}
                    </p>
                    <p className="text-[11px] font-bold text-slate-800 mt-1 leading-tight">
                      {k.label}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Combined Pills + Search + Filter Row */}
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 shrink-0">
              {statusPills.slice(0, 4).map((pill) => {
                const active = filter === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => {
                      setFilter(pill.key);
                      setPage(1);
                    }}
                    className={`gratoz-press px-4.5 py-2.5 rounded-full text-[13px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                      active
                        ? 'bg-[#0B6B43] text-white shadow-sm'
                        : 'bg-white border border-slate-200/90 text-slate-800 hover:bg-emerald-50/70 shadow-2xs'
                    }`}
                  >
                    {pill.label} ({pill.count.toLocaleString('id-ID')})
                  </button>
                );
              })}
            </div>

            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4.5 h-4.5 text-[#0A6A42] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari nama, nomor HP, atau ID member..."
                className="w-full pl-11 pr-4 py-2.5 rounded-full bg-white border border-slate-200/95 text-[13.5px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={`gratoz-press px-5 py-2.5 rounded-full border text-[13.5px] font-extrabold inline-flex items-center gap-2 shrink-0 cursor-pointer transition shadow-2xs ${
                showFilters || cityFilter !== 'Semua' || filter === 'suspended' || filter === 'loyal'
                  ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                  : 'bg-white border-slate-200/95 text-slate-800 hover:bg-slate-50'
              }`}
            >
              <Filter className="w-4 h-4 text-[#0A6A42]" />
              <span>Filter</span>
              <ChevronDown className="w-4 h-4 text-[#0A6A42]" />
            </button>
          </div>

          {showFilters && (
            <div className="bg-white rounded-2xl border border-slate-200 px-4 py-2.5 flex flex-wrap items-center gap-2 shadow-2xs">
              <span className="text-xs font-bold text-slate-500 mr-1">Kota:</span>
              {cities.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setCityFilter(c);
                    setPage(1);
                  }}
                  className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                    cityFilter === c
                      ? 'bg-[#0B6B43] text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-700'
                  }`}
                >
                  {c}
                </button>
              ))}
              <span className="h-5 w-px bg-slate-200 mx-1" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  setFilter(filter === 'suspended' ? 'all' : 'suspended');
                  setPage(1);
                }}
                className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                  filter === 'suspended'
                    ? 'bg-slate-700 text-white'
                    : 'bg-slate-50 border border-slate-200 text-slate-700'
                }`}
              >
                Nonaktif ({counts.suspended})
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter(filter === 'loyal' ? 'all' : 'loyal');
                  setPage(1);
                }}
                className={`px-3.5 py-1 rounded-full text-xs font-extrabold cursor-pointer ${
                  filter === 'loyal'
                    ? 'bg-violet-600 text-white'
                    : 'bg-[#F4F0FF] border border-[#E4DCFF] text-violet-700'
                }`}
              >
                Member Loyal ({counts.loyal})
              </button>
            </div>
          )}

          {/* Main 2-Column Content Grid */}
          <div className="grid grid-cols-12 gap-5 items-start">
            {/* Left Column: 5 Stacked Member Rows + Pagination */}
            <div className="col-span-7 space-y-3">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] divide-y divide-slate-100 overflow-hidden">
                {pageItems.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <Users className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-extrabold text-slate-700">
                      Tidak ada akun member pada filter ini
                    </p>
                    <p className="text-xs text-slate-500">
                      Pilih <strong>Semua Member</strong> atau tambahkan member secara manual.
                    </p>
                  </div>
                ) : (
                  pageItems.map((m, idx) => {
                    const grad = AVATAR_GRADIENTS[(m.id + idx) % AVATAR_GRADIENTS.length];
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => openMemberDetail(m)}
                        className="w-full px-4 py-3 flex items-center gap-4 text-left hover:bg-emerald-50/40 cursor-pointer transition"
                      >
                        <div
                          className={`w-[64px] h-[64px] rounded-2xl overflow-hidden shrink-0 border border-emerald-100 ring-2 ring-emerald-50 bg-gradient-to-br ${grad} flex items-center justify-center text-white font-black text-2xl`}
                        >
                          {m.avatar_url ? (
                            <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover object-top" />
                          ) : (
                            m.name.charAt(0).toUpperCase()
                          )}
                        </div>

                        <div className="flex-1 min-w-0 space-y-0.5">
                          <h4 className="font-black text-[15.5px] text-slate-900 truncate leading-snug">
                            {m.name}
                          </h4>
                          <p className="text-[12px] text-slate-700 flex items-center gap-1.5 truncate font-mono font-semibold">
                            <UserIcon className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">ID: {m.member_number}</span>
                          </p>
                          <p className="text-[12px] text-slate-700 flex items-center gap-1.5 truncate font-semibold">
                            <Phone className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span className="truncate">{m.phone || m.email || '-'}</span>
                          </p>
                        </div>

                        <span className="h-12 w-px bg-slate-200 shrink-0" aria-hidden="true" />

                        <div className="w-[228px] shrink-0 space-y-1">
                          {renderStatusPill(m)}
                          <p className="text-[11.5px] text-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap">
                            <Calendar className="w-3.5 h-3.5 text-[#0A6A42] shrink-0" />
                            <span>
                              {m.account_status === 'restricted'
                                ? 'Dibatasi:'
                                : m.account_status === 'suspended'
                                ? 'Nonaktif:'
                                : 'Bergabung:'}{' '}
                              {formatDateId(m.created_at)}
                            </span>
                          </p>
                          {m.risk_note && m.account_status !== 'active' ? (
                            <p className="text-[11px] text-rose-700 font-semibold flex items-center gap-1.5 truncate">
                              <Info className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">Alasan: {m.risk_note}</span>
                            </p>
                          ) : (
                            <p className="text-[11.5px] text-slate-700 font-semibold flex items-center gap-1.5 whitespace-nowrap">
                              <Crown className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span>
                                {m.redeemed_vouchers_count >= 2 ? 'Member Loyal' : 'Basic (Gratis)'} •{' '}
                                {m.redeemed_vouchers_count} tebus
                              </span>
                            </p>
                          )}
                        </div>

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
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} dari{' '}
                  {filtered.length.toLocaleString('id-ID')} member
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
                          <span key={`md-${idx}`} className="px-1.5 text-slate-400 font-bold">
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
            </div>

            {/* Right Column: Akses Cepat Pengelolaan Member (3x2 Grid) */}
            <div className="col-span-5">
              <div className="bg-white rounded-[24px] border border-slate-200/80 shadow-[0_10px_28px_-16px_rgba(4,75,47,0.18)] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Zap className="w-6 h-6 text-[#0A6A42] shrink-0" />
                  <h3 className="text-[20px] font-black text-slate-900 tracking-tight">
                    Akses Cepat Pengelolaan Member
                  </h3>
                </div>

                <div className="rounded-2xl bg-[#EEFBF3] border border-[#D4F3E0] overflow-hidden grid grid-cols-3">
                  {[
                    {
                      label: 'Tambah Member (Manual)',
                      icon: UserPlus,
                      onClick: () => setAddOpen(true),
                    },
                    {
                      label: 'Atur Status Keanggotaan',
                      icon: Users,
                      onClick: () => {
                        if (members[0]) openMemberDetail(members[0]);
                      },
                    },
                    {
                      label: 'Kelola Pembatasan Akun',
                      icon: Ban,
                      onClick: () => {
                        setFilter('restricted');
                        setPage(1);
                      },
                    },
                    {
                      label: 'Reset Filter Pencarian',
                      icon: RefreshCw,
                      onClick: () => {
                        setFilter('all');
                        setCityFilter('Semua');
                        setSearch('');
                        setPage(1);
                      },
                    },
                    {
                      label: 'Kirim Notifikasi ke Member',
                      icon: Bell,
                      onClick: () => {
                        setNotifyTargetId(members[0]?.id ?? '');
                        setNotifyOpen(true);
                      },
                    },
                    {
                      label: 'Lihat Aktivitas Member',
                      icon: BarChart3,
                      onClick: onOpenReport,
                    },
                  ].map((qa, idx) => {
                    const Icon = qa.icon;
                    const borderR = idx % 3 !== 2 ? 'border-r border-[#D4F3E0]' : '';
                    const borderB = idx < 3 ? 'border-b border-[#D4F3E0]' : '';
                    return (
                      <button
                        key={qa.label}
                        type="button"
                        onClick={qa.onClick}
                        className={`gratoz-press min-h-[136px] p-4 flex flex-col items-center justify-center text-center gap-3 hover:bg-emerald-100/55 cursor-pointer transition ${borderR} ${borderB}`}
                      >
                        <Icon className="w-10 h-10 text-[#0A6A42] stroke-[2]" />
                        <span className="text-[13.5px] font-bold text-slate-800 leading-[1.25]">
                          {qa.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 Full-Width Pill Buttons */}
          <div className="grid grid-cols-3 gap-5 pt-0.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <Download className="w-5 h-5 text-[#0A6A42]" />
              <span>Unduh Data Member</span>
            </button>

            <button
              type="button"
              onClick={onOpenReport}
              className="gratoz-press py-3.5 px-6 rounded-full bg-white border-[1.8px] border-[#0A6A42]/75 hover:bg-emerald-50 text-[#044B2F] text-[15.5px] font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-2xs"
            >
              <BarChart3 className="w-5 h-5 text-[#0A6A42]" />
              <span>Laporan Member</span>
            </button>

            <button
              type="button"
              onClick={() => setRulesOpen(true)}
              className="gratoz-press py-3.5 px-6 rounded-full text-white text-[15.5px] font-black inline-flex items-center justify-center gap-2.5 cursor-pointer transition shadow-[0_12px_24px_-8px_rgba(11,122,75,0.62)]"
              style={{
                background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
              }}
            >
              <Users className="w-5 h-5" />
              <span>Kelola Aturan Member</span>
            </button>
          </div>
        </div>
      ) : (
    <div className="rounded-2xl overflow-hidden shadow-md border border-emerald-900/10 bg-white">
      {/* Seamless Diagonal Emerald Hero */}
      <section
        className={`relative overflow-hidden text-white ${
          isMobileView ? 'px-3.5 pt-3.5 pb-9' : 'px-7 pt-5 pb-11'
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
            <linearGradient id="admMemRibL" x1="0" y1="0" x2="180" y2="120" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22C55E" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#047857" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="admMemRibR" x1="250" y1="120" x2="420" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#65D64B" stopOpacity="0.65" />
            </linearGradient>
          </defs>
          <path d="M0 32C44 64 82 92 146 120H0V32Z" fill="url(#admMemRibL)" />
          <path d="M270 120C336 86 380 40 420 10V120H270Z" fill="url(#admMemRibR)" />
        </svg>

        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <AdminUsersOutlineWhiteSvg className={isMobileView ? 'w-10 h-10 shrink-0' : 'w-12 h-12 shrink-0'} />
            <div className="min-w-0 space-y-0.5">
              <h2 className={`${isMobileView ? 'text-[14.5px]' : 'text-xl'} font-extrabold leading-tight tracking-tight`}>
                Manajemen Member &amp; Akun Pengguna
              </h2>
              <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/92 leading-snug max-w-xl`}>
                Kelola data member, verifikasi akun, status keanggotaan, aktivitas, dan penanganan masalah akun.
              </p>
            </div>
          </div>
          <AdminMemberIdCardCheckSvg className={isMobileView ? 'w-[66px] h-[58px] shrink-0 -mr-1' : 'w-[86px] h-[74px] shrink-0'} />
        </div>
      </section>

      {/* Overlapping White Rounded Top Sheet */}
      <div
        className={`relative z-10 -mt-5 bg-white ${
          isMobileView ? 'rounded-t-[24px] px-2.5 pt-3 pb-3.5' : 'rounded-t-[28px] px-5 pt-4 pb-5'
        } shadow-[0_-6px_18px_-12px_rgba(3,46,28,0.28)] space-y-2.5`}
      >
        {/* 6 Clickable Pastel KPI Tiles */}
        <div className={`grid grid-cols-6 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
          <button
            type="button"
            onClick={() => { setFilter('all'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#EEFBF3] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'all' ? 'ring-2 ring-[#0B7A4B]/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <Users className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.total}
            </p>
            <p className={`${isMobileView ? 'text-[6.5px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Total Member
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setFilter('active'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#ECFDF8] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'active' ? 'ring-2 ring-emerald-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <CheckCircle2 className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-[#0B7A4B]`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.active}
            </p>
            <p className={`${isMobileView ? 'text-[6.5px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Akun Aktif
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setFilter('pending'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF9EB] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'pending' ? 'ring-2 ring-amber-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <Clock className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-amber-500`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.pending}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Menunggu Verifikasi
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setFilter('restricted'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#FFF1F3] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'restricted' ? 'ring-2 ring-rose-400/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <Ban className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-rose-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.restricted}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Dibatasi
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setFilter('suspended'); setPage(1); }}
            className={`gratoz-press rounded-2xl bg-[#F3F4F6] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'suspended' ? 'ring-2 ring-slate-400/60' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <UserMinus className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-slate-500`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.suspended}
            </p>
            <p className={`${isMobileView ? 'text-[6.5px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Nonaktif
            </p>
          </button>

          <button
            type="button"
            onClick={() => { setFilter('loyal'); setPage(1); }}
            title="Member yang telah menebus minimal 2 voucher"
            className={`gratoz-press rounded-2xl bg-[#F5F3FF] text-center flex flex-col items-center cursor-pointer transition ${
              filter === 'loyal' ? 'ring-2 ring-violet-500/50' : ''
            } ${isMobileView ? 'px-0.5 py-2' : 'px-2 py-3'}`}
          >
            <Crown className={`${isMobileView ? 'w-4.5 h-4.5 mb-0.5' : 'w-6 h-6 mb-1'} text-violet-600`} />
            <p className={`${isMobileView ? 'text-[13px]' : 'text-xl'} font-extrabold text-slate-900 leading-none`}>
              {counts.loyal}
            </p>
            <p className={`${isMobileView ? 'text-[6.2px]' : 'text-[10px]'} font-semibold text-slate-700 mt-1 leading-[1.12]`}>
              Member Loyal
            </p>
          </button>
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {statusPills.map((pill) => {
            const active = filter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setFilter(pill.key);
                  setPage(1);
                }}
                className={`gratoz-press px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-extrabold whitespace-nowrap cursor-pointer transition shrink-0 ${
                  active
                    ? 'bg-[#0B7A4B] text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {pill.label} ({pill.count})
              </button>
            );
          })}
        </div>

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
              placeholder="Cari nama, HP, atau ID..."
              className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-slate-200/90 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] shadow-2xs"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className={`px-3 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer transition ${
              showFilters || cityFilter !== 'Semua'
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
          <div className="bg-slate-50/90 rounded-2xl border border-slate-200 p-2.5 flex flex-wrap gap-1.5">
            {cities.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setCityFilter(c);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-[10.5px] font-bold cursor-pointer ${
                  cityFilter === c
                    ? 'bg-[#0B7A4B] text-white'
                    : 'bg-white border border-slate-200 text-slate-600'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        )}

        {/* Stacked Member Rows */}
        {pageItems.length === 0 ? (
          <div className="bg-slate-50/60 rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-1.5">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-extrabold text-slate-700">
              Tidak ada akun member pada filter ini
            </p>
            <p className="text-[11px] text-slate-500">
              Pilih <strong>Semua Member</strong> atau tambahkan member secara manual.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {pageItems.map((m, idx) => {
              const grad = AVATAR_GRADIENTS[(m.id + idx) % AVATAR_GRADIENTS.length];
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openMemberDetail(m)}
                  className="w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-[0_2px_8px_-6px_rgba(15,23,42,0.16)] px-2.5 py-2.5 flex items-center gap-2.5 hover:border-emerald-300 cursor-pointer transition"
                >
                  <div
                    className={`w-[46px] h-[46px] rounded-full overflow-hidden shrink-0 ring-2 ring-emerald-100 bg-gradient-to-br ${grad} flex items-center justify-center text-white font-extrabold text-base`}
                  >
                    {m.avatar_url ? (
                      <img src={m.avatar_url} alt={m.name} className="w-full h-full object-cover object-top" />
                    ) : (
                      m.name.charAt(0).toUpperCase()
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-0.5">
                    <h4 className="font-extrabold text-[12.5px] text-slate-900 truncate leading-snug">
                      {m.name}
                    </h4>
                    <p className="text-[9.5px] text-slate-600 flex items-center gap-1 truncate font-mono font-semibold">
                      <UserIcon className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">ID: {m.member_number}</span>
                    </p>
                    <p className="text-[9.5px] text-slate-500 flex items-center gap-1 truncate">
                      <Phone className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                      <span className="truncate">{m.phone || m.email || '-'}</span>
                    </p>
                  </div>

                  <div className="text-right shrink-0 flex flex-col items-end gap-1 max-w-[148px]">
                    {renderStatusPill(m)}
                    <span className="text-[8.5px] text-slate-500 inline-flex items-center gap-0.5 whitespace-nowrap">
                      <Calendar className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                      <span>
                        {m.account_status === 'restricted'
                          ? 'Dibatasi:'
                          : m.account_status === 'suspended'
                          ? 'Nonaktif:'
                          : 'Bergabung:'}{' '}
                        {formatDateId(m.created_at)}
                      </span>
                    </span>
                    {m.risk_note && m.account_status !== 'active' ? (
                      <span className="text-[8.5px] text-rose-700 font-semibold truncate max-w-full inline-flex items-center gap-0.5">
                        <Info className="w-2.5 h-2.5 shrink-0" />
                        <span className="truncate">Alasan: {m.risk_note}</span>
                      </span>
                    ) : (
                      <span className="text-[8.5px] text-slate-600 font-semibold inline-flex items-center gap-0.5 whitespace-nowrap">
                        <Crown className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                        <span>
                          {m.redeemed_vouchers_count >= 2 ? 'Loyal' : 'Basic'} • {m.redeemed_vouchers_count} tebus
                        </span>
                      </span>
                    )}
                  </div>
                  <ChevronRight className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between gap-2 text-[10.5px] text-slate-600 px-0.5 pt-0.5">
          <span>
            Menampilkan {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1} –{' '}
            {Math.min(safePage * PAGE_SIZE, filtered.length)} dari {filtered.length} member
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
              {Array.from({ length: totalPages }, (_, i) => i + 1)
                .slice(Math.max(0, safePage - 2), Math.max(3, safePage + 1))
                .map((num) => (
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

        {/* Akses Cepat Pengelolaan Member */}
        <div className="rounded-2xl bg-white border border-slate-200/85 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.12)] p-3 space-y-2">
          <div className="flex items-center gap-1.5">
            <Zap className="w-4 h-4 text-[#0B7A4B] shrink-0" />
            <h3 className="text-[12px] sm:text-sm font-extrabold text-slate-900">
              Akses Cepat Pengelolaan Member
            </h3>
          </div>
          <div className="rounded-xl bg-[#F2FBF6] border border-[#DCF3E5] px-1.5 py-2.5 grid grid-cols-6 gap-0.5 divide-x divide-emerald-200/70">
            {quickActions.map((qa) => {
              const Icon = qa.icon;
              return (
                <button
                  key={qa.label}
                  type="button"
                  onClick={qa.onClick}
                  className="gratoz-press px-0.5 flex flex-col items-center text-center gap-1 cursor-pointer group"
                >
                  <Icon className="w-4.5 h-4.5 text-[#0B7A4B] group-hover:scale-105 transition" />
                  <span className="text-[7.5px] sm:text-[9.5px] font-bold text-slate-700 leading-[1.15]">
                    {qa.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom 3-Button Pill Action Bar */}
        <div className="grid grid-cols-12 gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/65 hover:bg-emerald-50 text-[#044B2F] text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            <span className="truncate">Unduh Data</span>
          </button>
          <button
            type="button"
            onClick={onOpenReport}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-white border-[1.5px] border-[#0B7A4B]/45 hover:bg-emerald-50 text-[#044B2F] text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
            <span className="truncate">Laporan Member</span>
          </button>
          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            className="gratoz-press col-span-4 py-2.5 px-1.5 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#12A15D] hover:from-[#065F3B] hover:to-[#0B7A4B] text-white text-[9px] sm:text-[11px] font-extrabold inline-flex items-center justify-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Aturan Member</span>
          </button>
        </div>
      </div>
    </div>
      )}

      {/* Member Detail & Moderation Modal */}
      {selected &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setSelected(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h4 className="font-extrabold text-sm text-slate-900">
                  Detail &amp; Moderasi Akun Member
                </h4>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto no-scrollbar space-y-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-14 h-14 rounded-full overflow-hidden bg-gradient-to-br from-[#0B7A4B] to-[#044B2F] text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                    {selected.avatar_url ? (
                      <img src={selected.avatar_url} alt={selected.name} className="w-full h-full object-cover object-top" />
                    ) : (
                      selected.name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <h5 className="font-extrabold text-base text-slate-900 leading-tight truncate">
                      {selected.name}
                    </h5>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {renderStatusPill(selected)}
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-[9.5px] font-bold text-slate-600">
                        {selected.member_number}
                      </span>
                    </div>
                  </div>
                </div>

                <dl className="rounded-2xl bg-slate-50 border border-slate-100 p-3 space-y-1.5 text-[11px]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Telepon / Email</dt>
                    <dd className="font-bold text-slate-900 text-right">{selected.phone || selected.email || '-'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Kota</dt>
                    <dd className="font-bold text-slate-900">{selected.city || '-'}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Klaim / Ditebus / No-Show</dt>
                    <dd className="font-extrabold text-[#0B7A4B]">
                      {selected.vouchers_count} / {selected.redeemed_vouchers_count} / {selected.no_show_count}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-500">Bergabung</dt>
                    <dd className="font-semibold text-slate-700">{formatDateId(selected.created_at)}</dd>
                  </div>
                </dl>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Catatan Moderasi / Risiko</label>
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    placeholder="Contoh: Indikasi no-show berulang / dipulihkan setelah verifikasi..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={updatingStatus || selected.account_status === 'active'}
                    onClick={() => handleStatusChange(selected, 'active')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] disabled:opacity-45 text-white text-[10.5px] font-extrabold cursor-pointer"
                  >
                    Aktifkan
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus || selected.account_status === 'restricted'}
                    onClick={() => handleStatusChange(selected, 'restricted')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-amber-100 hover:bg-amber-200 disabled:opacity-45 text-amber-900 text-[10.5px] font-extrabold cursor-pointer"
                  >
                    Batasi Klaim
                  </button>
                  <button
                    type="button"
                    disabled={updatingStatus || selected.account_status === 'suspended'}
                    onClick={() => handleStatusChange(selected, 'suspended')}
                    className="gratoz-press py-2.5 px-2 rounded-full bg-rose-100 hover:bg-rose-200 disabled:opacity-45 text-rose-800 text-[10.5px] font-extrabold cursor-pointer"
                  >
                    Nonaktifkan
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setNotifyTargetId(selected.id);
                    setSelected(null);
                    setNotifyOpen(true);
                  }}
                  className="gratoz-press w-full py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Kirim Notifikasi ke {selected.name.split(' ')[0]}
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Add Member Manual Modal */}
      {addOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setAddOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Tambah Member (Manual)</h4>
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleAddMember} className="p-4 space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Lengkap</label>
                  <input
                    required
                    value={addForm.name}
                    onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
                    placeholder="Contoh: Rani Setiawati"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Nomor HP / WA</label>
                    <input
                      required
                      value={addForm.phone}
                      onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                      placeholder="0812..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input
                      required
                      value={addForm.city}
                      onChange={(e) => setAddForm({ ...addForm, city: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Email (Opsional)</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    placeholder="nama@email.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addForm.is_verified}
                    onChange={(e) => setAddForm({ ...addForm, is_verified: e.target.checked })}
                    className="rounded border-slate-300 text-[#0B7A4B]"
                  />
                  Tandai akun sudah terverifikasi
                </label>
                <button
                  type="submit"
                  disabled={savingAdd}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                >
                  {savingAdd ? 'Menyimpan...' : 'Simpan Akun Member'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Send Notification Modal */}
      {notifyOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setNotifyOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`gratoz-pop w-full max-w-md bg-white shadow-2xl overflow-hidden ${isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'}`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Kirim Notifikasi ke Member</h4>
                <button
                  type="button"
                  onClick={() => setNotifyOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSendNotify} className="p-4 space-y-2.5 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Penerima</label>
                  <select
                    required
                    value={notifyTargetId}
                    onChange={(e) => setNotifyTargetId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="">Pilih member...</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.member_number})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Judul Pesan</label>
                  <input
                    required
                    value={notifyTitle}
                    onChange={(e) => setNotifyTitle(e.target.value)}
                    placeholder="Contoh: Informasi Promo Khusus Member"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Isi Notifikasi</label>
                  <textarea
                    required
                    rows={3}
                    value={notifyBody}
                    onChange={(e) => setNotifyBody(e.target.value)}
                    placeholder="Tulis pesan singkat yang akan diterima di pusat notifikasi member..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <button
                  type="submit"
                  disabled={sendingNotify}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer"
                >
                  {sendingNotify ? 'Mengirim...' : 'Kirim Notifikasi'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Rules Modal */}
      {rulesOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setRulesOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <h4 className="font-extrabold text-sm text-slate-900">Aturan Akun Member GRATOZ</h4>
                <button
                  type="button"
                  onClick={() => setRulesOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <div className="rounded-2xl bg-[#EEFBF3] border border-[#DCF3E5] p-3">
                  <strong className="text-[#044B2F] block mb-0.5">Gratis Tanpa KTP</strong>
                  Registrasi member cukup menggunakan email aktif atau akun Google/Facebook tanpa KTP.
                </div>
                <div className="rounded-2xl bg-[#FFF9EB] border border-[#FCE9BA] p-3">
                  <strong className="text-amber-900 block mb-0.5">Pembatasan Klaim (Restricted)</strong>
                  Diberlakukan sementara jika terdapat indikasi no-show berulang atau penyalahgunaan kode voucher.
                </div>
                <div className="rounded-2xl bg-[#FFF1F2] border border-rose-200 p-3">
                  <strong className="text-rose-800 block mb-0.5">Nonaktif / Suspended</strong>
                  Akun yang melanggar ketentuan berat tidak dapat mengklaim voucher baru hingga dipulihkan admin.
                </div>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </>
  );
}
