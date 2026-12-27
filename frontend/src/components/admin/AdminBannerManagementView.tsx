import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ImagePlus,
  Images,
  LayoutTemplate,
  Link2,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { HomeBanner } from '../../types/gratoz';
import { AdminHeroRibbonBg } from './AdminHeroArtwork';

const THEME_OPTIONS: {
  id: HomeBanner['theme_color'];
  label: string;
  grad: string;
  swatch: string;
}[] = [
  {
    id: 'emerald',
    label: 'Emerald',
    grad: 'linear-gradient(125deg, #034A2D 0%, #066C44 55%, #0B7A4B 100%)',
    swatch: '#0B7A4B',
  },
  {
    id: 'purple',
    label: 'Purple FUN',
    grad: 'linear-gradient(125deg, #120642 0%, #3B0764 55%, #7C3AED 100%)',
    swatch: '#6D28D9',
  },
  {
    id: 'amber',
    label: 'Amber Promo',
    grad: 'linear-gradient(125deg, #78350F 0%, #B45309 55%, #F59E0B 100%)',
    swatch: '#D97706',
  },
  {
    id: 'blue',
    label: 'Ocean Blue',
    grad: 'linear-gradient(125deg, #0C4A6E 0%, #0369A1 55%, #0EA5E9 100%)',
    swatch: '#0284C7',
  },
];

const QUICK_LINKS = [
  { label: 'Semua Kategori', url: '/categories' },
  { label: 'FOOD', url: '/category/food' },
  { label: 'FUN', url: '/category/fun' },
  { label: 'Daftar Mitra', url: '/business?mode=register' },
  { label: 'Bantuan', url: '/help' },
];

interface BannerFormState {
  title: string;
  highlight_text: string;
  subtitle: string;
  badge_text: string;
  cta_label: string;
  link_url: string;
  display_mode: 'template' | 'image';
  theme_color: HomeBanner['theme_color'];
  image_url: string;
  is_active: boolean;
  show_on_mobile: boolean;
  show_on_member_mobile: boolean;
  show_on_desktop: boolean;
}

const EMPTY_FORM: BannerFormState = {
  title: '',
  highlight_text: '',
  subtitle: '',
  badge_text: 'PROMO',
  cta_label: 'Lihat Penawaran',
  link_url: '/categories',
  display_mode: 'image',
  theme_color: 'emerald',
  image_url: '',
  is_active: true,
  show_on_mobile: true,
  show_on_member_mobile: true,
  show_on_desktop: true,
};

function BannerPreviewCard({
  displayMode,
  templateKey,
  title,
  highlightText,
  subtitle,
  badgeText,
  ctaLabel,
  themeColor,
  imageUrl,
  compact = false,
}: {
  displayMode: 'template' | 'image';
  templateKey?: HomeBanner['template_key'];
  title: string;
  highlightText?: string | null;
  subtitle?: string | null;
  badgeText?: string | null;
  ctaLabel?: string | null;
  themeColor: HomeBanner['theme_color'];
  imageUrl?: string | null;
  compact?: boolean;
}) {
  const theme = THEME_OPTIONS.find((t) => t.id === themeColor) || THEME_OPTIONS[0];

  if (displayMode === 'image' && imageUrl) {
    return (
      <div
        className={`relative w-full overflow-hidden bg-slate-100 ${
          compact ? 'h-[92px] rounded-xl' : 'h-[164px] rounded-2xl'
        }`}
      >
        <img src={imageUrl} alt={title || 'Banner'} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (templateKey === 'member_main') {
    return (
      <div
        className={`relative w-full overflow-hidden text-white flex items-center bg-[#044B2F] ${
          compact ? 'h-[92px] rounded-xl px-3' : 'h-[112px] rounded-2xl px-4'
        }`}
      >
        <img
          src={imageUrl || '/images/member-promo-food.jpg'}
          alt={title || 'Banner Member'}
          className="absolute inset-0 w-full h-full object-cover object-[100%_68%]"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(2,75,47,0.98) 0%, rgba(4,90,56,0.94) 36%, rgba(4,90,56,0.18) 52%, rgba(4,90,56,0) 64%)',
          }}
        />
        <div className="relative z-10 w-[48%] space-y-0.5 leading-[1.08]">
          <p className={`${compact ? 'text-[10.5px]' : 'text-[13.5px]'} font-extrabold tracking-tight text-white line-clamp-2`}>
            {highlightText && title.includes(highlightText)
              ? title.replace(highlightText, '').trim()
              : title}
          </p>
          <span className={`inline-block mt-0.5 px-2 py-0.5 rounded-lg bg-[#FFD23F] text-[#044B2F] font-black -rotate-2 shadow-xs ${compact ? 'text-[10px]' : 'text-[12.5px]'}`}>
            {highlightText || 'Gratis'}
          </span>
        </div>
      </div>
    );
  }

  const hl = highlightText?.trim();
  const renderTitle = () => {
    if (!hl || !title.includes(hl)) {
      return title || 'Judul Banner GRATOZ';
    }
    const idx = title.indexOf(hl);
    return (
      <>
        {title.slice(0, idx)}
        <span className="text-[#FFD23F]">{hl}</span>
        {title.slice(idx + hl.length)}
      </>
    );
  };

  return (
    <div
      className={`relative w-full overflow-hidden text-white flex items-center ${
        compact ? 'h-[92px] rounded-xl px-3' : 'h-[164px] rounded-2xl px-5'
      }`}
      style={{ background: theme.grad }}
    >
      {imageUrl && (
        <>
          <img
            src={imageUrl}
            alt={title}
            className="absolute right-0 top-0 h-full w-[58%] object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                themeColor === 'purple'
                  ? 'linear-gradient(90deg, #120642 0%, #3B0764 42%, rgba(59,7,100,0.72) 60%, rgba(59,7,100,0.08) 100%)'
                  : themeColor === 'amber'
                  ? 'linear-gradient(90deg, #78350F 0%, #B45309 42%, rgba(180,83,9,0.72) 60%, rgba(180,83,9,0.08) 100%)'
                  : themeColor === 'blue'
                  ? 'linear-gradient(90deg, #0C4A6E 0%, #0369A1 42%, rgba(3,105,161,0.72) 60%, rgba(3,105,161,0.08) 100%)'
                  : 'linear-gradient(90deg, #034A2D 0%, #066C44 42%, rgba(6,108,68,0.72) 60%, rgba(6,108,68,0.08) 100%)',
            }}
          />
        </>
      )}

      <div className="relative z-10 max-w-[66%] space-y-1">
        {badgeText && (
          <span
            className={`inline-block rounded-full bg-[#FFD23F] text-slate-950 font-black uppercase ${
              compact ? 'px-1.5 py-0.5 text-[7px]' : 'px-2 py-0.5 text-[9px]'
            }`}
          >
            {badgeText}
          </span>
        )}
        <p className={`font-extrabold leading-tight ${compact ? 'text-[11px] line-clamp-2' : 'text-[17px] line-clamp-2'}`}>
          {renderTitle()}
        </p>
        {!compact && subtitle && (
          <p className="text-[10.5px] text-white/90 line-clamp-2 leading-snug">{subtitle}</p>
        )}
        {!compact && ctaLabel && (
          <span className="inline-block mt-1 px-3 py-1 rounded-full bg-white text-[#044B2F] text-[10px] font-extrabold shadow-xs">
            {ctaLabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function AdminBannerManagementView() {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [banners, setBanners] = useState<HomeBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewPlatform, setPreviewPlatform] = useState<'mobile' | 'member_mobile' | 'desktop'>('member_mobile');
  const [platformFilter, setPlatformFilter] = useState<'all' | 'mobile' | 'member_mobile' | 'desktop'>('all');
  const [previewIdx, setPreviewIdx] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<HomeBanner | null>(null);
  const [form, setForm] = useState<BannerFormState>(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [replacingId, setReplacingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HomeBanner | null>(null);
  const [deleting, setDeleting] = useState(false);

  const modalFileRef = useRef<HTMLInputElement>(null);
  const quickReplaceRef = useRef<HTMLInputElement>(null);
  const quickReplaceTargetId = useRef<number | null>(null);

  const loadBanners = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ banners: HomeBanner[] }>('/admin/banners');
      setBanners(res.banners);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat daftar banner', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadBanners();
  }, [loadBanners]);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const activeBannersForPreview = useMemo(
    () =>
      banners.filter((b) => {
        if (!b.is_active) return false;
        if (previewPlatform === 'mobile') return b.show_on_mobile;
        if (previewPlatform === 'member_mobile') return b.show_on_member_mobile;
        return b.show_on_desktop;
      }),
    [banners, previewPlatform]
  );

  const visibleBanners = useMemo(
    () =>
      banners.filter((b) => {
        if (platformFilter === 'mobile') return b.show_on_mobile;
        if (platformFilter === 'member_mobile') return b.show_on_member_mobile;
        if (platformFilter === 'desktop') return b.show_on_desktop;
        return true;
      }),
    [banners, platformFilter]
  );

  const safePreviewIdx =
    activeBannersForPreview.length > 0 ? previewIdx % activeBannersForPreview.length : 0;

  const stats = useMemo(() => {
    const active = banners.filter((b) => b.is_active).length;
    const guestMobile = banners.filter((b) => b.is_active && b.show_on_mobile).length;
    const memberMobile = banners.filter((b) => b.is_active && b.show_on_member_mobile).length;
    const desktop = banners.filter((b) => b.is_active && b.show_on_desktop).length;
    return {
      total: banners.length,
      active,
      guestMobile,
      memberMobile,
      desktop,
    };
  }, [banners]);

  const pickModalFile = (file: File | null) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Format file harus JPG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 5 MB.', 'error');
      return;
    }
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setSelectedFile(file);
    setLocalPreviewUrl(URL.createObjectURL(file));
  };

  const openCreateModal = () => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setEditingBanner(null);
    setForm(EMPTY_FORM);
    setSelectedFile(null);
    setLocalPreviewUrl(null);
    setModalOpen(true);
  };

  const openEditModal = (banner: HomeBanner) => {
    if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    setEditingBanner(banner);
    setForm({
      title: banner.title || '',
      highlight_text: banner.highlight_text || '',
      subtitle: banner.subtitle || '',
      badge_text: banner.badge_text || '',
      cta_label: banner.cta_label || 'Lihat Penawaran',
      link_url: banner.link_url || '/categories',
      display_mode: banner.display_mode || 'template',
      theme_color: banner.theme_color || 'emerald',
      image_url: banner.image_url || '',
      is_active: banner.is_active,
      show_on_mobile: banner.show_on_mobile,
      show_on_member_mobile: banner.show_on_member_mobile,
      show_on_desktop: banner.show_on_desktop,
    });
    setSelectedFile(null);
    setLocalPreviewUrl(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast('Judul banner wajib diisi.', 'error');
      return;
    }
    if (form.display_mode === 'image' && !selectedFile && !form.image_url.trim()) {
      showToast('Upload gambar banner terlebih dahulu untuk mode Gambar Penuh.', 'error');
      return;
    }

    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', form.title.trim());
      fd.append('highlight_text', form.highlight_text.trim());
      fd.append('subtitle', form.subtitle.trim());
      fd.append('badge_text', form.badge_text.trim());
      fd.append('cta_label', form.cta_label.trim());
      fd.append('link_url', form.link_url.trim() || '/categories');
      fd.append('display_mode', form.display_mode);
      fd.append('theme_color', form.theme_color);
      fd.append('is_active', form.is_active ? '1' : '0');
      fd.append('show_on_mobile', form.show_on_mobile ? '1' : '0');
      fd.append('show_on_member_mobile', form.show_on_member_mobile ? '1' : '0');
      fd.append('show_on_desktop', form.show_on_desktop ? '1' : '0');
      if (selectedFile) {
        fd.append('image', selectedFile);
      } else if (form.image_url.trim()) {
        fd.append('image_url', form.image_url.trim());
      }

      if (editingBanner) {
        const res = await apiRequest<{ message: string; banner: HomeBanner }>(
          `/admin/banners/${editingBanner.id}`,
          { method: 'POST', body: fd }
        );
        showToast(res.message, 'success');
      } else {
        const res = await apiRequest<{ message: string; banner: HomeBanner }>(
          '/admin/banners',
          { method: 'POST', body: fd }
        );
        showToast(res.message, 'success');
      }
      setModalOpen(false);
      await loadBanners();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan banner', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickReplaceClick = (banner: HomeBanner) => {
    quickReplaceTargetId.current = banner.id;
    quickReplaceRef.current?.click();
  };

  const handleQuickReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = quickReplaceTargetId.current;
    e.target.value = '';
    if (!file || !targetId) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      showToast('Format file harus JPG, PNG, atau WebP.', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('Ukuran gambar maksimal 5 MB.', 'error');
      return;
    }

    setReplacingId(targetId);
    try {
      const fd = new FormData();
      fd.append('image', file);
      fd.append('display_mode', 'image');
      const res = await apiRequest<{ message: string }>(`/admin/banners/${targetId}`, {
        method: 'POST',
        body: fd,
      });
      showToast(`${res.message} (Mode otomatis diubah ke Gambar Penuh).`, 'success');
      await loadBanners();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengganti gambar banner', 'error');
    } finally {
      setReplacingId(null);
      quickReplaceTargetId.current = null;
    }
  };

  const toggleActive = async (banner: HomeBanner) => {
    try {
      await apiRequest(`/admin/banners/${banner.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !banner.is_active }),
      });
      setBanners((prev) =>
        prev.map((b) => (b.id === banner.id ? { ...b, is_active: !b.is_active } : b))
      );
      showToast(
        !banner.is_active ? `Banner "${banner.title}" diaktifkan.` : `Banner "${banner.title}" disembunyikan.`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status banner', 'error');
    }
  };

  const moveBanner = async (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= banners.length) return;
    const reordered = [...banners];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIdx, 0, moved);
    setBanners(reordered);
    try {
      const res = await apiRequest<{ banners: HomeBanner[]; message: string }>('/admin/banners/reorder', {
        method: 'POST',
        body: JSON.stringify({ order: reordered.map((b) => b.id) }),
      });
      setBanners(res.banners);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan urutan banner', 'error');
      await loadBanners();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await apiRequest<{ message: string }>(`/admin/banners/${deleteTarget.id}`, {
        method: 'DELETE',
      });
      showToast(res.message, 'success');
      setDeleteTarget(null);
      await loadBanners();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus banner', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const activeModalImage = localPreviewUrl || form.image_url || '';

  return (
    <div className="space-y-3">
      {/* Hidden input for 1-click banner replacement */}
      <input
        ref={quickReplaceRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleQuickReplaceFile}
      />

      {/* Main Card with Emerald Ribbon Hero */}
      <div className="bg-white rounded-3xl border border-emerald-900/10 shadow-sm overflow-hidden">
        <section
          className={`relative overflow-hidden text-white ${
            isMobileView ? 'px-4 pt-4 pb-8' : 'px-6 pt-5 pb-10'
          }`}
          style={{
            background:
              'linear-gradient(125deg, #034A2D 0%, #05643A 46%, #0D8C4E 80%, #19A84F 100%)',
          }}
        >
          <AdminHeroRibbonBg />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-xs border border-white/25 flex items-center justify-center shrink-0">
                <Images className="w-5.5 h-5.5 text-[#FFD23F]" />
              </div>
              <div className="min-w-0">
                <h2 className={`${isMobileView ? 'text-[15px]' : 'text-xl'} font-extrabold leading-tight`}>
                  Manajemen Banner Beranda
                </h2>
                <p className={`${isMobileView ? 'text-[9.5px]' : 'text-xs'} text-emerald-50/90 mt-0.5`}>
                  Upload gambar untuk mengganti banner utama, tambah slide baru, atur urutan &amp; platform tampil.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="gratoz-press px-3.5 py-2 rounded-full bg-[#FFD23F] hover:bg-[#F5B700] text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 shadow-md shrink-0 cursor-pointer transition"
            >
              <Plus className="w-4 h-4 stroke-[2.6]" />
              <span>{isMobileView ? 'Tambah' : 'Tambah Banner'}</span>
            </button>
          </div>
        </section>

        <div className={`relative z-10 -mt-5 rounded-t-[24px] bg-white ${isMobileView ? 'p-3 space-y-3' : 'p-5 space-y-4'}`}>
          {/* 5 Pastel Summary KPIs */}
          <div className={`grid grid-cols-5 ${isMobileView ? 'gap-1' : 'gap-2.5'}`}>
            {[
              { label: 'Total Banner', value: stats.total, bg: 'bg-[#EEFBF3]', border: 'border-[#D4F3E0]', iconCls: 'text-[#0B9E4E]', Icon: Images },
              { label: 'Aktif', value: stats.active, bg: 'bg-[#F0FDF4]', border: 'border-[#BBF7D0]', iconCls: 'text-[#16A34A]', Icon: CheckCircle2 },
              { label: 'Guest', value: stats.guestMobile, bg: 'bg-[#EEF6FF]', border: 'border-[#D7E9FF]', iconCls: 'text-[#2563EB]', Icon: Smartphone },
              { label: 'Member', value: stats.memberMobile, bg: 'bg-[#FFF9EB]', border: 'border-[#FCE9BA]', iconCls: 'text-amber-500', Icon: UserCheck },
              { label: 'Desktop', value: stats.desktop, bg: 'bg-[#F5F3FF]', border: 'border-[#DDD6FE]', iconCls: 'text-[#7C3AED]', Icon: Monitor },
            ].map((item) => {
              const Icon = item.Icon;
              return (
                <div
                  key={item.label}
                  className={`rounded-2xl border ${item.bg} ${item.border} ${
                    isMobileView ? 'px-1 py-2' : 'px-3 py-2.5'
                  } text-center flex flex-col items-center`}
                >
                  <Icon className={`${isMobileView ? 'w-4 h-4 mb-0.5' : 'w-4.5 h-4.5 mb-1'} ${item.iconCls}`} />
                  <span className={`${isMobileView ? 'text-sm' : 'text-lg'} font-extrabold text-slate-900 leading-none`}>
                    {item.value}
                  </span>
                  <span className={`${isMobileView ? 'text-[7px]' : 'text-[10px]'} font-semibold text-slate-600 mt-1 truncate max-w-full`}>
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Live Carousel Preview */}
          <section className="rounded-2xl border border-slate-200/85 bg-[#F8FBFA] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#0B7A4B]" />
                <h3 className="text-xs font-extrabold text-slate-900">
                  Pratinjau Langsung Beranda ({activeBannersForPreview.length} slide aktif)
                </h3>
              </div>
              <div className="inline-flex rounded-full bg-white border border-slate-200 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPlatform('mobile');
                    setPreviewIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                    previewPlatform === 'mobile' ? 'bg-[#044B2F] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-3 h-3" />
                  Guest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPlatform('member_mobile');
                    setPreviewIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                    previewPlatform === 'member_mobile' ? 'bg-[#044B2F] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <UserCheck className="w-3 h-3" />
                  Member
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPlatform('desktop');
                    setPreviewIdx(0);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                    previewPlatform === 'desktop' ? 'bg-[#044B2F] text-white' : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Monitor className="w-3 h-3" />
                  Desktop
                </button>
              </div>
            </div>

            {activeBannersForPreview.length === 0 ? (
              <div className="h-[130px] rounded-2xl border border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-500 text-xs gap-1.5">
                <Images className="w-6 h-6 text-slate-300" />
                Belum ada banner aktif untuk platform {previewPlatform === 'member_mobile' ? 'Member Mobile' : previewPlatform === 'mobile' ? 'Guest Mobile' : 'Desktop'}.
              </div>
            ) : (
              <div className="space-y-2">
                <div className={`relative mx-auto ${previewPlatform === 'desktop' ? 'max-w-2xl' : 'max-w-[390px]'}`}>
                  <BannerPreviewCard
                    displayMode={activeBannersForPreview[safePreviewIdx].display_mode}
                    templateKey={activeBannersForPreview[safePreviewIdx].template_key}
                    title={activeBannersForPreview[safePreviewIdx].title}
                    highlightText={activeBannersForPreview[safePreviewIdx].highlight_text}
                    subtitle={activeBannersForPreview[safePreviewIdx].subtitle}
                    badgeText={activeBannersForPreview[safePreviewIdx].badge_text}
                    ctaLabel={activeBannersForPreview[safePreviewIdx].cta_label}
                    themeColor={activeBannersForPreview[safePreviewIdx].theme_color}
                    imageUrl={activeBannersForPreview[safePreviewIdx].image_url}
                  />
                  {activeBannersForPreview.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewIdx((p) => (p - 1 + activeBannersForPreview.length) % activeBannersForPreview.length)
                        }
                        aria-label="Slide sebelumnya"
                        className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-slate-800 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewIdx((p) => (p + 1) % activeBannersForPreview.length)}
                        aria-label="Slide berikutnya"
                        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-slate-800 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-center gap-1.5">
                  {activeBannersForPreview.map((b, idx) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      aria-label={`Lihat slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all cursor-pointer ${
                        idx === safePreviewIdx ? 'w-4 bg-[#0B7A4B]' : 'w-1.5 bg-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Banner List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                Daftar Slide Banner ({visibleBanners.length})
              </h3>
              <div className="flex gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'mobile', label: 'Guest Mobile' },
                    { id: 'member_mobile', label: 'Member Mobile' },
                    { id: 'desktop', label: 'Desktop' },
                  ] as const
                ).map((pf) => (
                  <button
                    key={pf.id}
                    type="button"
                    onClick={() => setPlatformFilter(pf.id)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition ${
                      platformFilter === pf.id
                        ? 'bg-[#044B2F] text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {pf.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : visibleBanners.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-2.5">
                <Images className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-700">Belum ada banner untuk filter ini</p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="px-4 py-2 rounded-full bg-[#044B2F] text-white text-xs font-extrabold cursor-pointer"
                >
                  + Tambah Banner Baru
                </button>
              </div>
            ) : (
              visibleBanners.map((banner) => {
                const idx = banners.findIndex((b) => b.id === banner.id);
                return (
                <div
                  key={banner.id}
                  className={`rounded-2xl border p-3 transition ${
                    banner.is_active
                      ? 'bg-white border-slate-200/90 hover:border-emerald-300'
                      : 'bg-slate-50/75 border-slate-200/70 opacity-80'
                  }`}
                >
                  <div className={`flex ${isMobileView ? 'flex-col gap-2.5' : 'items-center gap-3.5'}`}>
                    {/* Mini Banner Thumbnail */}
                    <div className={isMobileView ? 'w-full' : 'w-[210px] shrink-0'}>
                      <BannerPreviewCard
                        displayMode={banner.display_mode}
                        templateKey={banner.template_key}
                        title={banner.title}
                        highlightText={banner.highlight_text}
                        subtitle={banner.subtitle}
                        badgeText={banner.badge_text}
                        ctaLabel={banner.cta_label}
                        themeColor={banner.theme_color}
                        imageUrl={banner.image_url}
                        compact
                      />
                    </div>

                    {/* Metadata */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white text-[9.5px] font-extrabold">
                          #{idx + 1}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${
                            banner.is_active
                              ? 'bg-[#DCFCE7] text-[#0B7A4B]'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {banner.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[9.5px] font-bold">
                          {banner.display_mode === 'image' ? 'Gambar Penuh' : banner.template_key === 'member_main' ? 'Member Promo' : banner.template_key ? `Template (${banner.template_key.toUpperCase()})` : 'Template GRATOZ'}
                        </span>
                        {banner.show_on_mobile && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[9.5px] font-bold inline-flex items-center gap-0.5">
                            <Smartphone className="w-2.5 h-2.5" />
                            Guest
                          </span>
                        )}
                        {banner.show_on_member_mobile && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[9.5px] font-bold inline-flex items-center gap-0.5">
                            <UserCheck className="w-2.5 h-2.5" />
                            Member
                          </span>
                        )}
                        {banner.show_on_desktop && (
                          <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[9.5px] font-bold inline-flex items-center gap-0.5">
                            <Monitor className="w-2.5 h-2.5" />
                            Desktop
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-extrabold text-slate-900 truncate">{banner.title}</h4>
                      {banner.subtitle && (
                        <p className="text-[11px] text-slate-500 line-clamp-1">{banner.subtitle}</p>
                      )}
                      <p className="text-[10.5px] font-semibold text-[#0B7A4B] inline-flex items-center gap-1 truncate max-w-full">
                        <Link2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{banner.link_url || '/categories'}</span>
                      </p>
                    </div>

                    {/* Actions */}
                    <div className={`flex flex-wrap items-center gap-1.5 ${isMobileView ? 'pt-1 border-t border-slate-100' : 'shrink-0'}`}>
                      <div className="inline-flex rounded-xl border border-slate-200 overflow-hidden bg-white">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveBanner(idx, -1)}
                          aria-label="Naikkan urutan"
                          className="p-2 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === banners.length - 1}
                          onClick={() => moveBanner(idx, 1)}
                          aria-label="Turunkan urutan"
                          className="p-2 text-slate-600 hover:bg-slate-50 border-l border-slate-200 disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleActive(banner)}
                        className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition ${
                          banner.is_active
                            ? 'bg-emerald-50 border-emerald-200 text-[#0B7A4B] hover:bg-emerald-100'
                            : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {banner.is_active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{banner.is_active ? 'Tampil' : 'Hidden'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={replacingId === banner.id}
                        onClick={() => handleQuickReplaceClick(banner)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#FFF9EB] hover:bg-[#FEF0C7] border border-[#F5B700]/60 text-slate-900 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-amber-700" />
                        <span>{replacingId === banner.id ? 'Uploading...' : 'Ganti Gambar'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditModal(banner)}
                        className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(banner)}
                        aria-label="Hapus banner"
                        className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Create / Edit Banner Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setModalOpen(false)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-xl max-h-[92vh] flex flex-col bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0 bg-[#F8FBFA]">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    {editingBanner ? 'Edit & Ganti Banner' : 'Tambah Banner Beranda Baru'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Pilih upload desain banner penuh atau gunakan template GRATOZ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-200/70 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 overflow-y-auto space-y-4 text-xs">
                {/* Live Modal Preview */}
                <div className="space-y-1.5">
                  <span className="text-[10.5px] font-extrabold text-slate-500 uppercase tracking-wide">
                    Pratinjau Banner
                  </span>
                  <BannerPreviewCard
                    displayMode={form.display_mode}
                    templateKey={editingBanner?.template_key}
                    title={form.title}
                    highlightText={form.highlight_text}
                    subtitle={form.subtitle}
                    badgeText={form.badge_text}
                    ctaLabel={form.cta_label}
                    themeColor={form.theme_color}
                    imageUrl={activeModalImage}
                  />
                </div>

                {/* Mode Switcher */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, display_mode: 'image' }))}
                    className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                      form.display_mode === 'image'
                        ? 'bg-[#EEFBF3] border-[#0B7A4B] ring-2 ring-[#0B7A4B]/15'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Images className="w-4 h-4 text-[#0B7A4B]" />
                      Gambar Banner Penuh
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Upload desain jadi (PNG/JPG/WebP) langsung tampil full-bleed.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, display_mode: 'template' }))}
                    className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                      form.display_mode === 'template'
                        ? 'bg-[#EEFBF3] border-[#0B7A4B] ring-2 ring-[#0B7A4B]/15'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-extrabold text-slate-900 flex items-center gap-1.5">
                      <LayoutTemplate className="w-4 h-4 text-[#F5B700]" />
                      Template GRATOZ
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Judul, subjudul, badge, tombol CTA &amp; foto kanan yang bisa diedit.
                    </p>
                  </button>
                </div>

                {/* Drag & Drop Image Upload */}
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    pickModalFile(e.dataTransfer.files?.[0] || null);
                  }}
                  onClick={() => modalFileRef.current?.click()}
                  className={`rounded-2xl border-2 border-dashed p-4 text-center cursor-pointer transition ${
                    dragOver
                      ? 'border-[#0B7A4B] bg-emerald-50'
                      : 'border-slate-300 hover:border-[#0B7A4B]/70 bg-slate-50/70'
                  }`}
                >
                  <input
                    ref={modalFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      pickModalFile(e.target.files?.[0] || null);
                      e.target.value = '';
                    }}
                  />
                  <ImagePlus className="w-7 h-7 text-[#0B7A4B] mx-auto mb-1.5" />
                  <p className="font-extrabold text-slate-800">
                    {selectedFile
                      ? `File dipilih: ${selectedFile.name}`
                      : 'Klik atau seret gambar banner ke sini'}
                  </p>
                  <p className="text-[10.5px] text-slate-500 mt-0.5">
                    Format JPG, PNG, atau WebP · Maksimal 5 MB · Rasio ideal ± 16:7 (1200×520 px)
                  </p>
                </div>

                {/* Title & Link (always shown) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Judul Banner <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={form.title}
                      onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                      placeholder="Contoh: Promo Spesial Akhir Tahun"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Link Tujuan Saat Diklik</label>
                    <input
                      type="text"
                      value={form.link_url}
                      onChange={(e) => setForm((p) => ({ ...p, link_url: e.target.value }))}
                      placeholder="/categories atau https://..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>

                {/* Quick Link Chips */}
                <div className="flex flex-wrap items-center gap-1.5 -mt-2">
                  <span className="text-[10px] font-semibold text-slate-400">Pintasan:</span>
                  {QUICK_LINKS.map((ql) => (
                    <button
                      key={ql.url}
                      type="button"
                      onClick={() => setForm((p) => ({ ...p, link_url: ql.url }))}
                      className="px-2 py-0.5 rounded-full bg-slate-100 hover:bg-emerald-50 text-[10px] font-bold text-slate-700 cursor-pointer"
                    >
                      {ql.label}
                    </button>
                  ))}
                </div>

                {/* Template-only fields */}
                {form.display_mode === 'template' && (
                  <div className="space-y-3 rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Teks Highlight (Kuning)
                        </label>
                        <input
                          type="text"
                          value={form.highlight_text}
                          onChange={(e) => setForm((p) => ({ ...p, highlight_text: e.target.value }))}
                          placeholder="Harus bagian dari judul"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Badge Kecil</label>
                        <input
                          type="text"
                          value={form.badge_text}
                          onChange={(e) => setForm((p) => ({ ...p, badge_text: e.target.value }))}
                          placeholder="GRATIS / FUN / PROMO"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">Subjudul / Deskripsi</label>
                      <textarea
                        rows={2}
                        value={form.subtitle}
                        onChange={(e) => setForm((p) => ({ ...p, subtitle: e.target.value }))}
                        placeholder="Deskripsi singkat manfaat di banner..."
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Label Tombol CTA</label>
                        <input
                          type="text"
                          value={form.cta_label}
                          onChange={(e) => setForm((p) => ({ ...p, cta_label: e.target.value }))}
                          placeholder="Lihat Penawaran"
                          className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">Tema Warna</label>
                        <div className="flex items-center gap-2 pt-1">
                          {THEME_OPTIONS.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              onClick={() => setForm((p) => ({ ...p, theme_color: t.id }))}
                              title={t.label}
                              className={`w-7 h-7 rounded-full cursor-pointer transition border-2 ${
                                form.theme_color === t.id
                                  ? 'border-slate-900 scale-110'
                                  : 'border-white shadow-xs'
                              }`}
                              style={{ backgroundColor: t.swatch }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Visibility toggles */}
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                      className="rounded accent-[#0B7A4B]"
                    />
                    Aktifkan Banner
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.show_on_mobile}
                      onChange={(e) => setForm((p) => ({ ...p, show_on_mobile: e.target.checked }))}
                      className="rounded accent-[#0B7A4B]"
                    />
                    Guest Mobile
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.show_on_member_mobile}
                      onChange={(e) => setForm((p) => ({ ...p, show_on_member_mobile: e.target.checked }))}
                      className="rounded accent-[#0B7A4B]"
                    />
                    Member Mobile (Login)
                  </label>
                  <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.show_on_desktop}
                      onChange={(e) => setForm((p) => ({ ...p, show_on_desktop: e.target.checked }))}
                      className="rounded accent-[#0B7A4B]"
                    />
                    Desktop
                  </label>
                </div>

                {/* Footer buttons */}
                <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2.5 rounded-full border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="gratoz-press flex-1 py-2.5 rounded-full bg-gradient-to-b from-[#16A34A] to-[#044B2F] text-white font-extrabold shadow-md cursor-pointer disabled:opacity-50"
                  >
                    {saving
                      ? 'Menyimpan...'
                      : editingBanner
                      ? 'Simpan Perubahan Banner'
                      : 'Tambahkan Banner'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}

      {/* Delete Confirmation Modal */}
      {deleteTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setDeleteTarget(null)}
            className={`${mobilePreviewMode ? 'absolute' : 'fixed'} inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="gratoz-pop w-full max-w-sm bg-white rounded-3xl p-5 shadow-2xl space-y-3.5 text-center"
            >
              <div className="w-11 h-11 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="font-extrabold text-slate-900 text-sm">Hapus Banner Beranda?</h4>
                <p className="text-xs text-slate-500">
                  Banner <strong>{deleteTarget.title}</strong> akan dihapus dari slider beranda GRATOZ.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="py-2.5 rounded-full border border-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={confirmDelete}
                  className="py-2.5 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                </button>
              </div>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
