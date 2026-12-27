import { Calendar, ChevronRight, Clock, Heart, MapPin, Star, Ticket } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';
import type { Offer } from '../types/gratoz';
import { formatDateId, formatRupiah, getOfferFallbackSvg } from '../utils/format';

interface OfferCardProps {
  offer: Offer;
  layout?:
  | 'grid'
  | 'row'
  | 'carousel'
  | 'food_list'
  | 'member_card'
  | 'desktop_home'
  | 'desktop_food_list'
  | 'desktop_member_row';
  onToggleFavorite?: (offerId: number) => void;
}

function formatBadgeTitle(text: string): string {
  const upper = text.trim().toUpperCase();
  if (upper === 'GRATIS') return 'Gratis';
  if (upper === 'BONUS') return 'Bonus';
  if (upper === 'DISKON') return 'Diskon';
  if (upper === 'PAKET') return 'Paket';
  if (upper === 'UPGRADE') return 'Upgrade';
  return text;
}

export function OfferCard({ offer, layout = 'grid', onToggleFavorite }: OfferCardProps) {
  const isFun = offer.category?.slug === 'fun';
  const branch = offer.primary_branch || offer.branches?.[0];
  const isBonus = offer.badge_text === 'BONUS' || offer.requires_purchase;
  const lowQuota = offer.quota_remaining > 0 && offer.quota_remaining <= 15;

  const badgeClasses = isBonus
    ? 'bg-amber-500 text-white'
    : 'bg-[#0B7A4B] text-white';
  const originalPrice = offer.original_price ?? 0;
  const showStrikeFree = !offer.requires_purchase && originalPrice > 0;

  if (layout === 'member_card') {
    const shortPartnerLabel = (offer.partner?.name || 'GRATOZ')
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');
    const pct =
      offer.quota_total > 0
        ? Math.min(100, Math.max(0, Math.round((offer.quota_remaining / offer.quota_total) * 100)))
        : 0;
    const areaText = branch
      ? `${branch.district || branch.city} • ${branch.distance_km} km`
      : offer.partner?.name;

    return (
      <div className="gratoz-press bg-white rounded-2xl border border-slate-200/85 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col min-w-0 group">
        <Link to={`/offers/${offer.slug}`} className="relative h-[96px] bg-slate-100 overflow-hidden block">
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15 pointer-events-none" />

          <span
            className={`absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md text-[8.5px] font-extrabold tracking-wide uppercase shadow-xs ${isFun ? 'bg-violet-600 text-white' : 'bg-[#0B7A4B] text-white'
              }`}
          >
            {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
          </span>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite(offer.id);
              }}
              aria-label="Simpan ke favorit"
              className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/30 hover:bg-black/45 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 transition-transform ${offer.is_favorited
                  ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                  : 'text-white'
                  }`}
              />
            </button>
          )}

          {/* Bottom-left floating partner emblem */}
          <div className="absolute bottom-1.5 left-1.5 w-9 h-9 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
            {offer.partner?.logo_url ? (
              <img
                src={offer.partner.logo_url}
                alt={offer.partner.name}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <span
                className={`text-[7px] leading-[1.05] font-black text-center line-clamp-2 ${isFun ? 'text-violet-700' : 'text-[#8B4513]'
                  }`}
              >
                {shortPartnerLabel}
              </span>
            )}
          </div>
        </Link>

        <div className="p-2 flex-1 flex flex-col gap-1.5 min-w-0">
          <div className="flex items-start justify-between gap-1.5 min-w-0">
            <Link to={`/offers/${offer.slug}`} className="min-w-0 flex-1 space-y-0.5">
              <h3 className="font-extrabold text-slate-900 text-[11px] leading-tight group-hover:text-[#0B7A4B] truncate">
                {offer.title}
              </h3>
              <p className="flex items-center gap-0.5 text-[8.5px] text-slate-600 min-w-0">
                <MapPin className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
                <span className="truncate">{areaText}</span>
              </p>
              <p className="flex items-center gap-0.5 text-[8.5px] text-slate-500 min-w-0">
                <Calendar className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                <span className="truncate">s.d. {formatDateId(offer.ends_at)}</span>
              </p>
              {showStrikeFree && (
                <p className="flex items-baseline gap-1 pt-0.5">
                  <span className="text-[8.5px] text-slate-400 line-through font-semibold">
                    {formatRupiah(originalPrice)}
                  </span>
                  <span className="text-[10.5px] font-extrabold text-[#0B7A4B]">Rp 0</span>
                </p>
              )}
            </Link>

            <Link
              to={`/offers/${offer.slug}`}
              className={`shrink-0 px-1.5 py-1.5 rounded-lg text-[8.5px] font-extrabold leading-none text-white flex flex-col items-center justify-center gap-0.5 shadow-2xs transition ${isFun
                ? 'bg-violet-600 hover:bg-violet-700'
                : 'bg-[#044B2F] hover:bg-[#0B7A4B]'
                }`}
            >
              <Ticket className="w-3 h-3" />
              <span className="text-center leading-[1.05]">
                Ambil
                <br />
                Voucher
              </span>
            </Link>
          </div>

          {/* Quota Progress Bar */}
          <div className="mt-auto pt-1 border-t border-slate-100 space-y-1">
            <div className="flex items-center justify-between text-[8.5px] font-bold">
              <span className="text-slate-600 truncate">
                Sisa Kuota:{' '}
                <span className="text-[#0B7A4B] font-extrabold">{offer.quota_remaining}</span>
              </span>
              <span className="text-[#0B7A4B] font-extrabold shrink-0">{pct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#22C55E] transition-all duration-300"
                style={{ width: `${Math.max(pct > 0 ? 6 : 0, pct)}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (layout === 'desktop_member_row') {
    const unitLabel = isFun ? 'voucher' : 'porsi';
    const pct =
      offer.quota_total > 0
        ? Math.min(100, Math.max(0, Math.round((offer.quota_remaining / offer.quota_total) * 100)))
        : 0;
    const areaText = branch
      ? `${branch.district || branch.city} • ${branch.distance_km} km`
      : offer.partner?.name || 'Lokasi Mitra';
    const shortPartnerLabel = (offer.partner?.name || 'GRATOZ')
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');

    return (
      <div className="gratoz-press bg-white rounded-3xl border border-slate-200/85 shadow-[0_4px_16px_-8px_rgba(15,23,42,0.12)] hover:shadow-[0_10px_24px_-10px_rgba(15,23,42,0.18)] hover:border-emerald-200 transition p-3 flex items-stretch gap-3.5 group min-w-0">
        {/* Left Photo with Category Badge & Partner Logo */}
        <Link
          to={`/offers/${offer.slug}`}
          className="relative w-[198px] min-h-[126px] rounded-2xl overflow-hidden bg-slate-100 shrink-0 block"
        >
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <span
            className={`absolute top-2 left-2 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold uppercase tracking-wide text-white shadow-xs ${isFun ? 'bg-violet-700/95' : 'bg-[#065F3B]/95'
              }`}
          >
            {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
          </span>
          <div className="absolute bottom-2 left-2 w-[56px] rounded-xl bg-white/95 backdrop-blur-xs shadow-md border border-slate-100 p-1 flex flex-col items-center justify-center overflow-hidden">
            {offer.partner?.logo_url ? (
              <img
                src={offer.partner.logo_url}
                alt={offer.partner.name}
                className="w-8 h-8 object-contain rounded-lg"
              />
            ) : (
              <span
                className={`text-[8.5px] leading-[1.08] font-black text-center line-clamp-2 py-0.5 ${isFun ? 'text-violet-700' : 'text-[#7C3414]'
                  }`}
              >
                {shortPartnerLabel}
              </span>
            )}
          </div>
        </Link>

        {/* Right Details */}
        <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5 gap-2">
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <Link
                to={`/offers/${offer.slug}`}
                className="text-[17px] font-extrabold text-slate-900 leading-tight group-hover:text-[#0B7A4B] truncate"
              >
                {offer.title}
              </Link>
              {onToggleFavorite && (
                <button
                  type="button"
                  onClick={() => onToggleFavorite(offer.id)}
                  aria-label="Simpan ke favorit"
                  className="p-1 rounded-full hover:bg-rose-50 text-slate-700 hover:text-rose-500 transition cursor-pointer shrink-0 -mt-0.5"
                >
                  <Heart
                    className={`w-5 h-5 stroke-[2] ${offer.is_favorited
                      ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                      : ''
                      }`}
                  />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="space-y-1 min-w-0 text-[12px] text-slate-700">
                <p className="flex items-center gap-1.5 min-w-0">
                  <MapPin
                    className={`w-3.5 h-3.5 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'
                      }`}
                  />
                  <span className="truncate font-medium">{areaText}</span>
                </p>
                <p className="flex items-center gap-1.5 min-w-0 text-slate-600">
                  <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="truncate">s.d. {formatDateId(offer.ends_at)}</span>
                </p>
              </div>

              <Link
                to={`/offers/${offer.slug}`}
                className={`px-3.5 py-2 rounded-2xl text-white text-[11.5px] font-extrabold inline-flex items-center gap-1.5 shadow-sm shrink-0 transition leading-tight ${isFun
                  ? 'bg-gradient-to-b from-violet-600 to-violet-800 hover:from-violet-700 hover:to-violet-900'
                  : 'bg-gradient-to-b from-[#0E8352] to-[#065F3B] hover:from-[#0B7A4B] hover:to-[#044B2F]'
                  }`}
              >
                <Ticket className="w-4 h-4 shrink-0" />
                <span>
                  Ambil
                  <br />
                  Voucher
                </span>
              </Link>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11.5px]">
              <span className="text-slate-600 font-semibold">
                Sisa Kuota:{' '}
                <strong className={isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}>
                  {offer.quota_remaining} {unitLabel}
                </strong>
              </span>
              <span className={`font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'}`}>
                {pct}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${isFun
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500'
                  : 'bg-gradient-to-r from-[#0B7A4B] to-[#19B768]'
                  }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (layout === 'desktop_food_list') {
    const locationText = branch
      ? `${offer.partner?.name} – ${branch.district || branch.city}`
      : offer.partner?.name;
    const isDrink =
      /minum|kopi|teh|kafe|matcha|jus/i.test(offer.subcategory || '') ||
      /kopi|teh|matcha|jus|es /i.test(offer.title || '');

    return (
      <div
        className={`gratoz-press bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_24px_-12px_rgba(15,23,42,0.2)] transition overflow-hidden flex items-stretch min-h-[128px] group ${isFun ? 'hover:border-violet-200' : 'hover:border-emerald-200'
          }`}
      >
        <Link
          to={`/offers/${offer.slug}`}
          className="relative w-[196px] shrink-0 bg-slate-100 overflow-hidden block"
        >
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/15 pointer-events-none" />

          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold shadow-xs ${isBonus
              ? 'bg-amber-500 text-white'
              : isFun
                ? 'bg-gradient-to-b from-[#9333EA] to-[#6D28D9] text-white'
                : 'bg-gradient-to-b from-[#18AA67] to-[#0B7A4B] text-white'
              }`}
          >
            {formatBadgeTitle(offer.badge_text)}
          </span>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite(offer.id);
              }}
              aria-label="Simpan ke favorit"
              className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/28 hover:bg-black/45 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 transition-transform ${offer.is_favorited
                  ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                  : 'text-white'
                  }`}
              />
            </button>
          )}
        </Link>

        <Link
          to={`/offers/${offer.slug}`}
          className="flex-1 min-w-0 px-4 py-3 flex items-center gap-3"
        >
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-1.5 h-full">
            <div className="space-y-0.5 min-w-0">
              <h3
                className={`font-extrabold text-slate-900 text-[15.5px] leading-snug truncate ${isFun ? 'group-hover:text-violet-700' : 'group-hover:text-[#0B7A4B]'
                  }`}
              >
                {offer.title}
              </h3>
              <p className="flex items-center gap-1 text-[12px] text-slate-600 min-w-0">
                <MapPin
                  className={`w-3.5 h-3.5 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`}
                />
                <span className="truncate">{locationText}</span>
              </p>
              {showStrikeFree && (
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="text-[11px] font-semibold text-slate-400 line-through">
                    {formatRupiah(originalPrice)}
                  </span>
                  <span
                    className={`text-[13px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'
                      }`}
                  >
                    Rp 0
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-y-1.5 text-[11.5px] pt-1.5 border-t border-slate-100">
              <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium min-w-0 pr-2">
                {isFun ? (
                  <FunTicketsGlyph
                    className="w-3.5 h-3.5 shrink-0 text-violet-600"
                    cutoutColor="#FFFFFF"
                  />
                ) : (
                  <FoodGlyph
                    className={`w-3.5 h-3.5 shrink-0 ${isDrink ? 'text-teal-600' : 'text-[#0B7A4B]'}`}
                  />
                )}
                <span className="truncate">{offer.quota_total} kuota</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 font-bold min-w-0 pl-2.5 border-l border-slate-200/80 ${isFun ? 'text-violet-700' : 'text-[#065F3B]'
                  }`}
              >
                <span className="w-3 h-3 rounded-full bg-[#F5B700] ring-1 ring-amber-300 shrink-0" />
                <span className="truncate">Tersisa {offer.quota_remaining}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 min-w-0 pr-2">
                <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">s.d. {formatDateId(offer.ends_at)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-600 min-w-0 pl-2.5 border-l border-slate-200/80">
                <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">{offer.time_window_label || '10:00 - 21:00'}</span>
              </span>
            </div>
          </div>

          <ChevronRight
            className={`w-5 h-5 shrink-0 transition-transform group-hover:translate-x-0.5 ${isFun ? 'text-violet-500' : 'text-slate-600 group-hover:text-[#0B7A4B]'
              }`}
          />
        </Link>
      </div>
    );
  }

  if (layout === 'food_list') {
    const locationText = branch
      ? `${offer.partner?.name} - ${branch.district || branch.city}`
      : offer.partner?.name;
    const isDrink =
      /minum|kopi|teh|kafe|matcha|jus/i.test(offer.subcategory || '') ||
      /kopi|teh|matcha|jus|es /i.test(offer.title || '');

    return (
      <div
        className={`gratoz-press bg-white rounded-2xl border border-slate-200/85 shadow-xs hover:shadow-md transition overflow-hidden flex items-stretch min-h-[114px] group ${isFun ? 'hover:border-violet-200' : 'hover:border-emerald-200'
          }`}
      >
        {/* Full-height left photo locked to card content height (prevents portrait photos stretching card) */}
        <Link
          to={`/offers/${offer.slug}`}
          className="relative w-[132px] shrink-0 bg-slate-100 overflow-hidden block"
        >
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-black/15 pointer-events-none" />

          {/* Top-left Gratis / Bonus badge */}
          <span
            className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-extrabold shadow-xs ${isBonus
              ? 'bg-amber-500 text-white'
              : isFun
                ? 'bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white'
                : 'bg-[#0B7A4B] text-white'
              }`}
          >
            {formatBadgeTitle(offer.badge_text)}
          </span>

          {/* Top-right heart button */}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite(offer.id);
              }}
              aria-label="Simpan ke favorit"
              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/25 hover:bg-black/40 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 transition-transform ${offer.is_favorited
                  ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                  : 'text-white'
                  }`}
              />
            </button>
          )}
        </Link>

        {/* Right details matching Reference FOOD/FUN UI */}
        <Link
          to={`/offers/${offer.slug}`}
          className="flex-1 min-w-0 p-2.5 flex flex-col justify-between gap-1.5"
        >
          <div className="space-y-0.5 min-w-0">
            <h3
              className={`font-extrabold text-slate-900 text-[13px] leading-snug truncate ${isFun ? 'group-hover:text-violet-700' : 'group-hover:text-[#0B7A4B]'
                }`}
            >
              {offer.title}
            </h3>
            <p className="flex items-center gap-1 text-[10.5px] text-slate-600 min-w-0">
              <MapPin
                className={`w-3 h-3 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`}
              />
              <span className="truncate">{locationText}</span>
            </p>
            {showStrikeFree && (
              <div className="flex items-baseline gap-1.5 pt-0.5">
                <span className="text-[10.5px] font-semibold text-slate-400 line-through">
                  {formatRupiah(originalPrice)}
                </span>
                <span
                  className={`text-[12.5px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'
                    }`}
                >
                  Rp 0
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] pt-0.5 border-t border-slate-100">
            <span className="inline-flex items-center gap-1 text-slate-600 font-medium min-w-0">
              {isFun ? (
                <FunTicketsGlyph
                  className="w-3.5 h-3.5 shrink-0 text-violet-600"
                  cutoutColor="#FFFFFF"
                />
              ) : (
                <FoodGlyph
                  className={`w-3 h-3 shrink-0 ${isDrink ? 'text-teal-600' : 'text-[#0B7A4B]'}`}
                />
              )}
              <span className="truncate">{offer.quota_total} kuota</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 font-bold min-w-0 ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'
                }`}
            >
              <span className="w-2.5 h-2.5 rounded-full bg-[#F5B700] ring-1 ring-amber-300 shrink-0" />
              <span className="truncate">Tersisa {offer.quota_remaining}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500 min-w-0">
              <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">s.d. {formatDateId(offer.ends_at)}</span>
            </span>
            <span className="inline-flex items-center gap-1 text-slate-500 min-w-0">
              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="truncate">{offer.time_window_label || '10:00 - 21:00'}</span>
            </span>
          </div>
        </Link>
      </div>
    );
  }

  if (layout === 'desktop_home') {
    const shortPartnerLabel = (offer.partner?.name || 'GRATOZ')
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');
    const locationText = branch
      ? `${offer.partner?.name} – ${branch.district || branch.city}`
      : offer.partner?.name;

    return (
      <div className="gratoz-press bg-white rounded-2xl border border-slate-200/85 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.16)] hover:shadow-[0_14px_28px_-12px_rgba(15,23,42,0.22)] hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col min-w-0 group">
        <Link
          to={`/offers/${offer.slug}`}
          className="relative h-[142px] bg-slate-100 overflow-hidden block shrink-0"
        >
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />

          {/* Top-left category pill */}
          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase shadow-xs ${isFun ? 'bg-violet-600 text-white' : 'bg-[#0B7A4B] text-white'
              }`}
          >
            {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
          </span>

          {/* Top-right heart button */}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite(offer.id);
              }}
              aria-label="Simpan ke favorit"
              className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/28 hover:bg-black/45 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 transition-transform ${offer.is_favorited
                  ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                  : 'text-white'
                  }`}
              />
            </button>
          )}

          {/* Bottom-left white square partner emblem */}
          <div className="absolute bottom-2.5 left-2.5 w-11 h-11 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
            {offer.partner?.logo_url ? (
              <img
                src={offer.partner.logo_url}
                alt={offer.partner.name}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <span
                className={`text-[8.5px] leading-[1.05] font-black text-center line-clamp-2 ${isFun ? 'text-violet-700' : 'text-[#7C2D12]'
                  }`}
              >
                {shortPartnerLabel}
              </span>
            )}
          </div>

          {/* Bottom-right Gratis pill */}
          <span
            className={`absolute bottom-2.5 right-2.5 px-3.5 py-1 rounded-full text-[12px] font-extrabold shadow-md ring-1 ring-white/40 ${isBonus
              ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-white'
              : isFun
                ? 'bg-gradient-to-b from-[#9333EA] to-[#6D28D9] text-white'
                : 'bg-gradient-to-b from-[#18AA67] to-[#0B7A4B] text-white'
              }`}
          >
            {formatBadgeTitle(offer.badge_text)}
          </span>
        </Link>

        <Link to={`/offers/${offer.slug}`} className="p-3.5 flex-1 flex flex-col gap-1.5 min-w-0">
          <h3
            className={`font-extrabold text-slate-900 text-[14.5px] leading-snug truncate ${isFun ? 'group-hover:text-violet-700' : 'group-hover:text-[#0B7A4B]'
              }`}
          >
            {offer.title}
          </h3>
          <p className="flex items-center gap-1 text-[11.5px] text-slate-600 min-w-0">
            <MapPin
              className={`w-3.5 h-3.5 shrink-0 ${isFun ? 'text-violet-600' : 'text-[#0B7A4B]'}`}
            />
            <span className="truncate">{locationText}</span>
          </p>
          {showStrikeFree && (
            <div className="flex items-baseline gap-1.5">
              <span className="text-[11px] font-semibold text-slate-400 line-through">
                {formatRupiah(originalPrice)}
              </span>
              <span
                className={`text-[13px] font-extrabold ${isFun ? 'text-violet-700' : 'text-[#0B7A4B]'
                  }`}
              >
                Rp 0
              </span>
            </div>
          )}
          <div className="mt-auto pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1 font-semibold truncate min-w-0">
              {isFun ? (
                <FunTicketsGlyph
                  className="w-3.5 h-3.5 text-violet-600 shrink-0"
                  cutoutColor="#FFFFFF"
                />
              ) : (
                <FoodGlyph className="w-3.5 h-3.5 text-[#0B7A4B] shrink-0" />
              )}
              <span className="truncate">{offer.quota_total} kuota</span>
            </span>
            <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-slate-500">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              s.d. {formatDateId(offer.ends_at)}
            </span>
          </div>
        </Link>
      </div>
    );
  }

  if (layout === 'carousel') {
    const shortPartnerLabel = (offer.partner?.name || 'GRATOZ')
      .split(/\s+/)
      .slice(0, 2)
      .join(' ');
    const locationText = branch
      ? `${offer.partner?.name} - ${branch.district || branch.city}`
      : offer.partner?.name;

    return (
      <div className="gratoz-press w-[170px] shrink-0 snap-start bg-white rounded-2xl border border-slate-200/85 shadow-xs hover:shadow-md hover:border-emerald-200 transition overflow-hidden flex flex-col group">
        <Link to={`/offers/${offer.slug}`} className="relative h-[104px] bg-slate-100 overflow-hidden block">
          <img
            src={offer.image_url || getOfferFallbackSvg(offer.category?.slug, offer.title)}
            alt={offer.title}
            onError={(e) => {
              e.currentTarget.src = getOfferFallbackSvg(offer.category?.slug, offer.title);
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/15 pointer-events-none" />

          {/* Top-left category tag */}
          <span
            className={`absolute top-2 left-2 px-2 py-0.5 rounded-md text-[9px] font-extrabold tracking-wide uppercase shadow-xs ${isFun ? 'bg-violet-600 text-white' : 'bg-[#0B7A4B] text-white'
              }`}
          >
            {offer.category?.name || (isFun ? 'FUN' : 'FOOD')}
          </span>

          {/* Top-right favorite heart */}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onToggleFavorite(offer.id);
              }}
              aria-label="Simpan ke favorit"
              className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/25 hover:bg-black/40 backdrop-blur-[2px] flex items-center justify-center cursor-pointer"
            >
              <Heart
                className={`w-3.5 h-3.5 transition-transform ${offer.is_favorited
                  ? 'gratoz-heart-pop fill-rose-500 text-rose-500'
                  : 'text-white'
                  }`}
              />
            </button>
          )}

          {/* Bottom-left floating white partner emblem matching Image 1 */}
          <div className="absolute bottom-2 left-2 w-10 h-10 rounded-xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-1 overflow-hidden">
            {offer.partner?.logo_url ? (
              <img
                src={offer.partner.logo_url}
                alt={offer.partner.name}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <span
                className={`text-[7.5px] leading-[1.05] font-black text-center line-clamp-2 ${isFun ? 'text-violet-700' : 'text-[#8B4513]'
                  }`}
              >
                {shortPartnerLabel}
              </span>
            )}
          </div>

          {/* Bottom-right green Gratis pill matching Image 1 */}
          <span
            className={`absolute bottom-2 right-2 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shadow-md ring-1 ring-white/40 ${isBonus
              ? 'bg-gradient-to-b from-amber-400 to-amber-600 text-white'
              : 'bg-gradient-to-b from-[#18AA67] to-[#0B7A4B] text-white'
              }`}
          >
            {formatBadgeTitle(offer.badge_text)}
          </span>
        </Link>

        <Link to={`/offers/${offer.slug}`} className="p-2.5 flex-1 flex flex-col gap-1 min-w-0">
          <h3 className="font-extrabold text-slate-900 text-[12px] leading-tight group-hover:text-[#0B7A4B] truncate">
            {offer.title}
          </h3>
          <p className="flex items-center gap-1 text-[9.5px] text-slate-600 min-w-0">
            <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
            <span className="truncate">{locationText}</span>
          </p>
          {showStrikeFree && (
            <div className="flex items-baseline gap-1 pt-0.5">
              <span className="text-[9px] text-slate-400 line-through font-semibold">
                {formatRupiah(originalPrice)}
              </span>
              <span className="text-[11px] font-extrabold text-[#0B7A4B]">Rp 0</span>
            </div>
          )}
          <div className="mt-auto pt-1 flex items-center justify-between gap-1 text-[8.5px] text-slate-500">
            <span className="inline-flex items-center gap-0.5 font-semibold truncate min-w-0">
              {isFun ? (
                <FunTicketsGlyph className="w-2.5 h-2.5 text-violet-600 shrink-0" cutoutColor="#FFFFFF" />
              ) : (
                <FoodGlyph className="w-2.5 h-2.5 text-[#0B7A4B] shrink-0" />
              )}
              <span className="truncate">{offer.quota_total} kuota</span>
            </span>
            <span className="inline-flex items-center gap-0.5 whitespace-nowrap shrink-0">
              <Clock className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              s.d. {formatDateId(offer.ends_at)}
            </span>
          </div>
        </Link>
      </div>
    );
  }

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

          <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
            <div className="min-w-0">
              <span className="font-bold text-[#0B7A4B] inline-flex items-center gap-1 truncate max-w-full">
                <span className="w-1.5 h-1.5 rounded-full bg-[#0B7A4B] shrink-0" />
                <span className="truncate">{offer.benefit_label}</span>
              </span>
              {showStrikeFree ? (
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-[10.5px] font-semibold text-slate-400 line-through">
                    {formatRupiah(originalPrice)}
                  </span>
                  <span className="text-[12.5px] font-extrabold text-[#0B7A4B]">Rp 0</span>
                </div>
              ) : (
                <p className="text-[10px] text-slate-400 truncate">
                  {offer.requires_purchase ? offer.min_purchase_label : 'Tanpa syarat beli (Rp 0)'}
                </p>
              )}
            </div>
            <Link
              to={`/offers/${offer.slug}`}
              className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold shrink-0 shadow-2xs transition ${isFun
                ? 'bg-violet-600 hover:bg-violet-700 text-white'
                : 'bg-[#F5B700] hover:bg-[#D99B00] text-slate-950'
                }`}
            >
              Ambil
            </Link>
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
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-[#0B7A4B] truncate">{offer.benefit_label}</span>
            {showStrikeFree ? (
              <span className="inline-flex items-baseline gap-1.5 shrink-0">
                <span className="text-[11px] font-semibold text-slate-400 line-through">
                  {formatRupiah(originalPrice)}
                </span>
                <span className="text-xs font-extrabold text-[#0B7A4B]">Rp 0</span>
              </span>
            ) : (
              <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                {offer.reservation_mode !== 'none' ? 'Reservasi Slot' : 'Klaim Langsung'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            {offer.requires_purchase
              ? offer.min_purchase_label
              : `Tanpa wajib beli menu lain • ${offer.reservation_mode !== 'none' ? 'Reservasi Slot' : 'Klaim Langsung'}`}
          </p>
        </div>

        <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            s.d {formatDateId(offer.ends_at)}
          </span>
          <Link
            to={`/offers/${offer.slug}`}
            className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold shadow-xs transition ${isFun
              ? 'bg-violet-600 hover:bg-violet-700 text-white'
              : 'bg-[#F5B700] hover:bg-[#D99B00] text-slate-950'
              }`}
          >
            Ambil Voucher →
          </Link>
        </div>
      </div>
    </div>
  );
}
