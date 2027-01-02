import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Bell,
  Building2,
  Clock,
  Command,
  Compass,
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
} from 'lucide-react-native';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { promptMobileAuth } from '../context/AuthPromptContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS } from '../theme';
import { ListRowSkeleton } from './Skeleton';

type Nav = NativeStackNavigationProp<RootStackParamList>;

const RECENT_SEARCHES_KEY = 'gratoz_recent_searches';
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

interface SuggestOffer {
  id: number;
  slug: string;
  title: string;
  benefit_label: string;
  image_url?: string | null;
  partner_name?: string | null;
  city?: string | null;
}

interface SuggestPartner {
  id: number;
  slug: string;
  name: string;
  business_type?: string | null;
  logo_url?: string | null;
  city?: string | null;
}

interface SuggestCategory {
  id: number;
  slug: string;
  name: string;
  tagline?: string | null;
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

type ScopeFilter = 'all' | 'offers' | 'partners' | 'categories' | 'commands';

interface SearchCommandModalProps {
  visible: boolean;
  initialQuery?: string;
  onClose: () => void;
}

interface QuickCommand {
  id: string;
  title: string;
  subtitle: string;
  keywords: string;
  badge: string;
  run: () => void;
  Icon: typeof Home;
}

export function SearchCommandModal({
  visible,
  initialQuery = '',
  onClose,
}: SearchCommandModalProps) {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<SearchSuggestResponse | null>(null);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  useEffect(() => {
    if (!visible) return;
    setQuery(initialQuery);
    setScope('all');
    AsyncStorage.getItem(RECENT_SEARCHES_KEY)
      .then((raw) => {
        if (!raw) return setRecentSearches([]);
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((x) => typeof x === 'string').slice(0, 6));
        }
      })
      .catch(() => setRecentSearches([]));

    const timer = setTimeout(() => inputRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [visible, initialQuery]);

  useEffect(() => {
    if (!visible) return;
    const rawTrimmed = query.trim();
    const effectiveKey = rawTrimmed.length === 1 ? '' : rawTrimmed;
    const cacheKey = effectiveKey.toLowerCase();

    const cached = suggestCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      setData(cached.data);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    const timer = setTimeout(async () => {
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
      } catch {
        // ignore abort or transient network errors
      } finally {
        setLoading(false);
      }
    }, effectiveKey ? 350 : 0);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [visible, query]);

  const recordSearch = async (term: string) => {
    const cleaned = term.trim();
    if (cleaned.length < 2) return;
    const next = [
      cleaned,
      ...recentSearches.filter((x) => x.toLowerCase() !== cleaned.toLowerCase()),
    ].slice(0, 6);
    setRecentSearches(next);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)).catch(() => {});
  };

  const removeRecent = async (term: string) => {
    const next = recentSearches.filter((x) => x !== term);
    setRecentSearches(next);
    await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next)).catch(() => {});
  };

  const quickCommands = useMemo<QuickCommand[]>(() => {
    const list: QuickCommand[] = [
      {
        id: 'cmd-home',
        title: 'Beranda Utama',
        subtitle: 'Lihat promo gratis terpopuler hari ini',
        keywords: 'home beranda utama',
        badge: 'Navigasi',
        Icon: Home,
        run: () => {
          onClose();
          navigation.navigate('MainTabs', { screen: 'HomeTab' });
        },
      },
      {
        id: 'cmd-food',
        title: 'Jelajahi GRATOZ FOOD',
        subtitle: 'Makanan, minuman & camilan gratis',
        keywords: 'food makan minum kopi kafe restoran',
        badge: 'Kategori',
        Icon: Compass,
        run: () => {
          onClose();
          navigation.navigate('CategoryOffers', { slug: 'food' });
        },
      },
      {
        id: 'cmd-fun',
        title: 'Jelajahi GRATOZ FUN',
        subtitle: 'Karaoke, biliar, wahana & relaksasi',
        keywords: 'fun hiburan karaoke biliar spa',
        badge: 'Kategori',
        Icon: Sparkles,
        run: () => {
          onClose();
          navigation.navigate('CategoryOffers', { slug: 'fun' });
        },
      },
      {
        id: 'cmd-vouchers',
        title: 'Voucher Saya & QR',
        subtitle: 'Tunjukkan QR saat datang ke kasir mitra',
        keywords: 'voucher qr tiket kupon',
        badge: 'Akun',
        Icon: QrCode,
        run: () => {
          onClose();
          navigation.navigate('MainTabs', { screen: 'VouchersTab' });
        },
      },
      {
        id: 'cmd-favorites',
        title: 'Penawaran Favorit Saya',
        subtitle: 'Promo yang Anda simpan',
        keywords: 'favorit wishlist love',
        badge: 'Akun',
        Icon: Heart,
        run: () => {
          onClose();
          navigation.navigate('MainTabs', { screen: 'FavoritesTab' });
        },
      },
      {
        id: 'cmd-notifs',
        title: 'Kotak Notifikasi',
        subtitle: 'Status klaim & info terbaru',
        keywords: 'notifikasi info pemberitahuan',
        badge: 'Akun',
        Icon: Bell,
        run: () => {
          onClose();
          navigation.navigate('Notifications');
        },
      },
      {
        id: 'cmd-help',
        title: 'Pusat Bantuan',
        subtitle: 'FAQ, cara klaim voucher & bantuan',
        keywords: 'bantuan help faq cs support',
        badge: 'Bantuan',
        Icon: HelpCircle,
        run: () => {
          onClose();
          navigation.navigate('HelpCenter');
        },
      },
      {
        id: 'cmd-account',
        title: user ? 'Profil & Akun Saya' : 'Masuk / Daftar Member',
        subtitle: user ? user.name : 'Masuk untuk mulai klaim promo',
        keywords: 'akun profil login register',
        badge: 'Akun',
        Icon: UserIcon,
        run: () => {
          onClose();
          if (user) {
            navigation.navigate('MainTabs', { screen: 'AccountTab' });
          } else {
            promptMobileAuth({
              reason: 'required',
              feature: 'Membuka Profil & Akun',
            });
          }
        },
      },
    ];

    if (
      user?.role === 'partner_owner' ||
      user?.role === 'partner_staff' ||
      user?.role === 'admin' ||
      user?.role === 'superadmin'
    ) {
      list.push({
        id: 'cmd-biz',
        title: 'Portal Mitra & Arsip',
        subtitle: 'Kelola penawaran, cabang & pulihkan data',
        keywords: 'business mitra arsip trash kasir',
        badge: 'Portal',
        Icon: Building2,
        run: () => {
          onClose();
          navigation.navigate('BusinessPortal');
        },
      });
    }

    return list;
  }, [navigation, onClose, user]);

  const trimmedQuery = query.trim();
  const qLower = trimmedQuery.toLowerCase();

  const matchingCommands = useMemo(() => {
    if (!qLower) return quickCommands.slice(0, 5);
    return quickCommands.filter(
      (c) =>
        c.title.toLowerCase().includes(qLower) ||
        c.subtitle.toLowerCase().includes(qLower) ||
        c.keywords.toLowerCase().includes(qLower)
    );
  }, [quickCommands, qLower]);

  const visibleOffers =
    scope === 'all' || scope === 'offers' ? data?.offers ?? [] : [];
  const visiblePartners =
    scope === 'all' || scope === 'partners' ? data?.partners ?? [] : [];
  const visibleCategories =
    scope === 'all' || scope === 'categories' ? data?.categories ?? [] : [];
  const visibleCommands =
    scope === 'all' || scope === 'commands' ? matchingCommands : [];

  const trendingQueries = data?.trending_queries?.length
    ? data.trending_queries
    : DEFAULT_TRENDING;
  const didYouMean = data?.did_you_mean ?? [];
  const alternatives = data?.alternatives ?? [];
  const hasDirectResults =
    visibleOffers.length > 0 ||
    visiblePartners.length > 0 ||
    visibleCategories.length > 0 ||
    visibleCommands.length > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
        {/* Top Search Bar */}
        <View style={styles.topBar}>
          <View style={styles.searchBox}>
            <Search size={17} color={COLORS.green} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              placeholder="Cari promo, mitra, atau perintah cepat..."
              placeholderTextColor="#94A3B8"
              style={styles.input}
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn}>
                <X size={15} color="#64748B" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>Tutup</Text>
          </TouchableOpacity>
        </View>

        {/* Scope Chips */}
        <View style={styles.scopeWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scopeRow}>
            {(
              [
                ['all', 'Semua'],
                ['offers', `Penawaran (${data?.offers?.length ?? 0})`],
                ['partners', `Mitra (${data?.partners?.length ?? 0})`],
                ['categories', 'Kategori'],
                ['commands', 'Aksi Cepat'],
              ] as [ScopeFilter, string][]
            ).map(([id, label]) => {
              const active = scope === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => setScope(id)}
                  style={[styles.scopeChip, active && styles.scopeChipActive]}
                >
                  <Text style={[styles.scopeChipText, active && styles.scopeChipTextActive]}>
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={{ padding: 14, paddingBottom: insets.bottom + 24, gap: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Did You Mean Typo Banner */}
          {trimmedQuery.length > 0 && didYouMean.length > 0 && (
            <View style={styles.typoBox}>
              <Text style={styles.typoLabel}>Mungkin maksud Anda:</Text>
              <View style={styles.chipWrap}>
                {didYouMean.map((term) => (
                  <TouchableOpacity
                    key={term}
                    onPress={() => setQuery(term)}
                    style={styles.typoChip}
                  >
                    <Text style={styles.typoChipText}>{term}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Empty State Useful Content: Recent Searches + Trending */}
          {!trimmedQuery && (
            <View style={{ gap: 14 }}>
              {recentSearches.length > 0 && (
                <View style={{ gap: 8 }}>
                  <View style={styles.sectionHeader}>
                    <View style={styles.sectionTitleRow}>
                      <Clock size={14} color="#64748B" />
                      <Text style={styles.sectionLabel}>PENCARIAN TERAKHIR</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => {
                        setRecentSearches([]);
                        AsyncStorage.removeItem(RECENT_SEARCHES_KEY).catch(() => {});
                      }}
                    >
                      <Text style={styles.clearAllText}>Hapus Semua</Text>
                    </TouchableOpacity>
                  </View>
                  <View style={styles.chipWrap}>
                    {recentSearches.map((term) => (
                      <View key={term} style={styles.recentChip}>
                        <TouchableOpacity onPress={() => setQuery(term)}>
                          <Text style={styles.recentChipText}>{term}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => void removeRecent(term)}>
                          <Trash2 size={12} color="#94A3B8" />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <View style={{ gap: 8 }}>
                <View style={styles.sectionTitleRow}>
                  <Flame size={14} color="#F97316" />
                  <Text style={styles.sectionLabel}>LAGI POPULER DICARI</Text>
                </View>
                <View style={styles.chipWrap}>
                  {trendingQueries.map((term) => (
                    <TouchableOpacity
                      key={term}
                      onPress={() => setQuery(term)}
                      style={styles.trendingChip}
                    >
                      <Text style={styles.trendingChipText}>{term}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>
          )}

          {loading && !data && (
            <View>
              <ListRowSkeleton />
              <ListRowSkeleton />
            </View>
          )}

          {/* Grouped: Offers */}
          {visibleOffers.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.sectionTitleRow}>
                <Ticket size={14} color={COLORS.green} />
                <Text style={styles.sectionLabel}>
                  {trimmedQuery ? 'PENAWARAN GRATIS' : 'REKOMENDASI POPULER'}
                </Text>
              </View>
              {visibleOffers.map((offer) => (
                <TouchableOpacity
                  key={offer.id}
                  onPress={() => {
                    void recordSearch(trimmedQuery || offer.title);
                    onClose();
                    navigation.navigate('OfferDetail', { slug: offer.slug });
                  }}
                  style={styles.resultRow}
                >
                  <View style={styles.offerThumb}>
                    {offer.image_url ? (
                      <Image source={{ uri: offer.image_url }} style={styles.thumbImg} />
                    ) : (
                      <Ticket size={18} color={COLORS.green} />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {offer.title}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {offer.partner_name || 'Mitra Gratoz'}
                      {offer.city ? ` • ${offer.city}` : ''}
                    </Text>
                  </View>
                  <View style={styles.badgePill}>
                    <Text style={styles.badgeText}>{offer.benefit_label || 'GRATIS'}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Grouped: Partners */}
          {visiblePartners.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.sectionTitleRow}>
                <Store size={14} color={COLORS.green} />
                <Text style={styles.sectionLabel}>MITRA &amp; GERAI</Text>
              </View>
              {visiblePartners.map((partner) => (
                <TouchableOpacity
                  key={partner.id}
                  onPress={() => {
                    void recordSearch(trimmedQuery || partner.name);
                    onClose();
                    navigation.navigate('PublicPartner', { slug: partner.slug });
                  }}
                  style={styles.resultRow}
                >
                  <View style={styles.partnerBadge}>
                    <Text style={styles.partnerInitial}>
                      {partner.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {partner.name}
                    </Text>
                    <Text style={styles.rowSub} numberOfLines={1}>
                      {partner.business_type || 'Mitra Resmi'}
                      {partner.city ? ` • ${partner.city}` : ''}
                    </Text>
                  </View>
                  <ArrowRight size={15} color="#94A3B8" />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Grouped: Categories */}
          {visibleCategories.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.sectionTitleRow}>
                <LayoutGrid size={14} color="#7C3AED" />
                <Text style={styles.sectionLabel}>KATEGORI</Text>
              </View>
              {visibleCategories.map((cat) => (
                <TouchableOpacity
                  key={cat.id}
                  onPress={() => {
                    onClose();
                    navigation.navigate('CategoryOffers', { slug: cat.slug });
                  }}
                  style={styles.resultRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{cat.name}</Text>
                    {cat.tagline && <Text style={styles.rowSub}>{cat.tagline}</Text>}
                  </View>
                  <ArrowRight size={15} color="#94A3B8" />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Grouped: Command Palette Quick Actions */}
          {visibleCommands.length > 0 && (
            <View style={{ gap: 8 }}>
              <View style={styles.sectionTitleRow}>
                <Command size={14} color="#64748B" />
                <Text style={styles.sectionLabel}>PERINTAH CEPAT</Text>
              </View>
              {visibleCommands.map((cmd) => {
                const Icon = cmd.Icon;
                return (
                  <TouchableOpacity key={cmd.id} onPress={cmd.run} style={styles.resultRow}>
                    <View style={styles.cmdIconBox}>
                      <Icon size={16} color="#334155" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{cmd.title}</Text>
                      <Text style={styles.rowSub}>{cmd.subtitle}</Text>
                    </View>
                    <View style={styles.cmdBadge}>
                      <Text style={styles.cmdBadgeText}>{cmd.badge}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {/* Zero-Results Fallback with Alternatives */}
          {trimmedQuery.length > 0 && !loading && !hasDirectResults && (
            <View style={{ gap: 12 }}>
              <View style={styles.emptyBox}>
                <Text style={styles.emptyTitle}>
                  Belum ada hasil persis untuk &ldquo;{trimmedQuery}&rdquo;
                </Text>
                <Text style={styles.emptyDesc}>
                  Coba kata kunci populer atau pilih alternatif promo gratis yang masih tersedia.
                </Text>
                <View style={[styles.chipWrap, { justifyContent: 'center', marginTop: 6 }]}>
                  {trendingQueries.slice(0, 4).map((term) => (
                    <TouchableOpacity
                      key={term}
                      onPress={() => setQuery(term)}
                      style={styles.trendingChip}
                    >
                      <Text style={styles.trendingChipText}>{term}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {alternatives.length > 0 && (
                <View style={{ gap: 8 }}>
                  <Text style={styles.sectionLabel}>ALTERNATIF PENAWARAN GRATIS</Text>
                  {alternatives.map((alt) => (
                    <TouchableOpacity
                      key={alt.id}
                      onPress={() => {
                        onClose();
                        navigation.navigate('OfferDetail', { slug: alt.slug });
                      }}
                      style={styles.resultRow}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{alt.title}</Text>
                        <Text style={styles.rowSub}>{alt.partner_name || 'Mitra Gratoz'}</Text>
                      </View>
                      <View style={styles.badgePill}>
                        <Text style={styles.badgeText}>{alt.benefit_label || 'GRATIS'}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    paddingHorizontal: 12,
    height: 44,
  },
  input: { flex: 1, fontSize: 13.5, fontWeight: '600', color: '#0F172A' },
  clearBtn: { padding: 4 },
  closeBtn: { paddingHorizontal: 8, paddingVertical: 6 },
  closeText: { color: COLORS.green, fontWeight: '800', fontSize: 13 },
  scopeWrap: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  scopeRow: { paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  scopeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
    backgroundColor: '#F1F5F9',
  },
  scopeChipActive: { backgroundColor: COLORS.green },
  scopeChipText: { fontSize: 11.5, fontWeight: '700', color: '#475569' },
  scopeChipTextActive: { color: '#FFFFFF' },
  body: { flex: 1 },
  typoBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  typoLabel: { fontSize: 12, fontWeight: '800', color: '#92400E' },
  typoChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F59E0B',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  typoChipText: { fontSize: 11.5, fontWeight: '800', color: COLORS.green },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sectionLabel: { fontSize: 11, fontWeight: '800', color: '#64748B', letterSpacing: 0.6 },
  clearAllText: { fontSize: 11.5, fontWeight: '700', color: '#E11D48' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  recentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 99,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 6,
  },
  recentChipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  trendingChip: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 99,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  trendingChipText: { fontSize: 12, fontWeight: '700', color: COLORS.green },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 10,
  },
  offerThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#ECFDF5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  partnerBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#D1FAE5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  partnerInitial: { fontSize: 16, fontWeight: '900', color: COLORS.green },
  cmdIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A' },
  rowSub: { fontSize: 11, color: '#64748B', marginTop: 1 },
  badgePill: {
    backgroundColor: '#FEF3C7',
    borderRadius: 99,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#92400E' },
  cmdBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  cmdBadgeText: { fontSize: 10, fontWeight: '700', color: '#475569' },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 14, fontWeight: '800', color: '#0F172A', textAlign: 'center' },
  emptyDesc: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 18 },
});
