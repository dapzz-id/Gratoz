import { useEffect, useState } from 'react';
import { Heart } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { OfferCard } from '../components/OfferCard';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { Offer } from '../types/gratoz';

export function FavoritesPage() {
  const { user, isMobileView } = useAuth();
  const { showToast } = useToast();
  const [favorites, setFavorites] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiRequest<{ favorites: Offer[] }>('/favorites')
      .then((res) => setFavorites(res.favorites))
      .finally(() => setLoading(false));
  }, [user]);

  const handleToggleFavorite = async (offerId: number) => {
    try {
      const res = await apiRequest<{ is_favorited: boolean; message: string }>(
        `/favorites/${offerId}/toggle`,
        { method: 'POST' }
      );
      if (!res.is_favorited) {
        setFavorites((prev) => prev.filter((o) => o.id !== offerId));
      }
      showToast(res.message, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memperbarui favorit', 'error');
    }
  };

  if (!user) {
    return (
      <div className="gratoz-pop flex-1 flex flex-col items-center justify-center max-w-sm mx-auto w-full px-6 py-8 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
          <Heart className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-extrabold text-slate-900">Favorit Saya</h1>
        <p className="text-sm text-slate-500 leading-relaxed">Masuk dengan akun member untuk menyimpan penawaran FOOD & FUN favorit Anda.</p>
        <Link to="/login" className="gratoz-press inline-flex items-center justify-center px-6 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-sm font-bold shadow-sm">
          Masuk / Daftar
        </Link>
      </div>
    );
  }

  return (
    <div className={`max-w-7xl mx-auto w-full flex-1 flex flex-col ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div>
        <h1 className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900`}>Penawaran Favorit</h1>
        <p className="text-xs text-slate-500 mt-0.5">Kumpulan penawaran FOOD dan FUN yang Anda tandai.</p>
      </div>

      {loading ? (
        <div className="h-56 rounded-3xl bg-white border border-slate-100 animate-pulse" />
      ) : favorites.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-6">
          <div className="gratoz-pop w-full max-w-md bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3 shadow-xs">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mx-auto">
              <Heart className="w-7 h-7" />
            </div>
            <p className="font-bold text-slate-800">Belum ada penawaran favorit</p>
            <p className="text-xs text-slate-500 leading-relaxed">Tekan ikon hati pada penawaran FOOD atau FUN untuk menyimpannya di sini.</p>
            <Link to="/" className="gratoz-press inline-block px-5 py-2.5 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold">
              Jelajahi Penawaran
            </Link>
          </div>
        </div>
      ) : (
        <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {favorites.map((offer) => (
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
