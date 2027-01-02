import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Building2,
  Clock,
  Command,
  Compass,
  CornerDownLeft,
  Flame,
  Heart,
  HelpCircle,
  Home,
  LayoutGrid,
  QrCode,
  Search,
  Sparkles,
  Store,
  Ticket,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

export const COMMAND_PALETTE_EVENT = 'gratoz:open-command-palette';
const RECENT_SEARCHES_KEY = 'gratoz_recent_searches';

export function openCommandPalette(initialQuery?: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(COMMAND_PALETTE_EVENT, {
      detail: { query: initialQuery ?? '' },
    })
  );
}

interface SuggestOffer {
  id: number;
  uid?: string;
  slug: string;
  title: string;
  benefit_label: string;
  subcategory?: string;
  image_url?: string | null;
  partner_name?: string | null;
  category_slug?: string | null;
  city?: string | null;
  quota_remaining?: number;
}

interface SuggestPartner {
  id: number;
  uid?: string;
  slug: string;
  name: string;
  business_type?: string | null;
  logo_url?: string | null;
  rating?: number | null;
  city?: string | null;
}

interface SuggestCategory {
  id: number;
  slug: string;
  name: string;
  tagline?: string | null;
  accent_color?: string | null;
}

interface SearchSuggestResponse {
  query: string;
  offers: SuggestOffer[];
  partners: SuggestPartner[];
  categories: SuggestCategory[];
  trending_queries: string[];
  did_you_mean: string[];
  alternatives: SuggestOffer[];
  is_fuzzy_match: boolean;
}

interface QuickCommand {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  path: string;
  badge: string;
  icon: typeof Home;
}

type FilterScope = 'all' | 'offers' | 'partners' | 'categories' | 'commands';

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string): string[] {
  const cleaned = term.trim();
  if (cleaned.length < 2) return loadRecentSearches();
  const prev = loadRecentSearches().filter((x) => x.toLowerCase() !== cleaned.toLowerCase());
  const next = [cleaned, ...prev].slice(0, 6);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function removeRecentSearch(term: string): string[] {
  const next = loadRecentSearches().filter((x) => x !== term);
  try {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

const DEFAULT_TRENDING = [
  'Ayam Geprek',
  'Kopi Susu',
  'Karaoke Gratis',
  'Biliar',
  'Dimsum',
  'Spa & Relaksasi',
];

const SUGGEST_CACHE_TTL_MS = 60_000;
const suggestCache = new Map<string, { data: SearchSuggestResponse; expiresAt: number }>();

export function CommandPaletteModal() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<FilterScope>('all');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SearchSuggestResponse | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || ''),
    []
  );

  // Build role-aware Notion/VSCode-style quick commands
  const commands = useMemo<QuickCommand[]>(() => {
    const base: QuickCommand[] = [
      {
        id: 'cmd-home',
        title: 'Buka Beranda Utama',
        subtitle: 'Lihat penawaran gratis pilihan hari ini',
        keywords: 'home beranda utama depan',
        path: '/',
        badge: 'Navigasi',
        icon: Home,
      },
      {
        id: 'cmd-food',
        title: 'Jelajahi GRATOZ FOOD',
        subtitle: 'Klaim makanan, minuman & camilan gratis',
        keywords: 'food makan minum kopi kafe restoran ayam',
        path: '/category/food',
        badge: 'Kategori',
        icon: Compass,
      },
      {
        id: 'cmd-fun',
        title: 'Jelajahi GRATOZ FUN',
        subtitle: 'Karaoke, biliar, wahana & relaksasi gratis',
        keywords: 'fun hiburan karaoke biliar wahana spa',
        path: '/category/fun',
        badge: 'Kategori',
        icon: Sparkles,
      },
      {
        id: 'cmd-cats',
        title: 'Semua Kategori Gratoz',
        subtitle: 'FOOD, FUN & kategori terbaru lainnya',
        keywords: 'kategori all categories jelajah',
        path: '/categories',
        badge: 'Katalog',
        icon: LayoutGrid,
      },
      {
        id: 'cmd-vouchers',
        title: 'Voucher Saya & QR',
        subtitle: 'Tunjukkan QR saat datang ke gerai mitra',
        keywords: 'voucher qr klaim tiket kupon',
        path: '/vouchers',
        badge: 'Akun',
        icon: QrCode,
      },
      {
        id: 'cmd-favorites',
        title: 'Penawaran Favorit Saya',
        subtitle: 'Daftar promo gratis yang Anda simpan',
        keywords: 'favorit love simpan wishlist',
        path: '/favorites',
        badge: 'Akun',
        icon: Heart,
      },
      {
        id: 'cmd-notifs',
        title: 'Kotak Notifikasi',
        subtitle: 'Info status klaim & pengumuman terbaru',
        keywords: 'notifikasi bell info pemberitahuan',
        path: '/notifications',
        badge: 'Akun',
        icon: Bell,
      },
      {
        id: 'cmd-help',
        title: 'Pusat Bantuan & Panduan',
        subtitle: 'Cara klaim voucher, scan QR & FAQ',
        keywords: 'bantuan help faq cs support tanya',
        path: '/help',
        badge: 'Bantuan',
        icon: HelpCircle,
      },
      {
        id: 'cmd-account',
        title: user ? 'Profil & Pengaturan Akun' : 'Masuk / Daftar Akun Member',
        subtitle: user ? `Masuk sebagai ${user.name}` : 'Login untuk mulai klaim penawaran gratis',
        keywords: 'akun profil login register masuk daftar',
        path: user ? '/account' : '/login',
        badge: 'Akun',
        icon: UserIcon,
      },
    ];

    if (user?.role === 'partner_owner' || user?.role === 'partner_staff' || user?.role === 'admin' || user?.role === 'superadmin') {
      base.push({
        id: 'cmd-business',
        title: 'Portal Mitra & Kasir (Business)',
        subtitle: 'Kelola penawaran, cabang, & verifikasi QR',
        keywords: 'business mitra partner kasir qr trash arsip',
        path: '/business',
        badge: 'Portal',
        icon: Building2,
      });
    }

    return base;
  }, [user]);

  // Global keyboard shortcut (Ctrl+K / Cmd+K) + custom event listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        e.preventDefault();
        setOpen(false);
      }
    };

    const handleCustomOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ query?: string }>).detail;
      if (detail?.query !== undefined) {
        setQuery(detail.query);
      }
      setOpen(true);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener(COMMAND_PALETTE_EVENT, handleCustomOpen);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener(COMMAND_PALETTE_EVENT, handleCustomOpen);
    };
  }, [open]);

  // Load recent searches and focus input on open
  useEffect(() => {
    if (!open) return;
    setRecentSearches(loadRecentSearches());
    setScope('all');
    setActiveIndex(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(id);
  }, [open]);

  // Live debounced search suggestion fetch (350ms debounce + 60s memory cache + min 2 chars)
  useEffect(() => {
    if (!open) return;
    const rawTrimmed = query.trim();
    // Avoid hitting server for a single character; fall back to cached popular feed + local commands
    const effectiveKey = rawTrimmed.length === 1 ? '' : rawTrimmed;
    const cacheKey = effectiveKey.toLowerCase();

    const cached = suggestCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      setData(cached.data);
      setLoading(false);
      setActiveIndex(0);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<SearchSuggestResponse>(
          `/search/suggest?q=${encodeURIComponent(effectiveKey)}&limit=6`,
          { signal: controller.signal }
        );
        suggestCache.set(cacheKey, {
          data: res,
          expiresAt: Date.now() + SUGGEST_CACHE_TTL_MS,
        });
        setData(res);
        setActiveIndex(0);
      } catch {
        // Silent abort / transient failure
      } finally {
        setLoading(false);
      }
    }, effectiveKey ? 350 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, query]);

  const trimmedQuery = query.trim();
  const qLower = trimmedQuery.toLowerCase();

  const matchingCommands = useMemo(() => {
    if (!qLower) return commands.slice(0, 5);
    return commands.filter(
      (c) =>
        c.title.toLowerCase().includes(qLower) ||
        c.subtitle.toLowerCase().includes(qLower) ||
        c.keywords.toLowerCase().includes(qLower)
    );
  }, [commands, qLower]);

  const visibleOffers = useMemo(() => {
    if (scope !== 'all' && scope !== 'offers') return [];
    return data?.offers ?? [];
  }, [data, scope]);

  const visiblePartners = useMemo(() => {
    if (scope !== 'all' && scope !== 'partners') return [];
    return data?.partners ?? [];
  }, [data, scope]);

  const visibleCategories = useMemo(() => {
    if (scope !== 'all' && scope !== 'categories') return [];
    return data?.categories ?? [];
  }, [data, scope]);

  const visibleCommands = useMemo(() => {
    if (scope !== 'all' && scope !== 'commands') return [];
    return matchingCommands;
  }, [matchingCommands, scope]);

  // Flat list of navigable entries for ArrowUp/ArrowDown/Enter keyboard UX
  const flatItems = useMemo(() => {
    const items: { key: string; path: string; recordQuery?: string }[] = [];
    visibleOffers.forEach((o) =>
      items.push({ key: `offer-${o.id}`, path: `/offers/${o.slug}`, recordQuery: o.title })
    );
    visiblePartners.forEach((p) =>
      items.push({ key: `partner-${p.id}`, path: `/mitra/${p.slug}`, recordQuery: p.name })
    );
    visibleCategories.forEach((c) =>
      items.push({ key: `cat-${c.id}`, path: `/category/${c.slug}` })
    );
    visibleCommands.forEach((cmd) =>
      items.push({ key: cmd.id, path: cmd.path })
    );
    return items;
  }, [visibleOffers, visiblePartners, visibleCategories, visibleCommands]);

  const navigateAndClose = (path: string, recordTerm?: string) => {
    if (trimmedQuery) {
      setRecentSearches(saveRecentSearch(trimmedQuery));
    } else if (recordTerm) {
      setRecentSearches(saveRecentSearch(recordTerm));
    }
    setOpen(false);
    navigate(path);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatItems.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length > 0) {
        setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = flatItems[activeIndex];
      if (picked) {
        navigateAndClose(picked.path, picked.recordQuery);
      } else if (trimmedQuery) {
        setRecentSearches(saveRecentSearch(trimmedQuery));
        setOpen(false);
        navigate(`/category/food?q=${encodeURIComponent(trimmedQuery)}`);
      }
    }
  };

  if (!open) return null;

  const trendingQueries = data?.trending_queries?.length ? data.trending_queries : DEFAULT_TRENDING;
  const didYouMean = data?.did_you_mean ?? [];
  const alternatives = data?.alternatives ?? [];
  const hasDirectResults =
    visibleOffers.length > 0 ||
    visiblePartners.length > 0 ||
    visibleCategories.length > 0 ||
    visibleCommands.length > 0;

  let flatCursor = 0;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[6vh] sm:pt-[10vh] px-3 sm:px-4 bg-slate-950/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Pencarian Cerdas dan Command Palette Gratoz"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl border border-slate-200 shadow-[0_28px_70px_-16px_rgba(15,23,42,0.4)] overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Search & Command Bar */}
        <div className="flex items-center gap-2.5 px-4 py-3.5 border-b border-slate-100 bg-white">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center shrink-0">
            <Search className="w-4 h-4 stroke-[2.3]" />
          </div>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Cari makan gratis, karaoke, mitra, atau ketik perintah cepat..."
            className="flex-1 min-w-0 text-sm sm:text-[15px] font-medium text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
              aria-label="Bersihkan kata kunci"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-600 transition cursor-pointer"
          >
            Esc
          </button>
        </div>

        {/* Filter Scope Chips (Tokopedia-style grouped tabs) */}
        <div className="flex items-center gap-1.5 px-4 py-2 bg-slate-50/80 border-b border-slate-100 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', 'Semua'],
              ['offers', `Penawaran${data?.offers?.length ? ` (${data.offers.length})` : ''}`],
              ['partners', `Mitra${data?.partners?.length ? ` (${data.partners.length})` : ''}`],
              ['categories', 'Kategori'],
              ['commands', 'Aksi Cepat'],
            ] as [FilterScope, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setScope(id);
                setActiveIndex(0);
              }}
              className={`px-3 py-1 rounded-full text-[11.5px] font-bold whitespace-nowrap transition cursor-pointer ${
                scope === id
                  ? 'bg-[#0B7A4B] text-white shadow-2xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Results / Empty Useful Content Body */}
        <div className="overflow-y-auto flex-1 p-3 sm:p-4 space-y-4">
          {/* Typo Correction Banner ("Mungkin maksud Anda") */}
          {trimmedQuery && didYouMean.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs">
              <span className="font-bold text-amber-800">Mungkin maksud Anda:</span>
              {didYouMean.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => setQuery(term)}
                  className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 text-[#0B7A4B] font-extrabold hover:bg-emerald-50 transition cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          )}

          {/* Useful Empty State when query is blank */}
          {!trimmedQuery && (
            <div className="space-y-4">
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between px-1 mb-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Pencarian Terakhir
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem(RECENT_SEARCHES_KEY);
                        setRecentSearches([]);
                      }}
                      className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                    >
                      Hapus Semua
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((term) => (
                      <div
                        key={term}
                        className="inline-flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-700 text-xs font-semibold transition"
                      >
                        <button
                          type="button"
                          onClick={() => setQuery(term)}
                          className="hover:text-[#0B7A4B] cursor-pointer"
                        >
                          {term}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRecentSearches(removeRecentSearch(term))}
                          aria-label={`Hapus ${term}`}
                          className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="px-1 mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-orange-500" />
                  Lagi Populer Dicari
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {trendingQueries.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="px-3 py-1.5 rounded-full bg-emerald-50/80 hover:bg-emerald-100 text-[#0B7A4B] border border-emerald-200/70 text-xs font-bold transition cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Loading Shimmer */}
          {loading && !data && (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="gratoz-skeleton h-14 rounded-2xl" />
              ))}
            </div>
          )}

          {/* Grouped Results: PENAWARAN */}
          {visibleOffers.length > 0 && (
            <div>
              <p className="px-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Ticket className="w-3.5 h-3.5 text-[#0B7A4B]" />
                {trimmedQuery ? 'Penawaran Gratis' : 'Rekomendasi Populer'}
              </p>
              <div className="space-y-1">
                {visibleOffers.map((offer) => {
                  const idx = flatCursor++;
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={offer.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateAndClose(`/offers/${offer.slug}`, offer.title)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition cursor-pointer ${
                        selected ? 'bg-emerald-50 ring-1 ring-emerald-300' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-11 h-11 rounded-xl bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
                        {offer.image_url ? (
                          <img
                            src={offer.image_url}
                            alt={offer.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Ticket className="w-5 h-5 text-emerald-600" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-extrabold text-slate-900 truncate">
                          {offer.title}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {offer.partner_name || 'Mitra Gratoz'}
                          {offer.city ? ` • ${offer.city}` : ''}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold shrink-0">
                        {offer.benefit_label || 'GRATIS'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grouped Results: MITRA */}
          {visiblePartners.length > 0 && (
            <div>
              <p className="px-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-emerald-600" />
                Mitra &amp; Gerai
              </p>
              <div className="space-y-1">
                {visiblePartners.map((partner) => {
                  const idx = flatCursor++;
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={partner.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateAndClose(`/mitra/${partner.slug}`, partner.name)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-left transition cursor-pointer ${
                        selected ? 'bg-emerald-50 ring-1 ring-emerald-300' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#0B7A4B] font-black flex items-center justify-center shrink-0 overflow-hidden">
                        {partner.logo_url ? (
                          <img
                            src={partner.logo_url}
                            alt={partner.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          partner.name.slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-extrabold text-slate-900 truncate">
                          {partner.name}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {partner.business_type || 'Mitra Resmi'}
                          {partner.city ? ` • ${partner.city}` : ''}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grouped Results: KATEGORI */}
          {visibleCategories.length > 0 && (
            <div>
              <p className="px-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <LayoutGrid className="w-3.5 h-3.5 text-violet-600" />
                Kategori
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {visibleCategories.map((cat) => {
                  const idx = flatCursor++;
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateAndClose(`/category/${cat.slug}`)}
                      className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl border text-left transition cursor-pointer ${
                        selected
                          ? 'bg-emerald-50 border-emerald-300'
                          : 'bg-white border-slate-100 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{cat.name}</p>
                        {cat.tagline && (
                          <p className="text-[10.5px] text-slate-500 truncate">{cat.tagline}</p>
                        )}
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grouped Results: COMMAND PALETTE QUICK ACTIONS */}
          {visibleCommands.length > 0 && (
            <div>
              <p className="px-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                <Command className="w-3.5 h-3.5 text-slate-500" />
                Perintah Cepat
              </p>
              <div className="space-y-1">
                {visibleCommands.map((cmd) => {
                  const idx = flatCursor++;
                  const selected = idx === activeIndex;
                  const Icon = cmd.icon;
                  return (
                    <button
                      key={cmd.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => navigateAndClose(cmd.path)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-2xl text-left transition cursor-pointer ${
                        selected ? 'bg-emerald-50 ring-1 ring-emerald-300' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="w-8 h-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[12.5px] font-bold text-slate-900 truncate">{cmd.title}</p>
                        <p className="text-[11px] text-slate-500 truncate">{cmd.subtitle}</p>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold shrink-0">
                        {cmd.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Helpful Zero-Result Fallback: Never show only "Tidak ditemukan" */}
          {trimmedQuery && !loading && !hasDirectResults && (
            <div className="space-y-3 py-2">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-center space-y-2">
                <p className="text-sm font-extrabold text-slate-800">
                  Belum ada hasil persis untuk &ldquo;{trimmedQuery}&rdquo;
                </p>
                <p className="text-xs text-slate-500">
                  Coba kata kunci populer di bawah atau jelajahi rekomendasi gratis yang masih tersedia.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                  {trendingQueries.slice(0, 4).map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="px-3 py-1 rounded-full bg-white border border-emerald-200 text-[#0B7A4B] text-[11px] font-bold hover:bg-emerald-50 transition cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              {alternatives.length > 0 && (
                <div>
                  <p className="px-1 mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                    Alternatif Penawaran Gratis Untuk Anda
                  </p>
                  <div className="space-y-1">
                    {alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => navigateAndClose(`/offers/${alt.slug}`, alt.title)}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-2xl hover:bg-emerald-50/70 text-left transition cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 overflow-hidden shrink-0 flex items-center justify-center">
                          {alt.image_url ? (
                            <img
                              src={alt.image_url}
                              alt={alt.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Ticket className="w-4 h-4 text-[#0B7A4B]" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-extrabold text-slate-900 truncate">{alt.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {alt.partner_name || 'Mitra Gratoz'}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                          {alt.benefit_label || 'GRATIS'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Keyboard Shortcuts Hint */}
        <div className="hidden sm:flex items-center justify-between px-4 py-2.5 border-t border-slate-100 bg-slate-50/90 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700">
                ↑↓
              </kbd>
              Pilih
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-white border border-slate-200 font-bold text-slate-700 inline-flex items-center gap-0.5">
                <CornerDownLeft className="w-3 h-3" /> Enter
              </kbd>
              Buka
            </span>
          </div>
          <span>Pintasan: {isMac ? '⌘K' : 'Ctrl+K'}</span>
        </div>
      </div>
    </div>
  );
}
