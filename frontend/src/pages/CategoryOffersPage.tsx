import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpDown, Mic2, Search } from 'lucide-react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { CategoryIcon, FoodGlyph, SpaLotusGlyph, WahanaFerrisGlyph } from '../components/CategoryIcon';
import { CustomSelect } from '../components/CustomSelect';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer } from '../types/gratoz';

const SUBCATEGORIES: Record<string, string[]> = {
  food: ['Semua', 'Restoran', 'Kafe', 'Minuman'],
  fun: ['Semua', 'Karaoke', 'Biliar', 'Wahana', 'Spa & Relaksasi'],
};

function FunSubIcon({ name }: { name: string }) {
  if (name === 'Karaoke') {
    return (
      <span className="w-8 h-8 rounded-full bg-violet-100 text-violet-700 flex items-center justify-center shrink-0">
        <Mic2 className="w-4 h-4" />
      </span>
    );
  }
  if (name === 'Biliar') {
    return (
      <span className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-[11px] font-extrabold shrink-0">
        8
      </span>
    );
  }
  if (name === 'Wahana') {
    return (
      <span className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
        <WahanaFerrisGlyph className="w-4 h-4" />
      </span>
    );
  }
  return (
    <span className="w-8 h-8 rounded-full bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
      <SpaLotusGlyph className="w-4 h-4" />
    </span>
  );
}

export function CategoryOffersPage() {
  const { slug = 'food' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const { user, effectiveCity, userCoords, isRealtimeActive, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isFun = slug === 'fun';
  const [subcategory, setSubcategory] = useState('Semua');
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sort, setSort] = useState<'featured' | 'nearest' | 'popular' | 'newest'>(() =>
    isRealtimeActive ? 'nearest' : 'featured'
  );
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSubcategory('Semua');
  }, [slug]);

  useEffect(() => {
    if (isRealtimeActive) {
      setSort((prev) => (prev === 'featured' ? 'nearest' : prev));
    }
  }, [isRealtimeActive]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('category', slug);
        qs.set('city', effectiveCity);
        qs.set('sort', sort);
        if (userCoords) {
          qs.set('lat', String(userCoords.lat));
          qs.set('lng', String(userCoords.lng));
        }
        if (subcategory !== 'Semua') qs.set('subcategory', subcategory);
        if (search.trim()) qs.set('search', search.trim());

        const res = await apiRequest<{ offers: Offer[] }>(`/offers?${qs.toString()}`);
        if (active) setOffers(res.offers);
      } catch {
        // ignore
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [slug, subcategory, effectiveCity, search, sort, userCoords]);

  const handleToggleFavorite = async (offerId: number) => {
    if (!user) {
      showToast('Masuk terlebih dahulu untuk menyimpan favorit.', 'info');
      return;
    }
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      setOffers((prev) =>
        prev.map((o) => (o.id === offerId ? { ...o, is_favorited: res.is_favorited } : o))
      );
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  if (slug !== 'food' && slug !== 'fun') {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <h1 className="text-xl font-extrabold text-slate-900">Kategori Segera Hadir</h1>
        <p className="text-sm text-slate-500 leading-relaxed">
          Saat ini kategori yang aktif adalah GRATOZ FOOD dan GRATOZ FUN.
        </p>
        <Link to="/categories" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Kembali ke Kategori
        </Link>
      </div>
    );
  }

  const chips = SUBCATEGORIES[slug] || ['Semua'];

  return (
    <div className={`max-w-7xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-5 space-y-5'}`}>
      {/* Header Banner */}
      <div
        className={`text-white shadow-md flex ${isMobileView ? 'rounded-2xl p-4 flex-col gap-3.5' : 'rounded-3xl p-6 flex-row items-center justify-between gap-4'} ${
          isFun
            ? 'bg-gradient-to-r from-[#3B0764] via-[#6D28D9] to-[#7C3AED]'
            : 'bg-gradient-to-r from-[#064E32] via-[#0B7A4B] to-[#13965E]'
        }`}
      >
        <div className="space-y-1.5">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/80 hover:text-white">
            <ArrowLeft className="w-4 h-4" />
            Beranda
          </Link>
          <div className="flex items-center gap-3">
            <CategoryIcon slug={slug} size={40} />
            <div>
              <h1 className={`${isMobileView ? 'text-xl' : 'text-3xl'} font-extrabold`}>GRATOZ {slug.toUpperCase()}</h1>
              <p className="text-xs text-white/85">
                {isFun
                  ? 'Nonton, nyanyi, main biliar, hingga wahana gratis.'
                  : 'Nikmati beragam menu makanan & minuman gratis lintas gerai.'}
              </p>
            </div>
          </div>
        </div>

        {/* Highlight Chips matching Image 2 Screen 10 */}
        {isFun && (
          <div className={isMobileView ? 'grid grid-cols-2 gap-2' : 'flex flex-wrap gap-2'}>
            {['Karaoke', 'Biliar', 'Wahana', 'Spa & Relaksasi'].map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setSubcategory(item)}
                className="px-2.5 py-1.5 rounded-xl bg-white text-slate-800 hover:bg-violet-50 text-[11px] font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <FunSubIcon name={item} />
                <span className="truncate">{item}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className={`flex ${isMobileView ? 'flex-col gap-2.5' : 'flex-row items-center justify-between gap-3'}`}>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {chips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setSubcategory(chip)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                subcategory === chip
                  ? isFun
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'bg-[#0B7A4B] text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {chip}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Cari di ${slug.toUpperCase()}...`}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <CustomSelect
            value={sort}
            onChange={(val) => setSort(val as 'featured' | 'nearest' | 'popular' | 'newest')}
            ariaLabel="Urutkan penawaran"
            align="right"
            size="sm"
            className="w-40 shrink-0"
            icon={<ArrowUpDown className="w-3.5 h-3.5" />}
            options={[
              { value: 'nearest', label: 'Terdekat (GPS)' },
              { value: 'featured', label: 'Unggulan' },
              { value: 'popular', label: 'Terpopuler' },
              { value: 'newest', label: 'Terbaru' },
            ]}
          />
        </div>
      </div>

      {/* Offers Grid / List */}
      {loading ? (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-52 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          ))}
        </div>
      ) : offers.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-2.5 shadow-xs">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <FoodGlyph className="w-6 h-6" />
            </div>
            <p className="font-bold text-slate-800">Penawaran tidak ditemukan</p>
            <p className="text-xs text-slate-500">Coba ubah filter subkategori atau kata kunci pencarian.</p>
          </div>
        </div>
      ) : (
        <div key={`${slug}-${subcategory}-${sort}`} className={`gratoz-page-enter grid gap-3.5 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {offers.map((offer) => (
            <OfferCard
              key={offer.id}
              offer={offer}
              layout={isMobileView ? 'row' : 'grid'}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
}
