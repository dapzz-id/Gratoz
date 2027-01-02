import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RouteProp } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { safeOpenExternalUrl, safeOpenTelUrl } from '../utils/safeUrl';
import QRCode from 'react-native-qrcode-svg';
import {
  ArrowLeft,
  Clock,
  ExternalLink,
  Gift,
  Lock,
  MapPin,
  Phone,
  QrCode,
  Search,
  Share2,
  Star,
  Store,
  X,
} from 'lucide-react-native';
import { apiRequest, WEB_ORIGIN } from '../api/client';
import { GratozLogo } from '../components/GratozLogo';
import { OfferCard } from '../components/OfferCard';
import { PartnerMapCard } from '../components/PartnerMapCard';
import { HeroBannerSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type { Offer, PartnerMenuItem, PartnerSummary } from '../types/gratoz';
import { formatRupiah, resolveImageSource } from '../utils/format';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Rt = RouteProp<RootStackParamList, 'PublicPartner'>;
type PublicTab = 'menu' | 'offers' | 'branches' | 'info';

export function PublicPartnerScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Rt>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { slug } = route.params;

  const [partner, setPartner] = useState<PartnerSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [subTab, setSubTab] = useState<PublicTab>('menu');
  const [menuFilter, setMenuFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [catFilter, setCatFilter] = useState('Semua');
  const [search, setSearch] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [savingQr, setSavingQr] = useState(false);

  const loadPartner = useCallback(async () => {
    try {
      const res = await apiRequest<{ partner: PartnerSummary }>(`/partners/${slug}`);
      setPartner(res.partner);
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat profil mitra.', 'error');
      setPartner(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [slug, showToast]);

  useEffect(() => {
    loadPartner();
  }, [loadPartner]);

  const menuItems = useMemo<PartnerMenuItem[]>(
    () => partner?.menu_items || [],
    [partner?.menu_items]
  );
  const freeCount = useMemo(
    () => menuItems.filter((i) => i.is_free).length,
    [menuItems]
  );
  const paidCount = useMemo(
    () => menuItems.filter((i) => !i.is_free).length,
    [menuItems]
  );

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
        (item.category_label || '').toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q)
      );
    });
  }, [catFilter, menuFilter, menuItems, search]);

  if (loading) {
    return (
      <View style={[styles.root, { padding: 14, paddingTop: insets.top + 16, gap: 12 }]}>
        <HeroBannerSkeleton />
        <ListRowSkeleton />
        <ListRowSkeleton />
      </View>
    );
  }

  if (!partner) {
    return (
      <View style={[styles.center, { padding: 28, gap: 10 }]}>
        <Store size={42} color={COLORS.slate300} />
        <Text style={styles.emptyText}>Profil mitra tidak ditemukan</Text>
        <Text style={styles.emptyHint}>
          Tautan atau QR Code mungkin sudah berubah atau mitra sedang nonaktif.
        </Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backHomeBtn}
        >
          <Text style={styles.backHomeBtnText}>Kembali</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const offers: Offer[] = partner.offers || [];
  const isOwner = Boolean(
    user && user.role === 'partner_owner' && partner.owner_id === user.id
  );
  const publicUrl = `${WEB_ORIGIN}/partners/${partner.slug}`;

  const updateQrSettings = async (
    mode: 'partner' | 'gratoz' | 'none',
    shape: 'circle' | 'rounded'
  ) => {
    if (!isOwner) return;
    setSavingQr(true);
    try {
      const res = await apiRequest<{ message: string; partner: PartnerSummary }>(
        '/business/partner/qr-settings',
        {
          method: 'PATCH',
          body: JSON.stringify({
            partner_id: partner.id,
            qr_logo_mode: mode,
            qr_logo_shape: shape,
          }),
        }
      );
      if (res.partner) {
        setPartner((prev) => (prev ? { ...prev, ...res.partner } : prev));
      }
      showToast('Pengaturan QR Mitra disimpan!', 'success');
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal menyimpan pengaturan QR.',
        'error'
      );
    } finally {
      setSavingQr(false);
    }
  };

  return (
    <View style={styles.root}>
      {/* Hero Cover + Header */}
      <View style={styles.heroWrap}>
        <Image
          source={resolveImageSource(partner.cover_url, partner.category_focus)}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(2,44,34,0.78)', 'rgba(4,75,47,0.88)', '#044B2F']}
          style={[
            styles.heroOverlay,
            { paddingTop: Math.max(insets.top + 8, 16) },
          ]}
        >
          <View style={styles.topActions}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={styles.backBtn}
            >
              <ArrowLeft size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setQrOpen(true)}
              style={styles.qrPill}
            >
              <QrCode size={15} color={COLORS.forest} />
              <Text style={styles.qrPillText}>QR Mitra</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.partnerHeadRow}>
            <View style={styles.iconBox}>
              {partner.logo_url ? (
                <Image
                  source={resolveImageSource(partner.logo_url)}
                  style={{ width: '100%', height: '100%', borderRadius: 12 }}
                  resizeMode="contain"
                />
              ) : (
                <Store size={24} color={COLORS.greenDark} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={styles.title}>
                {partner.name}
              </Text>
              <View style={styles.ratingRow}>
                <Star size={12} color={COLORS.gold} fill={COLORS.gold} />
                <Text style={styles.sub}>
                  {partner.rating?.toFixed(1) || '5.0'} ({partner.review_count || 0}) •{' '}
                  {partner.business_type}
                </Text>
              </View>
            </View>
          </View>
        </LinearGradient>
      </View>

      {/* Navigation Tabs */}
      <View style={styles.tabBar}>
        {(
          [
            { key: 'menu', label: `Menu (${menuItems.length})` },
            { key: 'offers', label: `Promo (${offers.length})` },
            { key: 'branches', label: `Cabang (${partner.branches?.length || 0})` },
            { key: 'info', label: 'Info' },
          ] as const
        ).map((t) => {
          const active = subTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setSubTab(t.key)}
              style={[styles.tabItem, active && styles.tabItemActive]}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadPartner();
            }}
            colors={[COLORS.green]}
            tintColor={COLORS.green}
          />
        }
      >
        {subTab === 'menu' && (
          <>
            <View style={styles.searchBox}>
              <Search size={15} color={COLORS.slate400} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Cari menu gratis atau reguler..."
                placeholderTextColor={COLORS.slate400}
                style={styles.searchInput}
              />
              {search.length > 0 && (
                <TouchableOpacity onPress={() => setSearch('')}>
                  <X size={14} color={COLORS.slate400} />
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.filterPills}>
              {(
                [
                  { id: 'all', label: `Semua (${menuItems.length})` },
                  { id: 'free', label: `Gratis (${freeCount})` },
                  { id: 'paid', label: `Reguler (${paidCount})` },
                ] as const
              ).map((f) => {
                const active = menuFilter === f.id;
                return (
                  <TouchableOpacity
                    key={f.id}
                    onPress={() => setMenuFilter(f.id)}
                    style={[styles.pill, active && styles.pillActive]}
                  >
                    <Text style={[styles.pillText, active && styles.pillTextActive]}>
                      {f.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {menuCategories.length > 2 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {menuCategories.map((c) => {
                  const active = catFilter === c;
                  return (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCatFilter(c)}
                      style={[styles.subPill, active && styles.subPillActive]}
                    >
                      <Text
                        style={[
                          styles.subPillText,
                          active && { color: COLORS.forest, fontWeight: '800' },
                        ]}
                      >
                        {c}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {filteredMenu.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.desc}>Belum ada item menu yang cocok.</Text>
              </View>
            ) : (
              <View style={styles.card}>
                {filteredMenu.map((m, idx) => (
                  <View
                    key={m.id}
                    style={[styles.menuRow, idx === 0 && { borderTopWidth: 0, paddingTop: 0 }]}
                  >
                    <Image
                      source={resolveImageSource(m.image_url, partner.category_focus)}
                      style={styles.menuImg}
                    />
                    <View style={{ flex: 1, gap: 2 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text numberOfLines={1} style={styles.menuName}>
                          {m.name}
                        </Text>
                        {m.is_free && (
                          <View style={styles.freeTag}>
                            <Gift size={10} color="#FFFFFF" />
                            <Text style={styles.freeTagText}>GRATIS</Text>
                          </View>
                        )}
                      </View>
                      {!!m.description && (
                        <Text numberOfLines={2} style={styles.menuDesc}>
                          {m.description}
                        </Text>
                      )}
                      <Text style={styles.menuPrice}>
                        {m.is_free ? 'Rp 0 (Manfaat Member)' : formatRupiah(m.price)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {subTab === 'offers' && (
          <View style={{ gap: 10 }}>
            {offers.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.desc}>Belum ada penawaran aktif saat ini.</Text>
              </View>
            ) : (
              offers.map((o) => (
                <OfferCard
                  key={o.id}
                  offer={o}
                  layout="row"
                  onPress={(item) =>
                    navigation.navigate('OfferDetail', { slug: item.slug })
                  }
                />
              ))
            )}
          </View>
        )}

        {subTab === 'branches' && (() => {
          const branches = partner.branches || [];
          const activeBranch =
            branches.find((b) => b.id === selectedBranchId) || branches[0] || null;
          return (
            <View style={{ gap: 12 }}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Cabang & Lokasi Mitra</Text>
                {branches.length === 0 ? (
                  <Text style={styles.desc}>Data cabang belum tersedia.</Text>
                ) : (
                  branches.map((b) => {
                    const isSelected = activeBranch?.id === b.id;
                    return (
                      <TouchableOpacity
                        key={b.id}
                        activeOpacity={0.8}
                        onPress={() => setSelectedBranchId(b.id)}
                        style={[
                          styles.branchRow,
                          isSelected && {
                            backgroundColor: COLORS.emerald50,
                            borderRadius: 12,
                            paddingHorizontal: 10,
                          },
                        ]}
                      >
                        <MapPin size={16} color={COLORS.green} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={styles.branchName}>{b.name}</Text>
                          <Text style={styles.branchAddr}>{b.address}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Clock size={11} color={COLORS.slate400} />
                            <Text style={styles.branchHours}>{b.operating_hours}</Text>
                          </View>
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                            <TouchableOpacity
                              onPress={() => {
                                const q =
                                  b.latitude && b.longitude
                                    ? `${b.latitude},${b.longitude}`
                                    : encodeURIComponent(`${b.name} ${b.address}`);
                                safeOpenExternalUrl(
                                  `https://www.google.com/maps/search/?api=1&query=${q}`
                                );
                              }}
                              style={styles.mapBtn}
                            >
                              <ExternalLink size={12} color={COLORS.forest} />
                              <Text style={styles.mapBtnText}>Buka Peta</Text>
                            </TouchableOpacity>
                            {!!(b.phone || partner.phone) && (
                              <TouchableOpacity
                                onPress={() =>
                                  safeOpenTelUrl(b.phone || partner.phone)
                                }
                                style={styles.mapBtn}
                              >
                                <Phone size={12} color={COLORS.forest} />
                                <Text style={styles.mapBtnText}>Hubungi</Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </View>
                      </TouchableOpacity>
                    );
                  })
                )}
              </View>
              {activeBranch && (
                <PartnerMapCard
                  partnerName={partner.name}
                  branch={activeBranch}
                  rating={partner.rating}
                  reviewCount={partner.review_count}
                />
              )}
            </View>
          );
        })()}

        {subTab === 'info' && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Tentang {partner.name}</Text>
            <Text style={styles.desc}>
              {partner.description ||
                'Mitra resmi terverifikasi GRATOZ yang menghadirkan penawaran manfaat gratis dan menu berkualitas tanpa syarat tersembunyi.'}
            </Text>
            {!!partner.phone && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 }}>
                <Phone size={14} color={COLORS.green} />
                <Text style={styles.branchName}>{partner.phone}</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Partner QR Poster Modal (no raw https text at footer, owner-only logo edit!) */}
      <Modal
        visible={qrOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setQrOpen(false)}
      >
        <View style={styles.qrBackdrop}>
          <View style={styles.qrCard}>
            <View style={styles.qrTopBar}>
              <GratozLogo compact />
              <TouchableOpacity
                onPress={() => setQrOpen(false)}
                style={styles.qrClose}
              >
                <X size={17} color={COLORS.slate600} />
              </TouchableOpacity>
            </View>

            <View style={styles.qrPoster}>
              <Text style={styles.qrPartnerName}>{partner.name}</Text>
              <Text style={styles.qrSubtitle}>
                Scan untuk melihat menu gratis & penawaran resmi di GRATOZ
              </Text>
              <View style={styles.qrBox}>
                <QRCode value={publicUrl} size={184} />
              </View>
              <Text style={styles.qrTagline}>Mitra Resmi GRATOZ</Text>
            </View>

            {isOwner ? (
              <View style={styles.ownerQrControls}>
                <Text style={styles.ownerLabel}>
                  Pengaturan Logo Tengah QR (Khusus Pemilik Mitra)
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(
                    [
                      { id: 'gratoz', label: 'Logo GRATOZ' },
                      { id: 'partner', label: 'Logo Mitra' },
                      { id: 'none', label: 'Tanpa Logo' },
                    ] as const
                  ).map((opt) => {
                    const active = (partner.qr_logo_mode || 'gratoz') === opt.id;
                    return (
                      <TouchableOpacity
                        key={opt.id}
                        disabled={savingQr}
                        onPress={() =>
                          updateQrSettings(
                            opt.id,
                            (partner.qr_logo_shape as 'circle' | 'rounded') ||
                              'circle'
                          )
                        }
                        style={[
                          styles.qrModeChip,
                          active && styles.qrModeChipActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.qrModeText,
                            active && { color: '#FFFFFF' },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : (
              <View style={styles.lockedQrHint}>
                <Lock size={12} color={COLORS.slate500} />
                <Text style={styles.lockedQrText}>
                  Kustomisasi logo tengah QR dikunci khusus pemilik mitra.
                </Text>
              </View>
            )}

            <TouchableOpacity
              onPress={() =>
                Share.share({
                  message: `Lihat menu & promo gratis ${partner.name} di GRATOZ: ${publicUrl}`,
                })
              }
              style={styles.shareQrBtn}
            >
              <Share2 size={15} color="#FFFFFF" />
              <Text style={styles.shareQrText}>Bagikan Profil & QR Mitra</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 16, fontWeight: '800', color: COLORS.slate900 },
  emptyHint: { fontSize: 12, color: COLORS.slate500, textAlign: 'center' },
  backHomeBtn: {
    marginTop: 6,
    backgroundColor: COLORS.green,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 99,
  },
  backHomeBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 12.5 },

  heroWrap: { position: 'relative', overflow: 'hidden' },
  heroOverlay: { paddingHorizontal: 16, paddingBottom: 16, gap: 14 },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFD23F',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 99,
  },
  qrPillText: { fontSize: 12, fontWeight: '900', color: COLORS.forest },
  partnerHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  title: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 3 },
  sub: { color: '#D1FAE5', fontSize: 12 },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 11,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabItemActive: { borderBottomColor: COLORS.green },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.slate500 },
  tabTextActive: { color: COLORS.forest, fontWeight: '900' },

  body: { padding: 14, gap: 12, paddingBottom: 40 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 12.5, color: COLORS.slate900 },
  filterPills: { flexDirection: 'row', gap: 8 },
  pill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
  },
  pillActive: { backgroundColor: COLORS.forest, borderColor: COLORS.forest },
  pillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate700 },
  pillTextActive: { color: '#FFFFFF' },
  subPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  subPillActive: { backgroundColor: COLORS.emerald50, borderColor: COLORS.green },
  subPillText: { fontSize: 11, fontWeight: '700', color: COLORS.slate600 },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.slate900 },
  desc: { fontSize: 13, color: COLORS.slate600, lineHeight: 19 },
  branchRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  branchName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900 },
  branchAddr: { fontSize: 12, color: COLORS.slate600 },
  branchHours: { fontSize: 11, color: COLORS.slate400 },
  mapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.emerald50,
  },
  mapBtnText: { fontSize: 11, fontWeight: '800', color: COLORS.forest },

  menuRow: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  menuImg: {
    width: 66,
    height: 66,
    borderRadius: 12,
    backgroundColor: COLORS.slate100,
  },
  menuName: { fontSize: 13.5, fontWeight: '800', color: COLORS.slate900, flexShrink: 1 },
  freeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.green,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  freeTagText: { color: '#FFFFFF', fontSize: 9, fontWeight: '900' },
  menuDesc: { fontSize: 11.5, color: COLORS.slate500 },
  menuPrice: { fontSize: 12.5, fontWeight: '800', color: COLORS.green, marginTop: 2 },

  qrBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  qrCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    gap: 14,
    ...SHADOWS.lg,
  },
  qrTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  qrClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.slate100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrPoster: {
    alignItems: 'center',
    backgroundColor: '#F7FAF8',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    padding: 16,
    gap: 6,
  },
  qrPartnerName: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.forest,
    textAlign: 'center',
  },
  qrSubtitle: {
    fontSize: 11,
    color: COLORS.slate600,
    textAlign: 'center',
    marginBottom: 4,
  },
  qrBox: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  qrTagline: {
    fontSize: 11,
    fontWeight: '800',
    color: COLORS.green,
    marginTop: 4,
  },
  ownerQrControls: { gap: 6 },
  ownerLabel: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  qrModeChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
  },
  qrModeChipActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  qrModeText: { fontSize: 11, fontWeight: '800', color: COLORS.slate700 },
  lockedQrHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  lockedQrText: { fontSize: 11, color: COLORS.slate500 },
  shareQrBtn: {
    backgroundColor: COLORS.forest,
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareQrText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
});
