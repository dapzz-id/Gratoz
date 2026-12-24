import { Heart, MapPin, Star, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';
import type { Offer } from '../types/gratoz';
import { formatDateId, getOfferFallbackSvg } from '../utils/format';

interface OfferCardProps {
  offer: Offer;
  layout?: 'grid' | 'row';
  onToggleFavorite?: (offerId: number) => void;
}

export function OfferCard({ offer, layout = 'grid', onToggleFavorite }: OfferCardProps) {
  const isFun = offer.category?.slug === 'fun';
  const branch = offer.primary_branch || offer.branches?.[0];
  const isBonus = offer.badge_text === 'BONUS' || offer.requires_purchase;
  const lowQuota = offer.quota_remaining > 0 && offer.quota_remaining <= 15;

  const badgeClasses = isBonus
    ? 'bg-amber-500 text-white'
    : 'bg-[#0B7A4B] text-white';

  if (layout === 'row') {
    return (
      <div className="gratoz-press bg-white rounded-2xl border border-slate-200/70 shadow-xs hover:shadow-md hover:border-emerald-200 transition p-3 flex gap-3 items-start group">
        <Link to={`/offers/${offer.slug}`} className="relative w-24 h-24 rounded-xl overflow-hidden shrink-0 bg-slate-100">
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="w-full h-full object-cover"
          />
          <span className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold tracking-wide shadow ${badgeClasses}`}>
            {offer.badge_text}
          </span>
        </Link>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1">
            <div className="flex flex-wrap items-center gap-1 min-w-0">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${isFun ? 'bg-violet-50 text-violet-700' : 'bg-emerald-50 text-[#0B7A4B]'}`}>
                {isFun ? <FunTicketsGlyph className="w-3 h-3" cutoutColor="#F5F3FF" /> : <FoodGlyph className="w-3 h-3" />}
                {offer.subcategory}
              </span>
              {lowQuota && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-600">
                  Sisa {offer.quota_remaining}
                </span>
              )}
            </div>
            {onToggleFavorite && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  onToggleFavorite(offer.id);
                }}
                aria-label="Simpan ke favorit"
                className="p-1 rounded-full hover:bg-slate-100 text-slate-400 cursor-pointer shrink-0"
              >
                <Heart className={`w-4 h-4 transition-transform ${offer.is_favorited ? 'gratoz-heart-pop fill-rose-500 text-rose-500' : ''}`} />
              </button>
            )}
          </div>

          <Link to={`/offers/${offer.slug}`} className="block group">
            <h3 className="font-bold text-slate-900 text-sm leading-snug group-hover:text-[#0B7A4B] truncate">
              {offer.title}
            </h3>
            <p className="text-xs text-slate-500 font-medium truncate">{offer.partner?.name}</p>
          </Link>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              {offer.partner?.rating?.toFixed(1)} ({offer.partner?.review_count})
            </span>
            {branch && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3 text-slate-400" />
                {branch.distance_km} km
              </span>
            )}
          </div>

          <div className="mt-2 pt-1.5 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-[#0B7A4B] inline-flex items-center gap-1 truncate">
              <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A4B] shrink-0" />
              <span className="truncate">{offer.benefit_label}</span>
            </span>
            <span className="text-[10px] text-slate-400 shrink-0">
              {offer.requires_purchase ? offer.min_purchase_label : 'Min. beli: Rp 0'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="gratoz-press bg-white rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col group">
      <Link to={`/offers/${offer.slug}`} className="relative h-44 bg-slate-100 overflow-hidden block">
        <img
          src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
          alt={offer.title}
          onError={(e) => {
            e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold tracking-wide shadow-sm ${badgeClasses}`}>
            {offer.badge_text}
          </span>
          <span className={`px-2.5 py-1 rounded-lg text-[11px] font-bold backdrop-blur-md ${isFun ? 'bg-violet-600/90 text-white' : 'bg-white/95 text-[#0B7A4B]'}`}>
            {offer.category?.name}
          </span>
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleFavorite(offer.id);
            }}
            aria-label="Simpan ke favorit"
            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow cursor-pointer"
          >
            <Heart className={`w-4 h-4 transition-transform ${offer.is_favorited ? 'gratoz-heart-pop fill-rose-500 text-rose-500' : 'text-slate-600'}`} />
          </button>
        )}

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-xs">
          <span className="font-semibold bg-black/45 px-2 py-0.5 rounded-md backdrop-blur-sm">
            {offer.subcategory}
          </span>
          <span className={`px-2 py-0.5 rounded-md font-bold ${lowQuota ? 'bg-rose-600' : 'bg-black/45 backdrop-blur-sm'}`}>
            Kuota: {offer.quota_remaining}/{offer.quota_total}
          </span>
        </div>
      </Link>

      <div className="p-4 flex-1 flex flex-col">
        <Link to={`/offers/${offer.slug}`} className="block">
          <h3 className="font-bold text-slate-900 text-base leading-snug group-hover:text-[#0B7A4B] line-clamp-1">
            {offer.title}
          </h3>
          <p className="text-xs text-slate-500 font-medium mt-0.5">{offer.partner?.name}</p>
        </Link>

        <div className="flex items-center gap-3 mt-2.5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1 font-semibold">
            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
            {offer.partner?.rating?.toFixed(1)}
            <span className="text-slate-400 font-normal">({offer.partner?.review_count})</span>
          </span>
          {branch && (
            <span className="inline-flex items-center gap-1 text-slate-500 truncate">
              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {branch.city} • {branch.distance_km} km
            </span>
          )}
        </div>

        <div className="mt-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-[#0B7A4B]">{offer.benefit_label}</span>
            <span className="text-[11px] font-semibold text-slate-500">
              {offer.reservation_mode !== 'none' ? 'Reservasi Slot' : 'Klaim Langsung'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500">
            {offer.requires_purchase ? offer.min_purchase_label : 'Tanpa wajib beli menu lain (Rp 0)'}
          </p>
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            s.d {formatDateId(offer.ends_at)}
          </span>
          <Link
            to={`/offers/${offer.slug}`}
            className="font-bold text-[#0B7A4B] hover:underline"
          >
            Lihat Detail →
          </Link>
        </div>
      </div>
    </div>
  );
}
