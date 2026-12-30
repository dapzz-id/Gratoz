import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, Store, Tag, Trash2, Utensils, X } from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ListRowSkeleton } from './Skeleton';

interface TrashedOffer {
  id: number;
  title: string;
  benefit_label?: string;
  deleted_at?: string;
}

interface TrashedBranch {
  id: number;
  name: string;
  city?: string;
  address?: string;
  deleted_at?: string;
}

interface TrashedMenuItem {
  id: number;
  name: string;
  category_label?: string;
  deleted_at?: string;
}

interface PartnerTrashModalProps {
  open: boolean;
  onClose: () => void;
  onRestored: () => void;
}

export function PartnerTrashModal({ open, onClose, onRestored }: PartnerTrashModalProps) {
  const { mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const [loading, setLoading] = useState(false);
  const [restoringKey, setRestoringKey] = useState<string | null>(null);
  const [offers, setOffers] = useState<TrashedOffer[]>([]);
  const [branches, setBranches] = useState<TrashedBranch[]>([]);
  const [menuItems, setMenuItems] = useState<TrashedMenuItem[]>([]);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        offers?: TrashedOffer[];
        branches?: TrashedBranch[];
        menu_items?: TrashedMenuItem[];
      }>('/business/trash');
      setOffers(res.offers || []);
      setBranches(res.branches || []);
      setMenuItems(res.menu_items || []);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat arsip terhapus', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      void loadTrash();
    }
  }, [open]);

  if (!open || typeof document === 'undefined') return null;

  const restoreItem = async (
    kind: 'offers' | 'branches' | 'menu-items',
    id: number,
    label: string
  ) => {
    const key = `${kind}-${id}`;
    setRestoringKey(key);
    try {
      await apiRequest(`/business/${kind}/${id}/restore`, { method: 'POST' });
      showToast(`${label} berhasil dipulihkan.`, 'success');
      await loadTrash();
      onRestored();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memulihkan data', 'error');
    } finally {
      setRestoringKey(null);
    }
  };

  const totalCount = offers.length + branches.length + menuItems.length;

  return createPortal(
    <div
      className={`${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs`}
      role="dialog"
      aria-modal="true"
      aria-label="Arsip Data Terhapus Mitra"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-[#F7FAF8]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
              <Trash2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                Arsip Data Terhapus ({totalCount})
              </h3>
              <p className="text-[11px] text-slate-500">
                Data riwayat voucher tetap aman dan dapat dipulihkan kapan saja.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup arsip"
            className="w-8 h-8 rounded-full hover:bg-slate-200/60 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3].map((i) => (
                <ListRowSkeleton key={i} />
              ))}
            </div>
          ) : totalCount === 0 ? (
            <div className="py-10 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#0B7A4B] flex items-center justify-center mx-auto">
                <RotateCcw className="w-5 h-5" />
              </div>
              <p className="text-sm font-extrabold text-slate-800">Arsip Kosong</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Penawaran, cabang, atau menu yang Anda arsipkan akan muncul di sini agar bisa dipulihkan kembali.
              </p>
            </div>
          ) : (
            <>
              {offers.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    Penawaran ({offers.length})
                  </p>
                  {offers.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{o.title}</p>
                        {o.benefit_label && (
                          <p className="text-[11px] text-[#0B7A4B] font-semibold truncate">
                            {o.benefit_label}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={restoringKey === `offers-${o.id}`}
                        onClick={() => void restoreItem('offers', o.id, o.title)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-emerald-300 text-[#0B7A4B] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Pulihkan
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {branches.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Store className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    Cabang ({branches.length})
                  </p>
                  {branches.map((b) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{b.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {b.city || b.address || 'Cabang Mitra'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={restoringKey === `branches-${b.id}`}
                        onClick={() => void restoreItem('branches', b.id, b.name)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-emerald-300 text-[#0B7A4B] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Pulihkan
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {menuItems.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5 text-[#0B7A4B]" />
                    Menu Mitra ({menuItems.length})
                  </p>
                  {menuItems.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-900 truncate">{m.name}</p>
                        {m.category_label && (
                          <p className="text-[11px] text-slate-500 truncate">{m.category_label}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={restoringKey === `menu-items-${m.id}`}
                        onClick={() => void restoreItem('menu-items', m.id, m.name)}
                        className="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-emerald-300 text-[#0B7A4B] text-[11px] font-extrabold inline-flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Pulihkan
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>,
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
  );
}
