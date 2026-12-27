import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Calendar, Clock, Heart, MapPin, Star, Ticket } from 'lucide-react-native';
import type { Offer } from '../types/gratoz';
import { COLORS, SHADOWS } from '../theme';
import {
  formatBadgeTitle,
  formatDateId,
  formatRupiah,
  resolveImageSource,
} from '../utils/format';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

interface OfferCardProps {
  offer: Offer;
  layout?: 'grid' | 'row' | 'carousel' | 'food_list' | 'member_card';
  onPress: (offer: Offer) => void;
  onToggleFavorite?: (offerId: number) => void;
}

export function OfferCard({
  offer,
  layout = 'grid',
  onPress,
  onToggleFavorite,
}: OfferCardProps) {
  const isFun = offer.category?.slug === 'fun';
  const branch = offer.primary_branch || offer.branches?.[0];
  const isBonus = offer.badge_text === 'BONUS' || offer.requires_purchase;
  const lowQuota = offer.quota_remaining > 0 && offer.quota_remaining <= 15;
  const originalPrice = offer.original_price ?? 0;
  const showStrikeFree = !offer.requires_purchase && originalPrice > 0;
  const shortPartnerLabel = (offer.partner?.name || 'GRATOZ')
    .split(/\s+/)
    .slice(0, 2)
    .join(' ');
  const pct =
    offer.quota_total > 0
      ? Math.min(100, Math.max(0, Math.round((offer.quota_remaining / offer.quota_total) * 100)))
      : 0;
  const imageSrc = resolveImageSource(offer.image_url, offer.category?.slug);

  if (layout === 'member_card') {
    const areaText = branch
      ? `${branch.district || branch.city} • ${branch.distance_km} km`
      : offer.partner?.name;

    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(offer)}
        style={styles.memberCard}
      >
        <View style={styles.memberImageWrap}>
          <Image source={imageSrc} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <LinearGradient
            colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.32)']}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.memberCatBadge,
              { backgroundColor: isFun ? COLORS.violet600 : COLORS.green },
            ]}
          >
            <Text style={styles.memberCatBadgeText}>
              {(offer.category?.name || (isFun ? 'FUN' : 'FOOD')).toUpperCase()}
            </Text>
          </View>
          {onToggleFavorite && (
            <TouchableOpacity
              onPress={() => onToggleFavorite(offer.id)}
              style={styles.favBtnSmall}
              hitSlop={6}
            >
              <Heart
                size={13}
                color={offer.is_favorited ? COLORS.rose500 : '#FFFFFF'}
                fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
              />
            </TouchableOpacity>
          )}
          <View style={styles.partnerEmblem}>
            {offer.partner?.logo_url ? (
              <Image
                source={resolveImageSource(offer.partner.logo_url)}
                style={styles.partnerLogoImg}
                resizeMode="contain"
              />
            ) : (
              <Text
                numberOfLines={2}
                style={[
                  styles.partnerEmblemText,
                  { color: isFun ? COLORS.violet700 : '#8B4513' },
                ]}
              >
                {shortPartnerLabel}
              </Text>
            )}
          </View>
        </View>

        <View style={styles.memberBody}>
          <View style={styles.memberTopRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text numberOfLines={1} style={styles.memberTitle}>
                {offer.title}
              </Text>
              <View style={styles.inlineRow}>
                <MapPin size={10} color={COLORS.green} />
                <Text numberOfLines={1} style={styles.memberMeta}>
                  {areaText}
                </Text>
              </View>
              <View style={styles.inlineRow}>
                <Calendar size={10} color={COLORS.slate400} />
                <Text numberOfLines={1} style={styles.memberMetaMuted}>
                  s.d. {formatDateId(offer.ends_at)}
                </Text>
              </View>
              {showStrikeFree && (
                <View style={styles.priceRow}>
                  <Text style={styles.strikeSmall}>{formatRupiah(originalPrice)}</Text>
                  <Text style={styles.freeSmall}>Rp 0</Text>
                </View>
              )}
            </View>
            <View
              style={[
                styles.memberCta,
                { backgroundColor: isFun ? COLORS.violet600 : COLORS.forest },
              ]}
            >
              <Ticket size={12} color="#FFFFFF" />
              <Text style={styles.memberCtaText}>{'Ambil\nVoucher'}</Text>
            </View>
          </View>

          <View style={styles.quotaWrap}>
            <View style={styles.quotaLabelRow}>
              <Text style={styles.quotaLabel}>
                Sisa Kuota:{' '}
                <Text style={styles.quotaBold}>{offer.quota_remaining}</Text>
              </Text>
              <Text style={styles.quotaBold}>{pct}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <LinearGradient
                colors={[COLORS.green, '#22C55E']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[
                  styles.progressFill,
                  { width: `${Math.max(pct > 0 ? 6 : 0, pct)}%` },
                ]}
              />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (layout === 'carousel') {
    const locationText = branch
      ? `${offer.partner?.name} - ${branch.district || branch.city}`
      : offer.partner?.name;

    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(offer)}
        style={styles.carouselCard}
      >
        <View style={styles.carouselImageWrap}>
          <Image source={imageSrc} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <LinearGradient
            colors={['rgba(0,0,0,0.18)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.36)']}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.memberCatBadge,
              { backgroundColor: isFun ? COLORS.violet600 : COLORS.green },
            ]}
          >
            <Text style={styles.memberCatBadgeText}>
              {(offer.category?.name || (isFun ? 'FUN' : 'FOOD')).toUpperCase()}
            </Text>
          </View>
          {onToggleFavorite && (
            <TouchableOpacity
              onPress={() => onToggleFavorite(offer.id)}
              style={styles.favBtnSmall}
              hitSlop={6}
            >
              <Heart
                size={13}
                color={offer.is_favorited ? COLORS.rose500 : '#FFFFFF'}
                fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
              />
            </TouchableOpacity>
          )}
          <View style={styles.partnerEmblem}>
            {offer.partner?.logo_url ? (
              <Image
                source={resolveImageSource(offer.partner.logo_url)}
                style={styles.partnerLogoImg}
                resizeMode="contain"
              />
            ) : (
              <Text
                numberOfLines={2}
                style={[
                  styles.partnerEmblemText,
                  { color: isFun ? COLORS.violet700 : '#8B4513' },
                ]}
              >
                {shortPartnerLabel}
              </Text>
            )}
          </View>
          <LinearGradient
            colors={isBonus ? [COLORS.amber400, COLORS.amber600] : ['#18AA67', COLORS.green]}
            style={styles.pillBadge}
          >
            <Text style={styles.pillBadgeText}>{formatBadgeTitle(offer.badge_text)}</Text>
          </LinearGradient>
        </View>
        <View style={styles.carouselBody}>
          <Text numberOfLines={1} style={styles.carouselTitle}>
            {offer.title}
          </Text>
          <View style={styles.inlineRow}>
            <MapPin size={10} color={COLORS.green} />
            <Text numberOfLines={1} style={styles.memberMeta}>
              {locationText}
            </Text>
          </View>
          {showStrikeFree && (
            <View style={styles.priceRow}>
              <Text style={styles.strikeSmall}>{formatRupiah(originalPrice)}</Text>
              <Text style={styles.freeSmall}>Rp 0</Text>
            </View>
          )}
          <View style={styles.carouselFooter}>
            <View style={[styles.inlineRow, { flex: 1 }]}>
              {isFun ? (
                <FunTicketsGlyph size={11} color={COLORS.violet600} />
              ) : (
                <FoodGlyph size={11} color={COLORS.green} />
              )}
              <Text numberOfLines={1} style={styles.footerTextBold}>
                {offer.quota_total} kuota
              </Text>
            </View>
            <View style={styles.inlineRow}>
              <Clock size={10} color={COLORS.slate400} />
              <Text style={styles.footerText}>s.d. {formatDateId(offer.ends_at)}</Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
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
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(offer)}
        style={styles.foodListCard}
      >
        <View style={styles.foodListImageWrap}>
          <Image
            source={imageSrc}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.14)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.2)']}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={
              isBonus
                ? [COLORS.amber500, COLORS.amber600]
                : isFun
                ? ['#7C3AED', '#6D28D9']
                : [COLORS.green, COLORS.green]
            }
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.topLeftBadge}
          >
            <Text style={styles.topLeftBadgeText}>{formatBadgeTitle(offer.badge_text)}</Text>
          </LinearGradient>
          {onToggleFavorite && (
            <TouchableOpacity
              onPress={() => onToggleFavorite(offer.id)}
              style={styles.favBtnSmall}
              hitSlop={6}
            >
              <Heart
                size={13}
                color={offer.is_favorited ? COLORS.rose500 : '#FFFFFF'}
                fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
              />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.foodListBody}>
          <View style={{ gap: 3 }}>
            <Text numberOfLines={1} style={styles.foodListTitle}>
              {offer.title}
            </Text>
            <View style={styles.inlineRow}>
              <MapPin size={11} color={isFun ? COLORS.violet600 : COLORS.green} />
              <Text numberOfLines={1} style={styles.foodListLoc}>
                {locationText}
              </Text>
            </View>
            {showStrikeFree && (
              <View style={styles.priceRow}>
                <Text style={styles.strikeMd}>{formatRupiah(originalPrice)}</Text>
                <Text
                  style={[
                    styles.freeMd,
                    { color: isFun ? COLORS.violet700 : COLORS.green },
                  ]}
                >
                  Rp 0
                </Text>
              </View>
            )}
          </View>
          <View style={styles.foodListGrid}>
            <View style={styles.foodListMetaItem}>
              {isFun ? (
                <FunTicketsGlyph
                  size={12}
                  color={COLORS.violet600}
                  cutoutColor="#FFFFFF"
                />
              ) : (
                <FoodGlyph
                  size={11}
                  color={isDrink ? COLORS.teal600 : COLORS.green}
                />
              )}
              <Text numberOfLines={1} style={styles.metaText}>
                {offer.quota_total} kuota
              </Text>
            </View>
            <View style={styles.foodListMetaItem}>
              <View style={styles.goldDot} />
              <Text
                numberOfLines={1}
                style={[
                  styles.metaTextGreen,
                  isFun && { color: COLORS.violet700 },
                ]}
              >
                Tersisa {offer.quota_remaining}
              </Text>
            </View>
            <View style={styles.foodListMetaItem}>
              <Calendar size={11} color={COLORS.slate400} />
              <Text numberOfLines={1} style={styles.metaTextMuted}>
                s.d. {formatDateId(offer.ends_at)}
              </Text>
            </View>
            <View style={styles.foodListMetaItem}>
              <Clock size={11} color={COLORS.slate400} />
              <Text numberOfLines={1} style={styles.metaTextMuted}>
                {offer.time_window_label || '10:00 - 21:00'}
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  if (layout === 'row') {
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(offer)}
        style={styles.rowCard}
      >
        <View style={styles.rowImageWrap}>
          <Image source={imageSrc} style={styles.fillImage} resizeMode="cover" />
          <View
            style={[
              styles.rowBadge,
              { backgroundColor: isBonus ? COLORS.amber500 : COLORS.green },
            ]}
          >
            <Text style={styles.rowBadgeText}>{offer.badge_text}</Text>
          </View>
        </View>
        <View style={styles.rowBody}>
          <View style={styles.rowTopMeta}>
            <View
              style={[
                styles.subcatChip,
                { backgroundColor: isFun ? COLORS.violet50 : COLORS.emerald50 },
              ]}
            >
              {isFun ? (
                <FunTicketsGlyph size={11} color={COLORS.violet700} />
              ) : (
                <FoodGlyph size={11} color={COLORS.green} />
              )}
              <Text
                style={[
                  styles.subcatText,
                  { color: isFun ? COLORS.violet700 : COLORS.green },
                ]}
              >
                {offer.subcategory}
              </Text>
            </View>
            {lowQuota && (
              <View style={styles.lowQuotaChip}>
                <Text style={styles.lowQuotaText}>Sisa {offer.quota_remaining}</Text>
              </View>
            )}
            {onToggleFavorite && (
              <TouchableOpacity
                onPress={() => onToggleFavorite(offer.id)}
                style={{ marginLeft: 'auto' }}
                hitSlop={8}
              >
                <Heart
                  size={16}
                  color={offer.is_favorited ? COLORS.rose500 : COLORS.slate400}
                  fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
                />
              </TouchableOpacity>
            )}
          </View>
          <Text numberOfLines={1} style={styles.rowTitle}>
            {offer.title}
          </Text>
          <Text numberOfLines={1} style={styles.rowPartner}>
            {offer.partner?.name}
          </Text>
          <View style={styles.rowRating}>
            <Star size={12} color={COLORS.amber400} fill={COLORS.amber400} />
            <Text style={styles.ratingText}>
              {offer.partner?.rating?.toFixed(1) || '4.8'} ({offer.partner?.review_count || 0})
            </Text>
            {branch && (
              <View style={[styles.inlineRow, { marginLeft: 8 }]}>
                <MapPin size={11} color={COLORS.slate400} />
                <Text style={styles.metaTextMuted}>{branch.distance_km} km</Text>
              </View>
            )}
          </View>
          <View style={styles.rowFooter}>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.benefitLabel}>
                {offer.benefit_label}
              </Text>
              {showStrikeFree ? (
                <View style={styles.priceRow}>
                  <Text style={styles.strikeMd}>{formatRupiah(originalPrice)}</Text>
                  <Text style={styles.freeMd}>Rp 0</Text>
                </View>
              ) : (
                <Text numberOfLines={1} style={styles.metaTextMuted}>
                  {offer.requires_purchase ? offer.min_purchase_label : 'Tanpa syarat beli (Rp 0)'}
                </Text>
              )}
            </View>
            <View
              style={[
                styles.takeBtn,
                { backgroundColor: isFun ? COLORS.violet600 : COLORS.gold },
              ]}
            >
              <Text
                style={[
                  styles.takeBtnText,
                  { color: isFun ? '#FFFFFF' : COLORS.slate950 },
                ]}
              >
                Ambil
              </Text>
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  }

  // Default: 'grid'
  return (
    <TouchableOpacity
      activeOpacity={0.92}
      onPress={() => onPress(offer)}
      style={styles.gridCard}
    >
      <View style={styles.gridImageWrap}>
        <Image source={imageSrc} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)']}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.gridTopBadges}>
          <View
            style={[
              styles.gridBadge,
              { backgroundColor: isBonus ? COLORS.amber500 : COLORS.green },
            ]}
          >
            <Text style={styles.gridBadgeText}>{offer.badge_text}</Text>
          </View>
          <View
            style={[
              styles.gridBadge,
              { backgroundColor: isFun ? 'rgba(124,58,237,0.92)' : 'rgba(255,255,255,0.95)' },
            ]}
          >
            <Text
              style={[
                styles.gridBadgeText,
                { color: isFun ? '#FFFFFF' : COLORS.green },
              ]}
            >
              {offer.category?.name}
            </Text>
          </View>
        </View>
        {onToggleFavorite && (
          <TouchableOpacity
            onPress={() => onToggleFavorite(offer.id)}
            style={styles.favBtnWhite}
            hitSlop={6}
          >
            <Heart
              size={15}
              color={offer.is_favorited ? COLORS.rose500 : COLORS.slate600}
              fill={offer.is_favorited ? COLORS.rose500 : 'transparent'}
            />
          </TouchableOpacity>
        )}
        <View style={styles.gridBottomOverlay}>
          <View style={styles.overlayChip}>
            <Text style={styles.overlayChipText}>{offer.subcategory}</Text>
          </View>
          <View
            style={[
              styles.overlayChip,
              { backgroundColor: lowQuota ? COLORS.rose600 : 'rgba(0,0,0,0.5)' },
            ]}
          >
            <Text style={styles.overlayChipText}>
              Kuota: {offer.quota_remaining}/{offer.quota_total}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.gridBody}>
        <Text numberOfLines={1} style={styles.gridTitle}>
          {offer.title}
        </Text>
        <Text numberOfLines={1} style={styles.gridPartner}>
          {offer.partner?.name}
        </Text>
        <View style={[styles.inlineRow, { gap: 10, marginTop: 6 }]}>
          <View style={styles.inlineRow}>
            <Star size={12} color={COLORS.amber400} fill={COLORS.amber400} />
            <Text style={styles.ratingText}>
              {offer.partner?.rating?.toFixed(1) || '4.8'}{' '}
              <Text style={{ color: COLORS.slate400, fontWeight: '400' }}>
                ({offer.partner?.review_count || 0})
              </Text>
            </Text>
          </View>
          {branch && (
            <View style={[styles.inlineRow, { flex: 1 }]}>
              <MapPin size={12} color={COLORS.slate400} />
              <Text numberOfLines={1} style={styles.metaTextMuted}>
                {branch.city} • {branch.distance_km} km
              </Text>
            </View>
          )}
        </View>

        <View style={styles.benefitBox}>
          <View style={styles.benefitTopRow}>
            <Text numberOfLines={1} style={styles.benefitLabel}>
              {offer.benefit_label}
            </Text>
            {showStrikeFree ? (
              <View style={styles.priceRow}>
                <Text style={styles.strikeMd}>{formatRupiah(originalPrice)}</Text>
                <Text style={styles.freeMd}>Rp 0</Text>
              </View>
            ) : (
              <Text style={styles.benefitMode}>
                {offer.reservation_mode !== 'none' ? 'Reservasi Slot' : 'Klaim Langsung'}
              </Text>
            )}
          </View>
          <Text style={styles.benefitHint}>
            {offer.requires_purchase
              ? offer.min_purchase_label
              : `Tanpa wajib beli menu lain • ${
                  offer.reservation_mode !== 'none' ? 'Reservasi Slot' : 'Klaim Langsung'
                }`}
          </Text>
        </View>

        <View style={styles.gridFooter}>
          <View style={styles.inlineRow}>
            <Clock size={12} color={COLORS.slate400} />
            <Text style={styles.metaTextMuted}>s.d {formatDateId(offer.ends_at)}</Text>
          </View>
          <View
            style={[
              styles.takeBtnLg,
              { backgroundColor: isFun ? COLORS.violet600 : COLORS.gold },
            ]}
          >
            <Text
              style={[
                styles.takeBtnText,
                { color: isFun ? '#FFFFFF' : COLORS.slate950 },
              ]}
            >
              Ambil Voucher →
            </Text>
          </View>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  fillImage: { width: '100%', height: '100%' },
  inlineRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, marginTop: 1 },
  strikeSmall: {
    fontSize: 9,
    color: COLORS.slate400,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  freeSmall: { fontSize: 11, fontWeight: '800', color: COLORS.green },
  strikeMd: {
    fontSize: 10.5,
    color: COLORS.slate400,
    textDecorationLine: 'line-through',
    fontWeight: '600',
  },
  freeMd: { fontSize: 12.5, fontWeight: '800', color: COLORS.green },

  // Member card (2-column compact home card)
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    overflow: 'hidden',
    ...SHADOWS.xs,
  },
  memberImageWrap: {
    width: '100%',
    height: 96,
    backgroundColor: COLORS.slate100,
    position: 'relative',
    overflow: 'hidden',
  },
  memberCatBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  memberCatBadgeText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '800', letterSpacing: 0.4 },
  favBtnSmall: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerEmblem: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
    ...SHADOWS.sm,
  },
  partnerLogoImg: { width: '100%', height: '100%', borderRadius: 6 },
  partnerEmblemText: { fontSize: 6.5, fontWeight: '900', textAlign: 'center', lineHeight: 8 },
  memberBody: { padding: 8, gap: 6 },
  memberTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  memberTitle: { fontSize: 11, fontWeight: '800', color: COLORS.slate900 },
  memberMeta: { fontSize: 9, color: COLORS.slate600, flex: 1 },
  memberMetaMuted: { fontSize: 9, color: COLORS.slate500, flex: 1 },
  memberCta: {
    paddingHorizontal: 6,
    paddingVertical: 6,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  memberCtaText: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 9.5,
  },
  quotaWrap: { paddingTop: 5, borderTopWidth: 1, borderTopColor: COLORS.slate100, gap: 3 },
  quotaLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quotaLabel: { fontSize: 8.5, fontWeight: '700', color: COLORS.slate600 },
  quotaBold: { fontSize: 8.5, fontWeight: '800', color: COLORS.green },
  progressTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: COLORS.slate200,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 99 },

  // Carousel card
  carouselCard: {
    width: 172,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    overflow: 'hidden',
    ...SHADOWS.xs,
  },
  carouselImageWrap: {
    width: '100%',
    height: 104,
    backgroundColor: COLORS.slate100,
    position: 'relative',
    overflow: 'hidden',
  },
  pillBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.45)',
  },
  pillBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  carouselBody: { padding: 10, gap: 4 },
  carouselTitle: { fontSize: 12, fontWeight: '800', color: COLORS.slate900 },
  carouselFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 4,
  },
  footerTextBold: { fontSize: 9, fontWeight: '700', color: COLORS.slate600, flex: 1 },
  footerText: { fontSize: 9, color: COLORS.slate500 },

  // Food list horizontal card
  foodListCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.9)',
    overflow: 'hidden',
    ...SHADOWS.xs,
  },
  foodListImageWrap: {
    width: 132,
    minHeight: 114,
    backgroundColor: COLORS.slate100,
    position: 'relative',
    overflow: 'hidden',
  },
  topLeftBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  topLeftBadgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  foodListBody: { flex: 1, padding: 10, justifyContent: 'space-between', gap: 6 },
  foodListTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  foodListLoc: { fontSize: 10.5, color: COLORS.slate600, flex: 1 },
  foodListGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    rowGap: 4,
  },
  foodListMetaItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 9.5, fontWeight: '600', color: COLORS.slate600, flex: 1 },
  metaTextGreen: { fontSize: 9.5, fontWeight: '700', color: COLORS.green, flex: 1 },
  metaTextMuted: { fontSize: 10, color: COLORS.slate500 },
  goldDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: COLORS.gold },

  // Row card
  rowCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.8)',
    padding: 12,
    gap: 12,
    ...SHADOWS.xs,
  },
  rowImageWrap: {
    width: 92,
    height: 92,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.slate100,
  },
  rowBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  rowBadgeText: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '800' },
  rowBody: { flex: 1, gap: 2 },
  rowTopMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
  subcatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  subcatText: { fontSize: 9.5, fontWeight: '700' },
  lowQuotaChip: {
    backgroundColor: COLORS.rose50,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 99,
  },
  lowQuotaText: { fontSize: 9.5, fontWeight: '700', color: COLORS.rose600 },
  rowTitle: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  rowPartner: { fontSize: 11.5, fontWeight: '500', color: COLORS.slate500 },
  rowRating: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  ratingText: { fontSize: 11, fontWeight: '700', color: COLORS.slate700 },
  rowFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
    gap: 8,
  },
  benefitLabel: { fontSize: 11.5, fontWeight: '700', color: COLORS.green, flexShrink: 1 },
  takeBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 99 },
  takeBtnLg: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 99 },
  takeBtnText: { fontSize: 11, fontWeight: '800' },

  // Grid card
  gridCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(226,232,240,0.85)',
    overflow: 'hidden',
    ...SHADOWS.sm,
  },
  gridImageWrap: {
    width: '100%',
    height: 172,
    backgroundColor: COLORS.slate100,
    position: 'relative',
    overflow: 'hidden',
  },
  gridTopBadges: { position: 'absolute', top: 12, left: 12, flexDirection: 'row', gap: 6 },
  gridBadge: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, ...SHADOWS.xs },
  gridBadgeText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '800' },
  favBtnWhite: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.xs,
  },
  gridBottomOverlay: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  overlayChip: {
    backgroundColor: 'rgba(0,0,0,0.48)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  overlayChipText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  gridBody: { padding: 14 },
  gridTitle: { fontSize: 15.5, fontWeight: '800', color: COLORS.slate900 },
  gridPartner: { fontSize: 12, fontWeight: '500', color: COLORS.slate500, marginTop: 2 },
  benefitBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate100,
    gap: 3,
  },
  benefitTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  benefitMode: { fontSize: 10.5, fontWeight: '600', color: COLORS.slate500 },
  benefitHint: { fontSize: 11, color: COLORS.slate500 },
  gridFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
  },
});
