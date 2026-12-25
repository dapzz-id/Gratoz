import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  Gift,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { apiRequest, getAuthToken } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerMenuItem, PartnerSummary } from '../types/gratoz';
import { formatRupiah } from '../utils/format';

interface PartnerMenuSectionProps {
  partner: PartnerSummary;
  canEdit: boolean;
}

const MENU_CATEGORIES = [
  'Makanan',
  'Minuman',
  'Paket',
  'Snack',
  'Tambahan',
  'Room Karaoke',
  'Meja Biliar',
  'Tiket Masuk',
  'Layanan Spa',
  'Lainnya',
];

export function PartnerMenuSection({ partner, canEdit }: PartnerMenuSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<PartnerMenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PartnerMenuItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('Makanan');
  const [formPrice, setFormPrice] = useState('15000');
  const [formIsFree, setFormIsFree] = useState(false);
  const [formBadge, setFormBadge] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formImage, setFormImage] = useState('');
  const [formAvailable, setFormAvailable] = useState(true);

  const photoInputRef = useRef<HTMLInputElement>(null);

  const loadMenu = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ menu_items: PartnerMenuItem[] }>(
        `/business/menu-items?partner_id=${partner.id}`
      );
      setItems(res.menu_items || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat daftar menu', 'error');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [partner.id, showToast]);

  useEffect(() => {
    loadMenu();
    setFilter('all');
    setSearch('');
    setConfirmDeleteId(null);
  }, [loadMenu]);

  const freeCount = useMemo(() => items.filter((i) => i.is_free).length, [items]);
  const paidCount = useMemo(() => items.filter((i) => !i.is_free).length, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filter === 'free' && !item.is_free) return false;
      if (filter === 'paid' && item.is_free) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category_label.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.badge_text || '').toLowerCase().includes(q)
      );
    });
  }, [items, filter, search]);

  const freeItems = useMemo(() => filteredItems.filter((i) => i.is_free), [filteredItems]);
  const paidItems = useMemo(() => filteredItems.filter((i) => !i.is_free), [filteredItems]);

  const openAddModal = (presetFree = false) => {
    setEditingItem(null);
    setFormName('');
    setFormCategory(partner.category_focus === 'fun' ? 'Tiket Masuk' : 'Makanan');
    setFormPrice(presetFree ? '15000' : '20000');
    setFormIsFree(presetFree);
    setFormBadge(presetFree ? 'GRATIS GRATOZ' : '');
    setFormDesc('');
    setFormImage('');
    setFormAvailable(true);
    setModalOpen(true);
  };

  const openEditModal = (item: PartnerMenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category_label || 'Makanan');
    setFormPrice(String(item.price));
    setFormIsFree(item.is_free);
    setFormBadge(item.badge_text || '');
    setFormDesc(item.description || '');
    setFormImage(item.image_url || '');
    setFormAvailable(item.is_available);
    setModalOpen(true);
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      const token = getAuthToken();
      const base = (import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '');
      const resp = await fetch(`${base}/business/menu-items/photo`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: fd,
      });
      const json = (await resp.json()) as { url?: string; message?: string };
      if (!resp.ok || !json.url) {
        throw new Error(json.message || 'Gagal mengunggah foto menu');
      }
      setFormImage(json.url);
      showToast('Foto menu berhasil diunggah.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengunggah foto menu', 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Math.max(0, Number(formPrice.replace(/\D/g, '')) || 0);
    setSaving(true);
    try {
      if (editingItem) {
        const res = await apiRequest<{ message: string; menu_item: PartnerMenuItem }>(
          `/business/menu-items/${editingItem.id}`,
          {
            method: 'PATCH',
            body: JSON.stringify({
              name: formName.trim(),
              category_label: formCategory.trim() || 'Makanan',
              description: formDesc.trim() || null,
              price: numericPrice,
              is_free: formIsFree,
              badge_text: formBadge.trim() || null,
              image_url: formImage.trim() || null,
              is_available: formAvailable,
            }),
          }
        );
        setItems((prev) => prev.map((it) => (it.id === res.menu_item.id ? res.menu_item : it)));
        showToast(res.message, 'success');
      } else {
        const res = await apiRequest<{ message: string; menu_item: PartnerMenuItem }>(
          '/business/menu-items',
          {
            method: 'POST',
            body: JSON.stringify({
              partner_id: partner.id,
              name: formName.trim(),
              category_label: formCategory.trim() || 'Makanan',
              description: formDesc.trim() || null,
              price: numericPrice,
              is_free: formIsFree,
              badge_text: formBadge.trim() || null,
              image_url: formImage.trim() || null,
              is_available: formAvailable,
            }),
          }
        );
        setItems((prev) => [...prev, res.menu_item]);
        showToast(res.message, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan menu', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailable = async (item: PartnerMenuItem) => {
    try {
      const res = await apiRequest<{ menu_item: PartnerMenuItem }>(
        `/business/menu-items/${item.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ is_available: !item.is_available }),
        }
      );
      setItems((prev) => prev.map((it) => (it.id === item.id ? res.menu_item : it)));
      showToast(
        res.menu_item.is_available
          ? `${item.name} ditandai tersedia.`
          : `${item.name} ditandai habis / nonaktif.`,
        'info'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status menu', 'error');
    }
  };

  const handleDelete = async (item: PartnerMenuItem) => {
    try {
      const res = await apiRequest<{ message: string }>(`/business/menu-items/${item.id}`, {
        method: 'DELETE',
      });
      setItems((prev) => prev.filter((it) => it.id !== item.id));
      setConfirmDeleteId(null);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus menu', 'error');
    }
  };

  const renderMenuCard = (item: PartnerMenuItem) => {
    const isConfirming = confirmDeleteId === item.id;
    return (
      <div
        key={item.id}
        className={`rounded-2xl border p-3 transition shadow-[0_2px_10px_-6px_rgba(15,23,42,0.16)] ${
          item.is_free
            ? 'bg-gradient-to-br from-[#F4FCF8] via-white to-white border-emerald-200/90'
            : 'bg-white border-slate-200/80'
        } ${!item.is_available ? 'opacity-65' : ''}`}
      >
        <div className="flex gap-3">
          {/* Thumbnail */}
          <div className="relative w-[78px] h-[78px] sm:w-[88px] sm:h-[88px] rounded-xl overflow-hidden bg-slate-100 border border-slate-200/70 shrink-0 flex items-center justify-center">
            {item.image_url ? (
              <img
                src={item.image_url}
                alt={item.name}
                className="w-full h-full object-cover"
              />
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

          {/* Info */}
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
                {!item.is_available && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-[9px] font-extrabold">
                    Habis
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

            {/* Price Row + Quick Actions */}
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

              {canEdit && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleAvailable(item)}
                    title={item.is_available ? 'Tandai Habis' : 'Tandai Tersedia'}
                    className={`px-2 py-1 rounded-full text-[9.5px] font-extrabold border cursor-pointer transition ${
                      item.is_available
                        ? 'bg-emerald-50 text-[#044B2F] border-emerald-200 hover:bg-emerald-100'
                        : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                    }`}
                  >
                    {item.is_available ? 'Tersedia' : 'Habis'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label={`Ubah ${item.name}`}
                    className="w-6.5 h-6.5 rounded-full bg-slate-100 hover:bg-emerald-50 text-slate-600 hover:text-[#0B7A4B] flex items-center justify-center cursor-pointer transition"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {isConfirming ? (
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      className="px-2 py-1 rounded-full bg-rose-600 text-white text-[9.5px] font-extrabold cursor-pointer"
                    >
                      Hapus?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={`Hapus ${item.name}`}
                      className="w-6.5 h-6.5 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-500 hover:text-rose-600 flex items-center justify-center cursor-pointer transition"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const previewNumericPrice = Math.max(0, Number(formPrice.replace(/\D/g, '')) || 0);

  return (
    <div className="space-y-3">
      {/* Summary Micro KPI Row */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-2.5 text-center">
          <p className="text-[9.5px] font-bold uppercase tracking-wide text-slate-500">
            Total Menu
          </p>
          <p className="text-lg font-extrabold text-slate-900 leading-tight mt-0.5">
            {items.length}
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

      {/* Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-extrabold text-[13.5px] sm:text-sm text-slate-900 flex items-center gap-1.5">
              <UtensilsCrossed className="w-4 h-4 text-[#0B7A4B]" />
              Daftar Menu {partner.name}
            </h3>
            <p className="text-[10.5px] text-slate-500">
              Menampilkan menu gratis (Rp 0) dan menu berbayar khusus profil mitra
            </p>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => openAddModal(false)}
              className="gratoz-press px-3 py-1.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0 shadow-xs cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Menu
            </button>
          )}
        </div>

        {/* Search + Filter Pills */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama menu atau kategori..."
              className="w-full pl-8 pr-3 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:bg-white transition"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {(
              [
                { key: 'all', label: `Semua (${items.length})` },
                { key: 'free', label: `Gratis (${freeCount})` },
                { key: 'paid', label: `Berbayar (${paidCount})` },
              ] as const
            ).map((pill) => {
              const active = filter === pill.key;
              return (
                <button
                  key={pill.key}
                  type="button"
                  onClick={() => setFilter(pill.key)}
                  className={`gratoz-press px-3 py-1.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap cursor-pointer transition ${
                    active
                      ? pill.key === 'paid'
                        ? 'bg-slate-900 text-white'
                        : 'bg-[#0B7A4B] text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Menu Content */}
      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[102px] rounded-2xl bg-white border border-slate-200/60 animate-pulse"
            />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-6 text-center space-y-2">
          <UtensilsCrossed className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-xs font-extrabold text-slate-700">
            Belum ada menu yang sesuai filter
          </p>
          <p className="text-[11px] text-slate-500">
            Tambahkan menu gratis maupun berbayar agar profil usaha terlihat lengkap.
          </p>
          {canEdit && (
            <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => openAddModal(true)}
                className="gratoz-press px-3.5 py-1.5 rounded-full bg-emerald-50 text-[#0B7A4B] border border-emerald-200 text-[11px] font-extrabold cursor-pointer"
              >
                + Menu Gratis (Rp 0)
              </button>
              <button
                type="button"
                onClick={() => openAddModal(false)}
                className="gratoz-press px-3.5 py-1.5 rounded-full bg-[#0B7A4B] text-white text-[11px] font-extrabold cursor-pointer"
              >
                + Menu Berbayar
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Free Menu Section */}
          {(filter === 'all' || filter === 'free') && freeItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-extrabold text-[#044B2F] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#0B7A4B]" />
                  Menu Gratis GRATOZ
                  <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[9.5px] font-extrabold">
                    Rp 0
                  </span>
                </h4>
                <span className="text-[10px] font-semibold text-slate-500">
                  {freeItems.length} menu
                </span>
              </div>
              <div className="space-y-2">{freeItems.map(renderMenuCard)}</div>
            </div>
          )}

          {/* Paid Menu Section */}
          {(filter === 'all' || filter === 'paid') && paidItems.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h4 className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-amber-600" />
                  Menu Berbayar Reguler
                </h4>
                <span className="text-[10px] font-semibold text-slate-500">
                  {paidItems.length} menu
                </span>
              </div>
              <div className="space-y-2">{paidItems.map(renderMenuCard)}</div>
            </div>
          )}
        </div>
      )}

      {/* Honest Note */}
      <div className="rounded-2xl bg-[#FFFBEA] border border-[#F5E199] px-3.5 py-2.5 text-[10.5px] text-amber-950/90 leading-relaxed">
        <strong>Catatan Profil:</strong> Daftar menu gratis (harga normal dicoret menjadi{' '}
        <strong>Rp 0</strong>) dan menu berbayar ini hanya ditampilkan di halaman{' '}
        <strong>Profil Mitra</strong>. Penawaran gratis di beranda member tetap tidak mewajibkan pembelian menu lain.
      </div>

      {/* Add / Edit Menu Modal */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup form menu"
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 w-full h-full bg-slate-950/50 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">
                  {editingItem ? 'Ubah Menu' : 'Tambah Menu Baru'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-4 overflow-y-auto no-scrollbar space-y-3 text-xs">
                {/* Price Type Switch */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setFormIsFree(false)}
                    className={`py-2 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${
                      !formIsFree
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Menu Berbayar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFormIsFree(true);
                      if (!formBadge) setFormBadge('GRATIS GRATOZ');
                    }}
                    className={`py-2 rounded-xl text-[11px] font-extrabold cursor-pointer transition ${
                      formIsFree
                        ? 'bg-[#0B7A4B] text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Menu Gratis (Rp 0)
                  </button>
                </div>

                {/* Photo Upload */}
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
                    {formImage ? (
                      <img src={formImage} alt="Preview menu" className="w-full h-full object-cover" />
                    ) : (
                      <Utensils className="w-6 h-6 text-slate-300" />
                    )}
                  </div>
                  <div className="space-y-1">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingPhoto}
                      onClick={() => photoInputRef.current?.click()}
                      className="gratoz-press px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {uploadingPhoto ? 'Mengunggah...' : formImage ? 'Ganti Foto Menu' : 'Upload Foto Menu'}
                    </button>
                    <p className="text-[10px] text-slate-400">Opsional • JPG/PNG/WebP maks. 5 MB</p>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Menu</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Es Teh Manis Segar"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kategori</label>
                    <select
                      value={formCategory}
                      onChange={(e) => setFormCategory(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-[#0B7A4B]"
                    >
                      {MENU_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      {formIsFree ? 'Harga Normal (Dicoret)' : 'Harga Menu (Rp)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      placeholder="10000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>

                {/* Live Price Preview */}
                <div
                  className={`rounded-xl px-3 py-2 border flex items-center justify-between ${
                    formIsFree
                      ? 'bg-emerald-50/80 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span className="text-[10.5px] font-bold text-slate-600">Preview Harga:</span>
                  <span className="flex items-baseline gap-1.5">
                    {formIsFree ? (
                      <>
                        {previewNumericPrice > 0 && (
                          <span className="text-[11px] font-semibold text-slate-400 line-through">
                            {formatRupiah(previewNumericPrice)}
                          </span>
                        )}
                        <span className="text-sm font-extrabold text-[#0B7A4B]">Rp 0</span>
                      </>
                    ) : (
                      <span className="text-sm font-extrabold text-slate-900">
                        {formatRupiah(previewNumericPrice)}
                      </span>
                    )}
                  </span>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Label Badge (Opsional)
                  </label>
                  <input
                    type="text"
                    value={formBadge}
                    onChange={(e) => setFormBadge(e.target.value)}
                    placeholder={formIsFree ? 'GRATIS GRATOZ' : 'Terlaris / Favorit'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Deskripsi (Opsional)</label>
                  <textarea
                    rows={2}
                    value={formDesc}
                    onChange={(e) => setFormDesc(e.target.value)}
                    placeholder="Deskripsi singkat bahan, porsi, atau rasa menu..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center transition ${
                      formAvailable
                        ? 'bg-[#0B7A4B] border-[#0B7A4B] text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {formAvailable && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <input
                    type="checkbox"
                    checked={formAvailable}
                    onChange={(e) => setFormAvailable(e.target.checked)}
                    className="hidden"
                  />
                  <span className="font-bold text-slate-800">Menu tersedia untuk dipesan</span>
                </label>

                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold text-xs shadow-md cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan Menu' : 'Tambahkan Menu'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
