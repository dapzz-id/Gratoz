import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Share2,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react-native';
import { apiRequest, WEB_ORIGIN } from '../api/client';
import { GratozLogo } from '../components/GratozLogo';
import { NotFoundView } from '../components/NotFoundView';
import { ListRowSkeleton } from '../components/Skeleton';
import { SwipeToDismissRow } from '../components/SwipeToDismissRow';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { RootStackParamList } from '../navigation/types';
import { COLORS, SHADOWS } from '../theme';
import type {
  BusinessDashboardResponse,
  Offer,
  PartnerBranch,
  PartnerClaim,
  PartnerMenuItem,
} from '../types/gratoz';
import { formatDateTimeId, formatRupiah } from '../utils/format';

interface PartnerStaffMember {
  id: number;
  partner_id: number;
  branch_id: number | null;
  role_label: string;
  can_manage_offers: boolean;
  can_verify_vouchers: boolean;
  is_active: boolean;
  user?: { id: number; name: string; email?: string | null } | null;
}

type Nav = NativeStackNavigationProp<RootStackParamList>;
type BizTab = 'verify' | 'offers' | 'menu' | 'branches' | 'profile';

interface LookupResponse {
  voucher: PartnerClaim;
  qr_expired: boolean;
  can_redeem: boolean;
}

export function BusinessPortalScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<BizTab>('verify');
  const [data, setData] = useState<BusinessDashboardResponse | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [menuItems, setMenuItems] = useState<PartnerMenuItem[]>([]);
  const [branches, setBranches] = useState<PartnerBranch[]>([]);
  const [staffList, setStaffList] = useState<PartnerStaffMember[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [trashLoading, setTrashLoading] = useState(false);
  const [trashData, setTrashData] = useState<{
    offers: Array<{ id: number; title: string; benefit_label?: string }>;
    branches: Array<{ id: number; name: string; city?: string }>;
    menu_items: Array<{ id: number; name: string; category_label?: string }>;
  }>({ offers: [], branches: [], menu_items: [] });

  // 2-Step Lookup & Redeem state
  const [code, setCode] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupResult, setLookupResult] = useState<LookupResponse | null>(null);
  const [upsell, setUpsell] = useState('');
  const [verifyNote, setVerifyNote] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedOnce, setScannedOnce] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  // Quick Add Offer
  const [showAddOffer, setShowAddOffer] = useState(false);
  const [offTitle, setOffTitle] = useState('');
  const [offBenefit, setOffBenefit] = useState('');
  const [offCat, setOffCat] = useState<'food' | 'fun'>('food');
  const [offQuota, setOffQuota] = useState('50');
  const [offDesc, setOffDesc] = useState('');
  const [savingOffer, setSavingOffer] = useState(false);

  // Quick Add Menu
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [menuName, setMenuName] = useState('');
  const [menuCat, setMenuCat] = useState('Menu Utama');
  const [menuPrice, setMenuPrice] = useState('0');
  const [menuIsFree, setMenuIsFree] = useState(true);
  const [savingMenu, setSavingMenu] = useState(false);

  // Quick Add Branch / Staff
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [brName, setBrName] = useState('');
  const [brCity, setBrCity] = useState('Bekasi');
  const [brAddr, setBrAddr] = useState('');

  const [showAddStaff, setShowAddStaff] = useState(false);
  const [stName, setStName] = useState('');
  const [stEmail, setStEmail] = useState('');
  const [stPass, setStPass] = useState('');

  // Partner Profile Edit
  const [pName, setPName] = useState('');
  const [pType, setPType] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const authorized = Boolean(
    user &&
      (user.role === 'partner_owner' ||
        user.role === 'partner_staff' ||
        user.role === 'admin' ||
        user.role === 'superadmin')
  );
  const isStaff = user?.role === 'partner_staff';
  const isOwner = user?.role === 'partner_owner';

  const loadAll = useCallback(async () => {
    if (!authorized) {
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const [dash, off, mn, br, st] = await Promise.all([
        apiRequest<BusinessDashboardResponse>('/business/dashboard'),
        apiRequest<{ offers: Offer[] }>('/business/offers'),
        apiRequest<{ menu_items: PartnerMenuItem[] }>('/business/menu-items'),
        apiRequest<{ branches: PartnerBranch[] }>('/business/branches'),
        apiRequest<{ staff: PartnerStaffMember[] }>('/business/staff'),
      ]);
      setData(dash);
      setOffers(off.offers || []);
      setMenuItems(mn.menu_items || []);
      setBranches(br.branches || []);
      setStaffList(st.staff || []);

      const firstPartner = dash.partners?.[0];
      if (firstPartner) {
        setPName(firstPartner.name || '');
        setPType(firstPartner.business_type || '');
        setPPhone(firstPartner.phone || '');
        setPDesc(firstPartner.description || '');
      }
    } catch (e: unknown) {
      showToast(
        e instanceof Error ? e.message : 'Gagal memuat dashboard mitra.',
        'error'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [authorized, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activePartner = data?.partners?.[0] || null;

  // 1. Lookup Voucher (/business/verify/lookup)
  const handleLookup = async (overrideCode?: string) => {
    const targetCode = (overrideCode ?? code).trim();
    if (!targetCode) {
      showToast('Masukkan kode voucher atau token QR.', 'error');
      return;
    }
    setLookingUp(true);
    try {
      const res = await apiRequest<LookupResponse>('/business/verify/lookup', {
        method: 'POST',
        body: JSON.stringify({ code: targetCode }),
      });
      setLookupResult(res);
      showToast(
        res.can_redeem ? 'Voucher aktif & siap ditebus!' : 'Data voucher ditemukan.',
        res.can_redeem ? 'success' : 'info'
      );
    } catch (e: unknown) {
      setLookupResult(null);
      showToast(e instanceof Error ? e.message : 'Kode tidak ditemukan.', 'error');
    } finally {
      setLookingUp(false);
    }
  };

  const openQrScanner = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        showToast('Izin kamera diperlukan untuk memindai QR voucher.', 'error');
        return;
      }
    }
    setScannedOnce(false);
    setScannerOpen(true);
  };

  // 2. Redeem Voucher (/business/verify/redeem)
  const handleRedeem = async () => {
    if (!lookupResult) return;
    setRedeeming(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/verify/redeem', {
        method: 'POST',
        body: JSON.stringify({
          voucher_id: lookupResult.voucher.id,
          voluntary_upsell_amount: Number(upsell || 0),
          verification_note: verifyNote.trim() || undefined,
        }),
      });
      showToast(res.message || 'Voucher berhasil diverifikasi!', 'success');
      setCode('');
      setUpsell('');
      setVerifyNote('');
      setLookupResult(null);
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menebus voucher.', 'error');
    } finally {
      setRedeeming(false);
    }
  };

  // 3. Reservation Decision (/business/reservations/{id}/decision)
  const handleReservationDecision = async (
    claimId: number,
    decision: 'approve' | 'reject' | 'no_show'
  ) => {
    try {
      const res = await apiRequest<{ message: string }>(
        `/business/reservations/${claimId}/decision`,
        {
          method: 'POST',
          body: JSON.stringify({ decision }),
        }
      );
      showToast(res.message || `Reservasi diperbarui (${decision}).`, 'success');
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memproses reservasi.', 'error');
    }
  };

  // 4. Offers Management
  const createOffer = async () => {
    if (!activePartner) return;
    if (!offTitle.trim() || !offBenefit.trim()) {
      showToast('Lengkapi judul penawaran dan label manfaat.', 'error');
      return;
    }
    setSavingOffer(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/offers', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: activePartner.id,
          category_slug: offCat,
          subcategory: offCat === 'fun' ? 'Hiburan' : 'Makanan',
          title: offTitle.trim(),
          benefit_type: offCat === 'fun' ? 'free_service' : 'free_product',
          benefit_label: offBenefit.trim(),
          requires_purchase: false,
          description:
            offDesc.trim() ||
            `Program manfaat gratis resmi dari ${activePartner.name} bagi member GRATOZ.`,
          quota_total: Math.max(1, Number(offQuota) || 50),
          target_audience: 'all',
          claim_limit_per_member: 1,
          claim_limit_per_partner_period: 1,
          reservation_mode: offCat === 'fun' ? 'auto' : 'none',
          submit_mode: 'review',
        }),
      });
      showToast(res.message, 'success');
      setOffTitle('');
      setOffBenefit('');
      setOffDesc('');
      setShowAddOffer(false);
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal membuat penawaran.', 'error');
    } finally {
      setSavingOffer(false);
    }
  };

  const toggleOfferStatus = async (o: Offer) => {
    const next = o.status === 'active' ? 'paused' : 'active';
    try {
      const res = await apiRequest<{ message: string }>(
        `/business/offers/${o.id}/status`,
        {
          method: 'POST',
          body: JSON.stringify({ status: next }),
        }
      );
      showToast(res.message, 'success');
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal mengubah status.', 'error');
    }
  };

  // 5. Menu Items Management
  const createMenu = async () => {
    if (!activePartner || !menuName.trim()) {
      showToast('Masukkan nama menu.', 'error');
      return;
    }
    setSavingMenu(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/menu-items', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: activePartner.id,
          name: menuName.trim(),
          category_label: menuCat.trim() || 'Menu Utama',
          price: menuIsFree ? 0 : Math.max(0, Number(menuPrice) || 0),
          is_free: menuIsFree,
          is_available: true,
        }),
      });
      showToast(res.message, 'success');
      setMenuName('');
      setMenuPrice('0');
      setShowAddMenu(false);
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah menu.', 'error');
    } finally {
      setSavingMenu(false);
    }
  };

  const deleteMenu = (id: number) => {
    Alert.alert(
      'Hapus / Arsipkan Menu?',
      'Item menu ini akan dipindahkan ke arsip mitra.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest<{ message: string }>(`/business/menu-items/${id}`, {
                method: 'DELETE',
              });
              showToast(res.message || 'Menu diarsipkan.', 'info');
              loadAll();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal menghapus menu.', 'error');
            }
          },
        },
      ],
    );
  };

  const deleteOffer = (id: number) => {
    Alert.alert(
      'Hapus / Arsipkan Penawaran?',
      'Penawaran ini akan dipindahkan ke arsip mitra.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest<{ message: string }>(`/business/offers/${id}`, {
                method: 'DELETE',
              });
              showToast(res.message || 'Penawaran diarsipkan.', 'info');
              loadAll();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal mengarsipkan penawaran.', 'error');
            }
          },
        },
      ],
    );
  };

  const deleteBranch = (id: number) => {
    Alert.alert(
      'Hapus / Arsipkan Cabang?',
      'Cabang ini akan dipindahkan ke arsip mitra.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await apiRequest<{ message: string }>(`/business/branches/${id}`, {
                method: 'DELETE',
              });
              showToast(res.message || 'Cabang diarsipkan.', 'info');
              loadAll();
            } catch (e: unknown) {
              showToast(e instanceof Error ? e.message : 'Gagal mengarsipkan cabang.', 'error');
            }
          },
        },
      ],
    );
  };

  const loadTrash = async () => {
    setTrashLoading(true);
    try {
      const res = await apiRequest<{
        offers?: Array<{ id: number; title: string; benefit_label?: string }>;
        branches?: Array<{ id: number; name: string; city?: string }>;
        menu_items?: Array<{ id: number; name: string; category_label?: string }>;
      }>('/business/trash');
      setTrashData({
        offers: res.offers || [],
        branches: res.branches || [],
        menu_items: res.menu_items || [],
      });
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memuat arsip.', 'error');
    } finally {
      setTrashLoading(false);
    }
  };

  const restoreTrashItem = async (
    kind: 'offers' | 'branches' | 'menu-items',
    id: number,
    label: string
  ) => {
    try {
      await apiRequest(`/business/${kind}/${id}/restore`, { method: 'POST' });
      showToast(`${label} dipulihkan.`, 'success');
      void loadTrash();
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memulihkan data.', 'error');
    }
  };

  // 6. Branch & Staff Management
  const createBranch = async () => {
    if (!activePartner || !brName.trim() || !brAddr.trim()) {
      showToast('Lengkapi nama dan alamat cabang.', 'error');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/business/branches', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: activePartner.id,
          name: brName.trim(),
          city: brCity.trim() || 'Bekasi',
          address: brAddr.trim(),
        }),
      });
      showToast(res.message, 'success');
      setBrName('');
      setBrAddr('');
      setShowAddBranch(false);
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah cabang.', 'error');
    }
  };

  const createStaff = async () => {
    if (!activePartner || !stName.trim() || !stEmail.trim() || stPass.length < 8) {
      showToast('Lengkapi nama, email, dan password minimal 8 karakter.', 'error');
      return;
    }
    try {
      const res = await apiRequest<{ message: string }>('/business/staff', {
        method: 'POST',
        body: JSON.stringify({
          partner_id: activePartner.id,
          name: stName.trim(),
          email: stEmail.trim(),
          password: stPass,
          role_label: 'Kasir Cabang',
          can_verify_vouchers: true,
          can_manage_offers: false,
        }),
      });
      showToast(res.message, 'success');
      setStName('');
      setStEmail('');
      setStPass('');
      setShowAddStaff(false);
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menambah staf.', 'error');
    }
  };

  const toggleStaffActive = async (st: PartnerStaffMember) => {
    try {
      const res = await apiRequest<{ message: string }>(`/business/staff/${st.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !st.is_active }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal memperbarui staf.', 'error');
    }
  };

  // 7. Partner Profile & QR Settings
  const saveProfile = async () => {
    if (!activePartner || !pName.trim()) return;
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ message: string }>('/business/partner', {
        method: 'PATCH',
        body: JSON.stringify({
          partner_id: activePartner.id,
          name: pName.trim(),
          category_focus: activePartner.category_focus || 'food',
          business_type: pType.trim() || 'Restoran',
          phone: pPhone.trim() || null,
          description: pDesc.trim() || null,
        }),
      });
      showToast(res.message, 'success');
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menyimpan profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const updateQrMode = async (mode: 'gratoz' | 'partner' | 'none') => {
    if (!activePartner || !isOwner) return;
    try {
      const res = await apiRequest<{ message: string }>(
        '/business/partner/qr-settings',
        {
          method: 'PATCH',
          body: JSON.stringify({
            partner_id: activePartner.id,
            qr_logo_mode: mode,
            qr_logo_shape: activePartner.qr_logo_shape || 'circle',
          }),
        }
      );
      showToast(res.message, 'success');
      loadAll();
    } catch (e: unknown) {
      showToast(e instanceof Error ? e.message : 'Gagal menyimpan QR.', 'error');
    }
  };

  const visibleTabs: Array<{ id: BizTab; label: string }> = isStaff
    ? [
        { id: 'verify', label: 'Verifikasi & Klaim' },
        { id: 'offers', label: 'Program' },
      ]
    : [
        { id: 'verify', label: 'Verifikasi' },
        { id: 'offers', label: 'Program' },
        { id: 'menu', label: 'Menu' },
        { id: 'branches', label: 'Cabang & Staf' },
        { id: 'profile', label: 'Profil & QR' },
      ];

  if (authLoading) {
    return (
      <View style={[styles.root, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.forest} />
      </View>
    );
  }

  if (!authorized) {
    return <NotFoundView />;
  }

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[COLORS.slate900, COLORS.forest]}
        style={[styles.header, { paddingTop: Math.max(insets.top + 10, 18) }]}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={20} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>GRATOZ Business</Text>
          <Text style={styles.headerSub}>
            {activePartner?.name || 'Portal Mitra & Kasir Cabang'}
          </Text>
        </View>
        <GratozLogo dark mini />
      </LinearGradient>

      {!authorized ? (
        <View style={styles.center}>
          <Store size={46} color={COLORS.slate300} />
          <Text style={styles.gateTitle}>
            {user ? 'Akses Ditolak (Khusus Mitra)' : 'Akses Khusus Mitra'}
          </Text>
          <Text style={styles.gateSub}>
            {user
              ? `Akun Anda saat ini berperan sebagai "${user.role}" dan tidak memiliki izin untuk mengakses fitur GRATOZ Business / Merchant.`
              : 'Silakan masuk menggunakan akun Pemilik Mitra, Petugas Cabang, atau Admin.'}
          </Text>
          {user ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('MainTabs', { screen: 'HomeTab' })}
              style={styles.gateBtn}
            >
              <Text style={styles.gateBtnText}>Kembali ke Beranda</Text>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              onPress={() => navigation.navigate('StaffLogin')}
              style={styles.gateBtn}
            >
              <Text style={styles.gateBtnText}>Login Petugas / Mitra</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        <>
          <View style={styles.tabsStrip}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: 10, gap: 6 }}
            >
              {visibleTabs.map((t) => {
                const active = tab === t.id;
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setTab(t.id)}
                    style={[styles.tabPill, active && styles.tabPillActive]}
                  >
                    <Text
                      style={[styles.tabPillText, active && styles.tabPillTextActive]}
                    >
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
              {!isStaff && (
                <TouchableOpacity
                  onPress={() => {
                    setTrashOpen(true);
                    void loadTrash();
                  }}
                  style={[styles.tabPill, { flexDirection: 'row', alignItems: 'center', gap: 4 }]}
                >
                  <Trash2 size={12} color="#B45309" />
                  <Text style={[styles.tabPillText, { color: '#B45309' }]}>Arsip</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </View>

          {loading ? (
            <View style={{ padding: 14 }}>
              <ListRowSkeleton />
              <ListRowSkeleton />
              <ListRowSkeleton />
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={styles.body}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    loadAll();
                  }}
                  colors={[COLORS.green]}
                />
              }
            >
              {/* TAB 1: VERIFY & CLAIMS */}
              {tab === 'verify' && (
                <>
                  {data?.kpi && (
                    <View style={styles.kpiGrid}>
                      <View style={styles.kpiCard}>
                        <Text style={styles.kpiVal}>{data.kpi.total_claims}</Text>
                        <Text style={styles.kpiLabel}>Total Klaim</Text>
                      </View>
                      <View style={styles.kpiCard}>
                        <Text style={[styles.kpiVal, { color: COLORS.green }]}>
                          {data.kpi.redeemed_count}
                        </Text>
                        <Text style={styles.kpiLabel}>Terpakai</Text>
                      </View>
                      <View style={styles.kpiCard}>
                        <Text style={[styles.kpiVal, { color: COLORS.amber700 }]}>
                          {data.kpi.pending_reservations_count}
                        </Text>
                        <Text style={styles.kpiLabel}>Reservasi Menunggu</Text>
                      </View>
                      <View style={styles.kpiCard}>
                        <Text style={styles.kpiVal}>{data.kpi.redemption_rate}%</Text>
                        <Text style={styles.kpiLabel}>Konversi</Text>
                      </View>
                    </View>
                  )}

                  {/* 2-Step Lookup & Redeem Card */}
                  <View style={styles.card}>
                    <View style={styles.rowHead}>
                      <QrCode size={18} color={COLORS.green} />
                      <Text style={styles.cardTitle}>Verifikasi Kode / Token QR</Text>
                    </View>

                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TextInput
                        value={code}
                        onChangeText={setCode}
                        placeholder="Contoh: GRZ-XXXX"
                        placeholderTextColor={COLORS.slate400}
                        autoCapitalize="characters"
                        style={[styles.input, { flex: 1 }]}
                      />
                      <TouchableOpacity
                        onPress={openQrScanner}
                        style={[styles.lookupBtn, { backgroundColor: COLORS.forest }]}
                      >
                        <Camera size={14} color="#FFFFFF" />
                        <Text style={styles.verifyBtnText}>Scan</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => handleLookup()}
                        disabled={lookingUp}
                        style={styles.lookupBtn}
                      >
                        {lookingUp ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Search size={14} color="#FFFFFF" />
                            <Text style={styles.verifyBtnText}>Cek</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>

                    {lookupResult && (
                      <View style={styles.lookupCard}>
                        <Text style={styles.claimTitle}>
                          {lookupResult.voucher.offer_title}
                        </Text>
                        <Text style={styles.claimSub}>
                          Member: {lookupResult.voucher.member_name} • Kode:{' '}
                          {lookupResult.voucher.voucher_code}
                        </Text>
                        <Text style={styles.claimMeta}>
                          Cabang: {lookupResult.voucher.branch_name} • Status:{' '}
                          {lookupResult.voucher.status.toUpperCase()}
                        </Text>

                        {lookupResult.can_redeem ? (
                          <View style={{ gap: 8, marginTop: 8 }}>
                            <TextInput
                              value={upsell}
                              onChangeText={setUpsell}
                              placeholder="Pembelian tambahan sukarela (opsional, Rp)"
                              placeholderTextColor={COLORS.slate400}
                              keyboardType="numeric"
                              style={styles.input}
                            />
                            <TextInput
                              value={verifyNote}
                              onChangeText={setVerifyNote}
                              placeholder="Catatan serah terima kasir (opsional)"
                              placeholderTextColor={COLORS.slate400}
                              style={styles.input}
                            />
                            <TouchableOpacity
                              onPress={handleRedeem}
                              disabled={redeeming}
                              style={styles.verifyBtn}
                            >
                              {redeeming ? (
                                <ActivityIndicator color="#FFFFFF" />
                              ) : (
                                <Text style={styles.verifyBtnText}>
                                  Konfirmasi Manfaat Diserahkan
                                </Text>
                              )}
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <Text style={styles.warnText}>
                            {lookupResult.qr_expired
                              ? 'Voucher ini sudah kedaluwarsa dan tidak dapat ditukar.'
                              : 'Voucher ini sudah tidak berstatus aktif dan tidak dapat ditebus.'}
                          </Text>
                        )}
                      </View>
                    )}
                  </View>

                  {/* Recent Claims & Reservations */}
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Klaim & Reservasi Terbaru</Text>
                    {(data?.recent_claims || []).length === 0 ? (
                      <Text style={styles.emptySmall}>Belum ada klaim masuk.</Text>
                    ) : (
                      data!.recent_claims.slice(0, 20).map((cl) => (
                        <View key={cl.id} style={styles.claimRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.claimTitle}>
                              {cl.member_name} • {cl.voucher_code}
                            </Text>
                            <Text style={styles.claimSub}>{cl.offer_title}</Text>
                            <Text style={styles.claimMeta}>
                              {cl.branch_name} • {formatDateTimeId(cl.claimed_at)}
                            </Text>
                            {cl.voluntary_upsell_amount > 0 && (
                              <Text style={styles.upsellText}>
                                Tambahan sukarela:{' '}
                                {formatRupiah(cl.voluntary_upsell_amount)}
                              </Text>
                            )}
                          </View>
                          <View style={{ alignItems: 'flex-end', gap: 6 }}>
                            <View style={styles.statusChip}>
                              <Text style={styles.statusText}>
                                {cl.status.toUpperCase()}
                              </Text>
                            </View>
                            {cl.status === 'pending' && (
                              <View style={{ flexDirection: 'row', gap: 8 }}>
                                <TouchableOpacity
                                  onPress={() =>
                                    handleReservationDecision(cl.id, 'approve')
                                  }
                                >
                                  <CheckCircle2 size={22} color={COLORS.green} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                  onPress={() =>
                                    handleReservationDecision(cl.id, 'reject')
                                  }
                                >
                                  <XCircle size={22} color={COLORS.rose600} />
                                </TouchableOpacity>
                              </View>
                            )}
                          </View>
                        </View>
                      ))
                    )}
                  </View>
                </>
              )}

              {/* TAB 2: OFFERS */}
              {tab === 'offers' && (
                <>
                  {!isStaff && (
                    <TouchableOpacity
                      onPress={() => setShowAddOffer((v) => !v)}
                      style={styles.verifyBtn}
                    >
                      <Plus size={15} color="#FFFFFF" />
                      <Text style={styles.verifyBtnText}>Buat Penawaran Baru</Text>
                    </TouchableOpacity>
                  )}

                  {showAddOffer && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Program Manfaat Baru</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        {(['food', 'fun'] as const).map((cat) => (
                          <TouchableOpacity
                            key={cat}
                            onPress={() => setOffCat(cat)}
                            style={[
                              styles.miniPill,
                              offCat === cat && styles.miniPillActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniPillText,
                                offCat === cat && { color: '#FFFFFF' },
                              ]}
                            >
                              GRATOZ {cat.toUpperCase()}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      <TextInput
                        value={offTitle}
                        onChangeText={setOffTitle}
                        placeholder="Judul Program (mis. Gratis 1 Porsi Ayam Geprek)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={offBenefit}
                        onChangeText={setOffBenefit}
                        placeholder="Label Manfaat (mis. 1 Porsi Gratis Tanpa Syarat)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={offQuota}
                        onChangeText={setOffQuota}
                        placeholder="Total Kuota"
                        placeholderTextColor={COLORS.slate400}
                        keyboardType="number-pad"
                        style={styles.input}
                      />
                      <TextInput
                        value={offDesc}
                        onChangeText={setOffDesc}
                        placeholder="Deskripsi program..."
                        placeholderTextColor={COLORS.slate400}
                        multiline
                        style={[styles.input, { height: 74 }]}
                      />
                      <TouchableOpacity
                        onPress={createOffer}
                        disabled={savingOffer}
                        style={styles.verifyBtn}
                      >
                        <Text style={styles.verifyBtnText}>Ajukan Penawaran</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Daftar Program Mitra ({offers.length})
                    </Text>
                    {offers.map((o) => (
                      <SwipeToDismissRow
                        key={o.id}
                        disabled={isStaff}
                        dismissLabel="Arsipkan"
                        onDismiss={() => deleteOffer(o.id)}
                      >
                        <View style={styles.claimRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.claimTitle}>{o.title}</Text>
                            <Text style={styles.claimMeta}>
                              Kuota: {o.quota_remaining}/{o.quota_total} • Status:{' '}
                              {o.status.toUpperCase()}
                            </Text>
                          </View>
                          {!isStaff && (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              {(o.status === 'active' || o.status === 'paused') && (
                                <TouchableOpacity
                                  onPress={() => toggleOfferStatus(o)}
                                  style={styles.miniPill}
                                >
                                  <Text style={styles.miniPillText}>
                                    {o.status === 'active' ? 'Jeda' : 'Aktifkan'}
                                  </Text>
                                </TouchableOpacity>
                              )}
                              <TouchableOpacity onPress={() => void deleteOffer(o.id)} hitSlop={8}>
                                <Trash2 size={15} color={COLORS.rose600} />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      </SwipeToDismissRow>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 3: MENU MITRA */}
              {tab === 'menu' && (
                <>
                  <TouchableOpacity
                    onPress={() => setShowAddMenu((v) => !v)}
                    style={styles.verifyBtn}
                  >
                    <Plus size={15} color="#FFFFFF" />
                    <Text style={styles.verifyBtnText}>Tambah Menu Mitra</Text>
                  </TouchableOpacity>

                  {showAddMenu && (
                    <View style={styles.card}>
                      <Text style={styles.cardTitle}>Tambah Item Menu</Text>
                      <TextInput
                        value={menuName}
                        onChangeText={setMenuName}
                        placeholder="Nama Menu / Layanan"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <TextInput
                        value={menuCat}
                        onChangeText={setMenuCat}
                        placeholder="Kategori (mis. Makanan Utama)"
                        placeholderTextColor={COLORS.slate400}
                        style={styles.input}
                      />
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity
                          onPress={() => setMenuIsFree(true)}
                          style={[styles.miniPill, menuIsFree && styles.miniPillActive]}
                        >
                          <Text
                            style={[
                              styles.miniPillText,
                              menuIsFree && { color: '#FFFFFF' },
                            ]}
                          >
                            Menu Gratis (Rp 0)
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => setMenuIsFree(false)}
                          style={[
                            styles.miniPill,
                            !menuIsFree && styles.miniPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniPillText,
                              !menuIsFree && { color: '#FFFFFF' },
                            ]}
                          >
                            Menu Berbayar
                          </Text>
                        </TouchableOpacity>
                      </View>
                      {!menuIsFree && (
                        <TextInput
                          value={menuPrice}
                          onChangeText={setMenuPrice}
                          placeholder="Harga (Rp)"
                          placeholderTextColor={COLORS.slate400}
                          keyboardType="number-pad"
                          style={styles.input}
                        />
                      )}
                      <TouchableOpacity
                        onPress={createMenu}
                        disabled={savingMenu}
                        style={styles.verifyBtn}
                      >
                        <Text style={styles.verifyBtnText}>Simpan Menu</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>
                      Daftar Menu ({menuItems.length})
                    </Text>
                    {menuItems.map((m) => (
                      <SwipeToDismissRow
                        key={m.id}
                        dismissLabel="Arsipkan"
                        onDismiss={() => deleteMenu(m.id)}
                      >
                        <View style={styles.claimRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.claimTitle}>{m.name}</Text>
                            <Text style={styles.claimMeta}>
                              {m.category_label} •{' '}
                              {m.is_free ? 'GRATIS (Rp 0)' : formatRupiah(m.price)}
                            </Text>
                          </View>
                          <TouchableOpacity onPress={() => deleteMenu(m.id)} hitSlop={8}>
                            <Trash2 size={16} color={COLORS.rose600} />
                          </TouchableOpacity>
                        </View>
                      </SwipeToDismissRow>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 4: BRANCHES & STAFF */}
              {tab === 'branches' && (
                <>
                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>Cabang ({branches.length})</Text>
                      <TouchableOpacity
                        onPress={() => setShowAddBranch((v) => !v)}
                        style={styles.miniPill}
                      >
                        <Text style={styles.miniPillText}>+ Cabang</Text>
                      </TouchableOpacity>
                    </View>
                    {showAddBranch && (
                      <View style={{ gap: 8 }}>
                        <TextInput
                          value={brName}
                          onChangeText={setBrName}
                          placeholder="Nama Cabang"
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <TextInput
                          value={brCity}
                          onChangeText={setBrCity}
                          placeholder="Kota"
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <TextInput
                          value={brAddr}
                          onChangeText={setBrAddr}
                          placeholder="Alamat Lengkap"
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <TouchableOpacity onPress={createBranch} style={styles.verifyBtn}>
                          <Text style={styles.verifyBtnText}>Simpan Cabang</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {branches.map((b, idx) => (
                      <SwipeToDismissRow
                        key={b.id}
                        disabled={isStaff || idx === 0}
                        dismissLabel="Arsipkan"
                        onDismiss={() => deleteBranch(b.id)}
                      >
                        <View style={styles.claimRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.claimTitle}>{b.name}</Text>
                            <Text style={styles.claimMeta}>
                              {b.city} • {b.address}
                            </Text>
                          </View>
                          {!isStaff && idx > 0 && (
                            <TouchableOpacity onPress={() => void deleteBranch(b.id)} hitSlop={8}>
                              <Trash2 size={15} color={COLORS.rose600} />
                            </TouchableOpacity>
                          )}
                        </View>
                      </SwipeToDismissRow>
                    ))}
                  </View>

                  <View style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle}>
                        Staf Kasir ({staffList.length})
                      </Text>
                      <TouchableOpacity
                        onPress={() => setShowAddStaff((v) => !v)}
                        style={styles.miniPill}
                      >
                        <Text style={styles.miniPillText}>+ Staf</Text>
                      </TouchableOpacity>
                    </View>
                    {showAddStaff && (
                      <View style={{ gap: 8 }}>
                        <TextInput
                          value={stName}
                          onChangeText={setStName}
                          placeholder="Nama Petugas Kasir"
                          placeholderTextColor={COLORS.slate400}
                          style={styles.input}
                        />
                        <TextInput
                          value={stEmail}
                          onChangeText={setStEmail}
                          placeholder="Email Login Staf"
                          placeholderTextColor={COLORS.slate400}
                          autoCapitalize="none"
                          style={styles.input}
                        />
                        <TextInput
                          value={stPass}
                          onChangeText={setStPass}
                          placeholder="Password (min. 8 karakter)"
                          placeholderTextColor={COLORS.slate400}
                          secureTextEntry
                          style={styles.input}
                        />
                        <TouchableOpacity onPress={createStaff} style={styles.verifyBtn}>
                          <Text style={styles.verifyBtnText}>Tambah Staf</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {staffList.map((s) => (
                      <View key={s.id} style={styles.claimRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.claimTitle}>{s.user?.name}</Text>
                          <Text style={styles.claimMeta}>
                            {s.role_label} • {s.user?.email}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={() => toggleStaffActive(s)}
                          style={[
                            styles.miniPill,
                            s.is_active && styles.miniPillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.miniPillText,
                              s.is_active && { color: '#FFFFFF' },
                            ]}
                          >
                            {s.is_active ? 'Aktif' : 'Nonaktif'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 5: PARTNER PROFILE & QR */}
              {tab === 'profile' && activePartner && (
                <>
                  <View style={styles.card}>
                    <Text style={styles.cardTitle}>Profil Publik Mitra</Text>
                    <TextInput
                      value={pName}
                      onChangeText={setPName}
                      placeholder="Nama Usaha"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                    <TextInput
                      value={pType}
                      onChangeText={setPType}
                      placeholder="Jenis Usaha (mis. Restoran Keluarga)"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                    <TextInput
                      value={pPhone}
                      onChangeText={setPPhone}
                      placeholder="Telepon / WhatsApp"
                      placeholderTextColor={COLORS.slate400}
                      style={styles.input}
                    />
                    <TextInput
                      value={pDesc}
                      onChangeText={setPDesc}
                      placeholder="Deskripsi Mitra"
                      placeholderTextColor={COLORS.slate400}
                      multiline
                      style={[styles.input, { height: 78 }]}
                    />
                    <TouchableOpacity
                      onPress={saveProfile}
                      disabled={savingProfile}
                      style={styles.verifyBtn}
                    >
                      <Text style={styles.verifyBtnText}>Simpan Profil Mitra</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={[styles.card, { alignItems: 'center' }]}>
                    <Text style={styles.cardTitle}>QR Resmi Profil Mitra</Text>
                    <View style={styles.qrWrap}>
                      <QRCode
                        value={`${WEB_ORIGIN}/partners/${activePartner.slug}`}
                        size={168}
                      />
                    </View>
                    {isOwner && (
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(
                          [
                            { id: 'gratoz', label: 'Logo GRATOZ' },
                            { id: 'partner', label: 'Logo Mitra' },
                            { id: 'none', label: 'Polos' },
                          ] as const
                        ).map((m) => {
                          const active =
                            (activePartner.qr_logo_mode || 'gratoz') === m.id;
                          return (
                            <TouchableOpacity
                              key={m.id}
                              onPress={() => updateQrMode(m.id)}
                              style={[
                                styles.miniPill,
                                active && styles.miniPillActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.miniPillText,
                                  active && { color: '#FFFFFF' },
                                ]}
                              >
                                {m.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                    <TouchableOpacity
                      onPress={() =>
                        Share.share({
                          message: `Kunjungi profil resmi ${activePartner.name} di GRATOZ: ${WEB_ORIGIN}/partners/${activePartner.slug}`,
                        })
                      }
                      style={[styles.verifyBtn, { width: '100%' }]}
                    >
                      <Share2 size={14} color="#FFFFFF" />
                      <Text style={styles.verifyBtnText}>Bagikan QR & Link Mitra</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          )}
        </>
      )}

      <Modal
        visible={scannerOpen}
        animationType="slide"
        onRequestClose={() => setScannerOpen(false)}
      >
        <View style={styles.scannerRoot}>
          <View style={[styles.scannerHeader, { paddingTop: Math.max(insets.top + 8, 16) }]}>
            <TouchableOpacity
              onPress={() => setScannerOpen(false)}
              style={styles.backBtn}
            >
              <ArrowLeft size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.headerTitle}>Scan QR Voucher Member</Text>
              <Text style={styles.headerSub}>
                Arahkan kamera ke QR pada layar member GRATOZ
              </Text>
            </View>
          </View>
          <View style={styles.scannerCameraWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data: scannedData }) => {
                if (scannedOnce || !scannedData) return;
                setScannedOnce(true);
                const cleaned = scannedData.trim();
                setCode(cleaned);
                setScannerOpen(false);
                handleLookup(cleaned);
              }}
            />
            <View style={styles.scannerFrame} />
          </View>
        </View>
      </Modal>

      <Modal
        visible={trashOpen}
        animationType="slide"
        onRequestClose={() => setTrashOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: '#F8FAFC', paddingTop: insets.top + 10 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 16,
              paddingBottom: 12,
              borderBottomWidth: 1,
              borderBottomColor: '#E2E8F0',
              backgroundColor: '#FFFFFF',
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#0F172A' }}>
              Arsip Data Terhapus
            </Text>
            <TouchableOpacity onPress={() => setTrashOpen(false)} style={{ padding: 6 }}>
              <X size={20} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
            {trashLoading ? (
              <>
                <ListRowSkeleton />
                <ListRowSkeleton />
              </>
            ) : trashData.offers.length +
                trashData.branches.length +
                trashData.menu_items.length ===
              0 ? (
              <View style={[styles.card, { alignItems: 'center', paddingVertical: 28 }]}>
                <RotateCcw size={28} color={COLORS.green} />
                <Text style={[styles.cardTitle, { marginTop: 8 }]}>Arsip Kosong</Text>
                <Text style={styles.claimMeta}>
                  Penawaran, cabang, atau menu yang diarsipkan dapat dipulihkan dari sini.
                </Text>
              </View>
            ) : (
              <>
                {trashData.offers.map((o) => (
                  <View key={`to-${o.id}`} style={styles.claimRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.claimTitle}>{o.title}</Text>
                      <Text style={styles.claimMeta}>Penawaran • {o.benefit_label || 'Gratis'}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => void restoreTrashItem('offers', o.id, o.title)}
                      style={styles.miniPill}
                    >
                      <Text style={styles.miniPillText}>Pulihkan</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {trashData.branches.map((b) => (
                  <View key={`tb-${b.id}`} style={styles.claimRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.claimTitle}>{b.name}</Text>
                      <Text style={styles.claimMeta}>Cabang • {b.city || ''}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => void restoreTrashItem('branches', b.id, b.name)}
                      style={styles.miniPill}
                    >
                      <Text style={styles.miniPillText}>Pulihkan</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {trashData.menu_items.map((m) => (
                  <View key={`tm-${m.id}`} style={styles.claimRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.claimTitle}>{m.name}</Text>
                      <Text style={styles.claimMeta}>Menu • {m.category_label || ''}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => void restoreTrashItem('menu-items', m.id, m.name)}
                      style={styles.miniPill}
                    >
                      <Text style={styles.miniPillText}>Pulihkan</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { color: '#FFFFFF', fontSize: 17, fontWeight: '900' },
  headerSub: { color: '#CBD5E1', fontSize: 11 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 10,
  },
  gateTitle: { fontSize: 17, fontWeight: '900', color: COLORS.slate900 },
  gateSub: {
    fontSize: 13,
    color: COLORS.slate500,
    textAlign: 'center',
    lineHeight: 19,
  },
  gateBtn: {
    marginTop: 6,
    backgroundColor: COLORS.green,
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderRadius: 12,
  },
  gateBtnText: { color: '#FFFFFF', fontWeight: '800' },

  tabsStrip: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
    paddingVertical: 8,
  },
  tabPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 99,
    backgroundColor: COLORS.slate100,
  },
  tabPillActive: { backgroundColor: COLORS.forest },
  tabPillText: { fontSize: 12, fontWeight: '800', color: COLORS.slate600 },
  tabPillTextActive: { color: '#FFFFFF' },

  body: { padding: 14, gap: 12, paddingBottom: 40 },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: {
    width: '48.3%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    ...SHADOWS.xs,
  },
  kpiVal: { fontSize: 21, fontWeight: '900', color: COLORS.slate900 },
  kpiLabel: { fontSize: 11, color: COLORS.slate500, fontWeight: '600', marginTop: 2 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    gap: 10,
    ...SHADOWS.xs,
  },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTitle: { fontSize: 14.5, fontWeight: '800', color: COLORS.slate900 },
  input: {
    backgroundColor: COLORS.slate50,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    color: COLORS.slate900,
  },
  lookupBtn: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  lookupCard: {
    backgroundColor: '#F7FAF8',
    borderWidth: 1,
    borderColor: COLORS.emerald200,
    borderRadius: 14,
    padding: 12,
    gap: 3,
  },
  warnText: { fontSize: 12, fontWeight: '700', color: COLORS.rose600, marginTop: 4 },
  verifyBtn: {
    backgroundColor: COLORS.green,
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  verifyBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  emptySmall: { fontSize: 12.5, color: COLORS.slate400 },
  claimRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.slate100,
  },
  claimTitle: { fontSize: 13, fontWeight: '800', color: COLORS.slate900 },
  claimSub: { fontSize: 12, color: COLORS.slate700, marginTop: 1 },
  claimMeta: { fontSize: 11, color: COLORS.slate500, marginTop: 2 },
  upsellText: { fontSize: 11, fontWeight: '700', color: COLORS.green, marginTop: 2 },
  statusChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 99,
    backgroundColor: COLORS.slate100,
  },
  statusText: { fontSize: 10, fontWeight: '800', color: COLORS.slate700 },
  miniPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: COLORS.slate200,
    backgroundColor: '#FFFFFF',
  },
  miniPillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  miniPillText: { fontSize: 11.5, fontWeight: '800', color: COLORS.slate700 },
  qrWrap: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
  },
  scannerRoot: { flex: 1, backgroundColor: '#020617' },
  scannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 14,
    backgroundColor: COLORS.forest,
  },
  scannerCameraWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  scannerFrame: {
    width: 240,
    height: 240,
    borderRadius: 24,
    borderWidth: 3,
    borderColor: '#4ADE80',
    backgroundColor: 'transparent',
  },
});
