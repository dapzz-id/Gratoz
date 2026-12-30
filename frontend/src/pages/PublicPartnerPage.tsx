import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Gift,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Phone,
  QrCode,
  Search,
  Star,
  Store,
  Tag,
  Ticket,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { GratozLogo } from '../components/GratozLogo';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { PartnerQrModal } from '../components/PartnerQrModal';
import { useAuth } from '../context/AuthContext';
import type { PartnerMenuItem, PartnerSummary } from '../types/gratoz';
import { formatDateId, formatRupiah } from '../utils/format';
import { applySeoMeta, getSiteUrl, resolveAbsoluteSeoUrl } from '../utils/seo';

type PublicTab = 'menu' | 'info' | 'branches' | 'gallery';

function getCategoryFocusLabel(focus?: string): string {
  switch (focus) {
    case 'fun':
      return 'Entertainment & FUN';
    case 'both':
      return 'Food & Beverage / FUN';
    default:
      return 'Food & Beverage';
  }
}

export function PublicPartnerPage() {
  const { slug = '' } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { isMobileView } = useAuth();

  const [partner, setPartner] = useState<PartnerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<PublicTab>('menu');
  const [menuFilter, setMenuFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [catFilter, setCatFilter] = useState<string>('Semua');
  const [search, setSearch] = useState('');
  const [qrOpen, setQrOpen] = useState(false);

  const loadPartner = useCallback(() => {
    apiRequest<{ partner: PartnerSummary }>(`/partners/${slug}`)
      .then((res) => setPartner(res.partner))
      .catch(() => setPartner(null));
  }, [slug]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest<{ partner: PartnerSummary }>(`/partners/${slug}`)
      .then((res) => {
        if (active) setPartner(res.partner);
      })
      .catch(() => {
        if (active) setPartner(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!partner) return;
    const mainBranch = partner.branches?.[0];
    const desc =
      partner.description?.trim() ||
      `Kunjungi ${partner.name} (${partner.business_type}) di GRATOZ dan nikmati penawaran gratis via QR.`;
    const canonicalPath = `/mitra/${partner.slug || slug}`;
    applySeoMeta({
      title: `${partner.name} — Mitra Resmi GRATOZ`,
      description: desc,
      canonicalPath,
      imageUrl: partner.cover_url || partner.logo_url,
      jsonLd: {
        '@context': 'https://schema.org',
        '@type': 'LocalBusiness',
        name: partner.name,
        description: desc,
        url: `${getSiteUrl()}${canonicalPath}`,
        image: resolveAbsoluteSeoUrl(partner.cover_url || partner.logo_url),
        ...(mainBranch
          ? {
              address: {
                '@type': 'PostalAddress',
                streetAddress: mainBranch.address,
                addressLocality: mainBranch.city,
                addressCountry: 'ID',
              },
            }
          : {}),
        ...(partner.review_count > 0
          ? {
              aggregateRating: {
                '@type': 'AggregateRating',
                ratingValue: partner.rating,
                reviewCount: partner.review_count,
              },
            }
          : {}),
      },
    });
  }, [partner, slug]);

  const menuItems = useMemo<PartnerMenuItem[]>(
    () => partner?.menu_items || [],
    [partner?.menu_items]
  );
  const freeCount = useMemo(() => menuItems.filter((i) => i.is_free).length, [menuItems]);
  const paidCount = useMemo(() => menuItems.filter((i) => !i.is_free).length, [menuItems]);

  const menuCategories = useMemo(() => {
    const set = new Set<string>();
    menuItems.forEach((item) => {
      if (item.category_label) set.add(item.category_label);
    });
    return ['Semua', ...Array.from(set)];
  }, [menuItems]);

  const filteredMenu = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (menuFilter === 'free' && !item.is_free) return false;
      if (menuFilter === 'paid' && item.is_free) return false;
      if (catFilter !== 'Semua' && item.category_label !== catFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category_label.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [menuItems, menuFilter, catFilter, search]);

  const freeMenu = useMemo(() => filteredMenu.filter((i) => i.is_free), [filteredMenu]);
  const paidMenu = useMemo(() => filteredMenu.filter((i) => !i.is_free), [filteredMenu]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto w-full px-4 py-6 space-y-3">
        <div className="h-32 rounded-3xl bg-slate-200/80 animate-pulse" />
        <div className="h-12 rounded-2xl bg-white border border-slate-100 animate-pulse" />
        <div className="h-48 rounded-2xl bg-white border border-slate-100 animate-pulse" />
      </div>
    );
  }

  if (!partner) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center px-6 py-12 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
          <Store className="w-7 h-7" />
        </div>
        <h1 className="text-lg font-extrabold text-slate-900">Profil mitra tidak ditemukan</h1>
        <p className="text-xs text-slate-500 max-w-xs">
          Tautan atau QR Code yang Anda buka mungkin sudah berubah atau mitra sedang nonaktif.
        </p>
        <Link
          to="/"
          className="gratoz-press px-5 py-2.5 rounded-full bg-[#0B7A4B] text-white text-xs font-extrabold"
        >
          Kembali ke Beranda
        </Link>
      </div>
    );
  }

  const branches = partner.branches || [];
  const offers = partner.offers || [];
  const primaryBranch = branches[0] || null;
  const firstOfferSlug = offers[0]?.slug;
  const categoryLabel = getCategoryFocusLabel(partner.category_focus);
  const cityLabel = primaryBranch
    ? `${primaryBranch.district ? `${primaryBranch.district}, ` : ''}${primaryBranch.city}`
    : 'Indonesia';
  const rawPhoneDigits = (partner.phone || primaryBranch?.phone || '').replace(/\D/g, '');
  const waHref = rawPhoneDigits
    ? `https://wa.me/${rawPhoneDigits.startsWith('0') ? `62${rawPhoneDigits.slice(1)}` : rawPhoneDigits}`
    : null;

  const galleryImages = Array.from(
    new Set(
      [
        partner.logo_url,
        partner.cover_url,
        ...menuItems.map((m) => m.image_url),
        ...offers.map((o) => o.image_url),
      ].filter((u): u is string => Boolean(u))
    )
  );

  const renderMenuCard = (item: PartnerMenuItem) => (
    <div
      key={item.id}
      className={`rounded-2xl border p-3 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.14)] ${
        item.is_free
          ? 'bg-gradient-to-br from-[#F4FCF8] via-white to-white border-emerald-200/90'
          : 'bg-white border-slate-200/80'
      }`}
    >
      <div className="flex gap-3">
        <div className="relative w-[78px] h-[78px] sm:w-[88px] sm:h-[88px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0 flex items-center justify-center">
          {item.image_url ? (
            <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
          ) : (
            <Utensils className="w-6 h-6 text-slate-300" />
          )}
          <span
            className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md text-[8.5px] font-extrabold tracking-wide shadow-2xs ${
              item.is_free ? 'bg-[#0B7A4B] text-white' : 'bg-slate-900/80 text-white'
            }`}
          >
            {item.is_free ? 'GRATIS' : 'BAYAR'}
          </span>
        </div>

        <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9.5px] font-bold uppercase tracking-wide text-slate-500">
                {item.category_label}
              </span>
              {item.badge_text && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${
                    item.is_free
                      ? 'bg-[#FFD23F]/90 text-slate-950'
                      : 'bg-amber-50 text-amber-800 border border-amber-200/80'
                  }`}
                >
                  {item.badge_text}
                </span>
              )}
            </div>
            <h4 className="font-extrabold text-[13px] sm:text-sm text-slate-900 leading-snug mt-0.5 truncate">
              {item.name}
            </h4>
            {item.description && (
              <p className="text-[11px] text-slate-500 leading-snug line-clamp-2 mt-0.5">
                {item.description}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
            <div className="flex items-baseline gap-1.5">
              {item.is_free ? (
                <>
                  {item.price > 0 && (
                    <span className="text-[11px] font-semibold text-slate-400 line-through">
                      {formatRupiah(item.price)}
                    </span>
                  )}
                  <span className="text-[14px] sm:text-[15px] font-extrabold text-[#0B7A4B]">
                    Rp 0
                  </span>
                </>
              ) : (
                <span className="text-[14px] sm:text-[15px] font-extrabold text-slate-900">
                  {formatRupiah(item.price)}
                </span>
              )}
            </div>

            {item.is_free && firstOfferSlug && (
              <Link
                to={`/offers/${firstOfferSlug}`}
                className="gratoz-press px-2.5 py-1 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
              >
                <Ticket className="w-3 h-3" />
                Ambil Voucher
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const subTabs: Array<{ key: PublicTab; label: string }> = [
    { key: 'menu', label: 'Menu' },
    { key: 'info', label: 'Info & Lokasi' },
    { key: 'branches', label: 'Cabang' },
    { key: 'gallery', label: 'Galeri' },
  ];

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7F6]">
      {/* Mobile Custom Header (matches Business Profil Mitra cleanly) */}
      {isMobileView && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 h-14 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigate(-1)}
              aria-label="Kembali"
              className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-800 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <GratozLogo mini />
            <span className="text-xs font-extrabold text-slate-900 truncate">Profil Mitra</span>
          </div>
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="gratoz-press px-2.5 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <QrCode className="w-3.5 h-3.5" />
            QR
          </button>
        </header>
      )}

      <div className={`max-w-4xl mx-auto w-full ${isMobileView ? 'px-3.5 py-3 space-y-3' : 'px-6 py-6 space-y-4'}`}>
        {/* Emerald Wave Hero */}
        <section
          className={`relative overflow-hidden text-white shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
            isMobileView ? 'rounded-[20px] px-3.5 py-3.5' : 'rounded-3xl px-6 py-5'
          }`}
          style={{
            background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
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
              <linearGradient id="pubWaveBright" x1="180" y1="0" x2="420" y2="120" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
                <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
              </linearGradient>
              <linearGradient id="pubWaveDeep" x1="0" y1="120" x2="260" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#023F27" stopOpacity="0.48" />
                <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 84C90 104 190 62 292 86C352 100 390 58 420 34V120H0V84Z" fill="url(#pubWaveBright)" />
            <path d="M0 0H120C82 22 50 62 0 106V0Z" fill="url(#pubWaveDeep)" />
          </svg>

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div
                className={`${
                  isMobileView ? 'w-[68px] h-[68px]' : 'w-[84px] h-[84px]'
                } rounded-full bg-white ring-[3px] ring-white/85 shadow-lg overflow-hidden shrink-0`}
              >
                <img
                  src={partner.logo_url || partner.cover_url || '/images/ayam-geprek.jpg'}
                  alt={partner.name}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <h1
                  className={`${
                    isMobileView ? 'text-[16.5px]' : 'text-2xl'
                  } font-extrabold leading-tight tracking-tight text-white truncate`}
                >
                  {partner.name}
                </h1>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold shadow-2xs">
                    <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                    Mitra Terverifikasi
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white/20 text-white text-[9.5px] font-bold">
                    <Star className="w-3 h-3 fill-[#FFD23F] text-[#FFD23F]" />
                    {partner.rating.toFixed(1)} ({partner.review_count})
                  </span>
                </div>
                <p className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-50/95 truncate">
                  <Utensils className="w-3 h-3 text-emerald-200 shrink-0" />
                  <span className="truncate">
                    {categoryLabel} ({partner.business_type})
                  </span>
                </p>
                <p className="flex items-center gap-1 text-[10px] sm:text-xs text-emerald-50/95 truncate">
                  <MapPin className="w-3 h-3 text-emerald-200 shrink-0" />
                  <span className="truncate">{cityLabel}</span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="gratoz-press shrink-0 px-3 py-2 rounded-2xl bg-white/95 hover:bg-white text-[#044B2F] shadow-md flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <QrCode className="w-5 h-5" />
              <span className="text-[9.5px] font-extrabold leading-tight">QR Mitra</span>
            </button>
          </div>
        </section>

        {/* Sub-Tabs */}
        <div
          role="tablist"
          aria-label="Tab Profil Mitra Publik"
          className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-1 flex items-center gap-1 overflow-x-auto no-scrollbar"
        >
          {subTabs.map((t) => {
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(t.key)}
                className={`gratoz-press flex-1 px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition ${
                  active
                    ? 'bg-[#0B6B43] text-white shadow-xs'
                    : 'text-slate-700 hover:bg-emerald-50/70'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB: MENU */}
        {subTab === 'menu' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase tracking-wide text-slate-500">
                  Total Menu
                </p>
                <p className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">
                  {menuItems.length}
                </p>
              </div>
              <div className="bg-emerald-50/90 rounded-2xl border border-emerald-200/90 shadow-2xs p-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase tracking-wide text-[#0B7A4B] inline-flex items-center gap-0.5">
                  <Gift className="w-3 h-3" /> Gratis
                </p>
                <p className="text-lg font-extrabold text-[#044B2F] leading-tight mt-0.5">
                  {freeCount}
                </p>
              </div>
              <div className="bg-amber-50/70 rounded-2xl border border-amber-200/80 shadow-2xs p-2.5 text-center">
                <p className="text-[9.5px] font-bold uppercase tracking-wide text-amber-800 inline-flex items-center gap-0.5">
                  <Tag className="w-3 h-3" /> Berbayar
                </p>
                <p className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">
                  {paidCount}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2.5">
              <div>
                <h2 className="font-extrabold text-[13.5px] sm:text-sm text-slate-900 flex items-center gap-1.5">
                  <UtensilsCrossed className="w-4 h-4 text-[#0B7A4B]" />
                  Daftar Menu {partner.name}
                </h2>
                <p className="text-[10.5px] text-slate-500">
                  Tersedia menu gratis GRATOZ (Rp 0) dan menu berbayar reguler
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Cari nama menu atau kategori..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0B7A4B] focus:bg-white"
                  />
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
                  {(
                    [
                      { key: 'all', label: `Semua (${menuItems.length})` },
                      { key: 'free', label: `Gratis (${freeCount})` },
                      { key: 'paid', label: `Berbayar (${paidCount})` },
                    ] as const
                  ).map((pill) => (
                    <button
                      key={pill.key}
                      type="button"
                      onClick={() => setMenuFilter(pill.key)}
                      className={`gratoz-press px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer ${
                        menuFilter === pill.key
                          ? pill.key === 'paid'
                            ? 'bg-slate-900 text-white'
                            : 'bg-[#0B7A4B] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {menuCategories.length > 2 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
                  {menuCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCatFilter(cat)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap border cursor-pointer transition ${
                        catFilter === cat
                          ? 'bg-emerald-50 border-[#0B7A4B] text-[#044B2F]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredMenu.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-xs text-slate-500">
                Belum ada menu yang cocok dengan pencarian Anda.
              </div>
            ) : (
              <div className="space-y-4">
                {(menuFilter === 'all' || menuFilter === 'free') && freeMenu.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-xs font-extrabold text-[#044B2F] flex items-center gap-1.5 px-1">
                      <Gift className="w-3.5 h-3.5 text-[#0B7A4B]" />
                      Menu Gratis GRATOZ
                      <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9.5px] font-extrabold">
                        Rp 0
                      </span>
                    </h3>
                    <div className="space-y-2">{freeMenu.map(renderMenuCard)}</div>
                  </div>
                )}

                {(menuFilter === 'all' || menuFilter === 'paid') && paidMenu.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
                      <h3 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-amber-600" />
                        Menu Berbayar Reguler
                      </h3>
                      <span className="text-[10px] font-semibold text-slate-500">
                        Hanya tampil di profil mitra
                      </span>
                    </div>
                    <div className="space-y-2">{paidMenu.map(renderMenuCard)}</div>
                  </div>
                )}
              </div>
            )}

            {/* Active Voucher Offers CTA */}
            {offers.length > 0 && (
              <div className="bg-white rounded-2xl border border-emerald-200/80 shadow-2xs p-3.5 space-y-2.5">
                <h3 className="text-xs font-extrabold text-[#044B2F] flex items-center gap-1.5">
                  <Ticket className="w-4 h-4 text-[#0B7A4B]" />
                  Voucher Aktif dari {partner.name} ({offers.length})
                </h3>
                <div className="space-y-2">
                  {offers.map((o) => (
                    <Link
                      key={o.id}
                      to={`/offers/${o.slug}`}
                      className="gratoz-press flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-50 border border-emerald-100"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{o.title}</p>
                        <p className="text-[10.5px] text-slate-600 flex items-center gap-1.5 flex-wrap mt-0.5">
                          {(o.original_price ?? 0) > 0 && !o.requires_purchase && (
                            <span className="line-through text-slate-400">
                              {formatRupiah(o.original_price ?? 0)}
                            </span>
                          )}
                          <span className="font-extrabold text-[#0B7A4B]">Rp 0</span>
                          <span>• Sisa {o.quota_remaining}</span>
                          <span>• s.d. {formatDateId(o.ends_at)}</span>
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-[#0B7A4B] text-white text-[10px] font-extrabold shrink-0">
                        Klaim ›
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: INFO & LOKASI */}
        {subTab === 'info' && (
          <div className="space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-2.5 text-xs">
              <h2 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#0B7A4B]" />
                Tentang {partner.name}
              </h2>
              <p className="text-slate-600 leading-relaxed">
                {partner.description || `${partner.name} adalah mitra terverifikasi GRATOZ dalam kategori ${categoryLabel}.`}
              </p>
              <div className="pt-2 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <Phone className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    {partner.phone || primaryBranch?.phone || '-'}
                  </span>
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1 rounded-full bg-[#E6F5EE] text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-1"
                    >
                      <MessageCircle className="w-3 h-3" />
                      WhatsApp
                    </a>
                  )}
                </div>
                {primaryBranch && (
                  <p className="flex items-start gap-1.5 text-slate-600">
                    <MapIcon className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>{primaryBranch.address}, {primaryBranch.city}</span>
                  </p>
                )}
              </div>
            </div>

            {primaryBranch && (
              <PartnerMapCard
                partnerName={partner.name}
                branch={primaryBranch}
                rating={partner.rating}
                reviewCount={partner.review_count}
              />
            )}
          </div>
        )}

        {/* TAB: CABANG */}
        {subTab === 'branches' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-2.5">
            <h2 className="font-extrabold text-sm text-slate-900">
              Cabang {partner.name} ({branches.length})
            </h2>
            {branches.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada cabang aktif.</p>
            ) : (
              branches.map((b) => (
                <div key={b.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-extrabold text-xs text-slate-900">{b.name}</p>
                    <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 font-mono text-[9.5px] font-bold text-[#044B2F]">
                      {b.branch_code}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 flex items-start gap-1">
                    <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0 mt-0.5" />
                    <span>{b.address}, {b.city}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                    <span>{b.operating_hours || '10:00 - 21:00'}</span>
                  </p>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB: GALERI */}
        {subTab === 'gallery' && (
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 space-y-3">
            <h2 className="font-extrabold text-sm text-slate-900">Galeri {partner.name}</h2>
            {galleryImages.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">Belum ada foto galeri.</p>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {galleryImages.map((src, i) => (
                  <div key={src} className="aspect-square rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70">
                    <img src={src} alt={`${partner.name} ${i + 1}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <PartnerQrModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        partner={partner}
        primaryBranch={primaryBranch}
        hidePublicLink
        onUpdated={loadPartner}
      />
    </div>
  );
}
