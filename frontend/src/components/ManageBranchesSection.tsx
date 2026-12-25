import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Clock,
  Info,
  MapPin,
  Phone,
  Plus,
  Store,
  Utensils,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerBranch, PartnerSummary } from '../types/gratoz';

interface ManageBranchesSectionProps {
  partner: PartnerSummary | null;
  branches: PartnerBranch[];
  filteredBranches: PartnerBranch[];
  pagedBranches: PartnerBranch[];
  canManage: boolean;
  onRefresh: () => void;
  onOpenProfile: () => void;
  onOpenPerformance: () => void;
  onSelectBranchPerformance: (branchId: number) => void;
  searchBar: React.ReactNode;
  pagination: React.ReactNode;
  staffSection: React.ReactNode;
  branchesSectionRef: React.RefObject<HTMLDivElement | null>;
}

export function ManageBranchesSection({
  partner,
  branches,
  filteredBranches,
  pagedBranches,
  canManage,
  onRefresh,
  onOpenProfile,
  onOpenPerformance,
  onSelectBranchPerformance,
  searchBar,
  pagination,
  staffSection,
  branchesSectionRef,
}: ManageBranchesSectionProps) {
  const { isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingBranch, setEditingBranch] = useState<PartnerBranch | null>(null);
  const [saving, setSaving] = useState(false);

  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('Bekasi');
  const [formHours, setFormHours] = useState('08:00 - 22:00');
  const [formPhone, setFormPhone] = useState('');

  const activeCount = branches.filter((b) => b.is_active).length;
  const primaryBranchId = branches[0]?.id;
  const partnerImage = partner?.logo_url || partner?.cover_url || '/images/ayam-geprek.jpg';

  const openCreateModal = () => {
    setEditingBranch(null);
    setFormName('');
    setFormAddress('');
    setFormCity(branches[0]?.city || 'Bekasi');
    setFormHours('08:00 - 22:00');
    setFormPhone(partner?.phone || '');
    setModalMode('create');
  };

  const openEditModal = (branch: PartnerBranch) => {
    setEditingBranch(branch);
    setFormName(branch.name);
    setFormAddress(branch.address);
    setFormCity(branch.city);
    setFormHours(branch.operating_hours || '08:00 - 22:00');
    setFormPhone(branch.phone || '');
    setModalMode('edit');
  };

  const handleToggleBranch = async (branch: PartnerBranch) => {
    if (!canManage) {
      showToast('Hanya pemilik mitra yang dapat mengubah status cabang.', 'info');
      return;
    }
    setTogglingId(branch.id);
    try {
      const res = await apiRequest<{ message: string }>(`/business/branches/${branch.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !branch.is_active }),
      });
      showToast(res.message, 'success');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status cabang', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partner && modalMode === 'create') return;
    setSaving(true);
    try {
      if (modalMode === 'create' && partner) {
        const res = await apiRequest<{ message: string }>('/business/branches', {
          method: 'POST',
          body: JSON.stringify({
            partner_id: partner.id,
            name: formName.trim(),
            address: formAddress.trim(),
            city: formCity.trim(),
            operating_hours: formHours.trim() || '10:00 - 22:00',
            phone: formPhone.trim() || null,
          }),
        });
        showToast(res.message, 'success');
      } else if (modalMode === 'edit' && editingBranch) {
        const res = await apiRequest<{ message: string }>(`/business/branches/${editingBranch.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: formName.trim(),
            address: formAddress.trim(),
            city: formCity.trim(),
            operating_hours: formHours.trim() || '10:00 - 22:00',
            phone: formPhone.trim() || null,
          }),
        });
        showToast(res.message, 'success');
      }
      setModalMode('closed');
      onRefresh();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan data cabang', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div key="biz-tab-branches" className="gratoz-page-enter space-y-3">
      {/* Emerald Wave Hero Banner: Kelola Cabang */}
      <section
        className={`relative overflow-hidden text-white flex items-center justify-between gap-2.5 shadow-[0_12px_26px_-14px_rgba(4,75,47,0.5)] ${
          isMobileView ? 'rounded-[20px] px-3.5 py-3.5 min-h-[100px]' : 'rounded-3xl px-6 py-5 min-h-[120px]'
        }`}
        style={{
          background: 'linear-gradient(122deg, #045A38 0%, #097A4B 48%, #0E9A5C 84%, #18B46C 100%)',
        }}
      >
        <svg
          viewBox="0 0 420 112"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="branchWave1" x1="140" y1="0" x2="420" y2="112" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#4ADE80" stopOpacity="0.46" />
            </linearGradient>
            <linearGradient id="branchWave2" x1="0" y1="112" x2="260" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#023F27" stopOpacity="0.52" />
              <stop offset="100%" stopColor="#065F3B" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 80C80 100 175 62 280 86C344 100 388 54 420 28V112H0V80Z" fill="url(#branchWave1)" />
          <path d="M0 0H120C82 22 50 62 0 104V0Z" fill="url(#branchWave2)" />
        </svg>

        <div className="relative z-10 flex items-center gap-3 min-w-0 flex-1">
          <div
            className={`${
              isMobileView ? 'w-12 h-12' : 'w-14 h-14'
            } rounded-full bg-white shadow-md ring-2 ring-emerald-200/70 flex items-center justify-center shrink-0`}
          >
            <Store className={`${isMobileView ? 'w-6 h-6' : 'w-7 h-7'} text-[#044B2F] stroke-[2.1]`} />
          </div>
          <div className="min-w-0 space-y-0.5">
            <h2
              className={`${
                isMobileView ? 'text-[17.5px]' : 'text-[22px]'
              } font-extrabold leading-tight tracking-tight text-white`}
            >
              Kelola Cabang
            </h2>
            <p
              className={`${
                isMobileView ? 'text-[10px] max-w-[200px]' : 'text-xs max-w-md'
              } text-emerald-50/95 leading-snug`}
            >
              Atur dan kelola semua cabang usaha Anda, lengkap dengan lokasi, kontak, jam operasional, dan status aktif.
            </p>
          </div>
        </div>

        {/* Storefront + Red Pin SVG Sticker */}
        <svg
          width={isMobileView ? '74' : '94'}
          height={isMobileView ? '60' : '76'}
          viewBox="0 0 98 76"
          fill="none"
          className="relative z-10 shrink-0 drop-shadow-[0_8px_14px_rgba(2,63,39,0.42)]"
          aria-hidden="true"
        >
          <rect x="8" y="30" width="60" height="36" rx="5" fill="#FFFFFF" />
          <rect x="14" y="36" width="48" height="24" rx="3" fill="#DCFCE7" />
          <rect x="20" y="42" width="16" height="18" rx="2" fill="#0B7A4B" />
          <rect x="42" y="42" width="14" height="11" rx="2" fill="#86EFAC" />
          <path d="M10 10H66L72 28C72 32 68.8 35 65 35C61 35 58 32 58 28C58 32 55 35 51 35C47 35 44 32 44 28C44 32 41 35 37 35C33 35 30 32 30 28C30 32 27 35 23 35C19 35 16 32 16 28C16 32 13 35 9 35C6.5 35 4 33 4 30L10 10Z" fill="#FFF7ED" />
          <path d="M10 10H22L16 32C15 34 12.5 35 9 35C6.5 35 4 33 4 30L10 10Z" fill="#F59E0B" />
          <path d="M32 10H45L44 32C44 34 41 35 37 35C33 35 30 33 30 30L32 10Z" fill="#F59E0B" />
          <path d="M55 10H66L72 28C72 32 68.8 35 65 35C61 35 58 32 58 28L55 10Z" fill="#F59E0B" />
          {/* Red Location Pin */}
          <path d="M77 24C69.3 24 63 30.2 63 37.8C63 47.4 77 62 77 62C77 62 91 47.4 91 37.8C91 30.2 84.7 24 77 24Z" fill="#FFFFFF" />
          <path d="M77 27C70.9 27 66 31.8 66 37.8C66 45.2 77 57.5 77 57.5C77 57.5 88 45.2 88 37.8C88 31.8 83.1 27 77 27Z" fill="#EF4444" />
          <circle cx="77" cy="37.8" r="4.5" fill="#FFFFFF" />
        </svg>
      </section>

      {/* Partner Summary Card */}
      {partner && (
        <button
          type="button"
          onClick={onOpenProfile}
          className="gratoz-press w-full text-left bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-3 flex items-center gap-3 hover:border-emerald-200 transition cursor-pointer"
        >
          <div className="w-[62px] h-[62px] rounded-full bg-slate-100 ring-2 ring-emerald-50 overflow-hidden shrink-0 border border-slate-200/80">
            <img src={partnerImage} alt={partner.name} className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-extrabold text-[15px] text-slate-900 truncate">{partner.name}</p>
            <div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFD23F] text-slate-950 text-[9.5px] font-extrabold">
                <CheckCircle2 className="w-3 h-3 fill-[#0B7A4B] text-[#FFD23F]" />
                Mitra Terverifikasi
              </span>
            </div>
            <p className="flex items-center gap-1 text-[10.5px] text-slate-600 pt-0.5 truncate">
              <Utensils className="w-3 h-3 text-[#0B7A4B] shrink-0" />
              <span>{partner.business_type || 'Food & Beverage'}</span>
            </p>
            <p className="flex items-center gap-1 text-[10.5px] text-slate-600 truncate">
              <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
              <span className="font-semibold text-[#044B2F]">{activeCount} Cabang Aktif</span>
            </p>
          </div>
          <ChevronRight className="w-4 h-4 text-[#044B2F] shrink-0" />
        </button>
      )}

      {/* Main Split: Branches List + Staff Management */}
      <div className={`grid gap-4 ${isMobileView ? 'grid-cols-1' : 'grid-cols-5 items-start'}`}>
        <div
          ref={branchesSectionRef}
          className={`scroll-mt-16 lg:scroll-mt-20 space-y-3 ${isMobileView ? '' : 'col-span-3'}`}
        >
          {/* Daftar Cabang Header */}
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-[14px] sm:text-base font-extrabold text-slate-900">
              <Store className="w-4 h-4 text-[#044B2F]" />
              <span>Daftar Cabang ({filteredBranches.length})</span>
            </h3>
            {canManage && (
              <button
                type="button"
                onClick={openCreateModal}
                className="gratoz-press px-3 py-1.5 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/55 text-[#044B2F] text-[11px] font-extrabold inline-flex items-center gap-1 shadow-2xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                <span>Tambah Cabang</span>
              </button>
            )}
          </div>

          {searchBar}

          {filteredBranches.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-6 text-center text-xs text-slate-400">
              Cabang tidak ditemukan.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pagedBranches.map((b) => {
                const isMain = b.id === primaryBranchId;
                const isBusy = togglingId === b.id;
                return (
                  <article
                    key={b.id}
                    className={`bg-white rounded-2xl border shadow-[0_3px_12px_-10px_rgba(15,23,42,0.2)] p-2.5 flex items-center gap-2.5 transition ${
                      b.is_active ? 'border-slate-200/80' : 'border-slate-200/70 opacity-80'
                    }`}
                  >
                    <div className="w-[74px] h-[64px] rounded-xl overflow-hidden bg-slate-100 shrink-0 border border-slate-200/60">
                      <img
                        src={partnerImage}
                        alt={b.name}
                        className={`w-full h-full object-cover ${!b.is_active ? 'grayscale-[45%]' : ''}`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                      className="flex-1 min-w-0 text-left space-y-0.5 cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <p className="font-extrabold text-[12px] sm:text-[13px] text-slate-900 truncate max-w-[165px] sm:max-w-none">
                          {b.name}
                        </p>
                        {isMain && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#044B2F] text-[8.5px] font-extrabold shrink-0">
                            Cabang Utama
                          </span>
                        )}
                      </div>
                      <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                        <MapPin className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span className="truncate">{b.address}</span>
                      </p>
                      <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                        <Clock className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span>Buka {b.operating_hours || '10:00 - 22:00'}</span>
                      </p>
                      <p className="flex items-center gap-1 text-[10px] text-slate-600 truncate">
                        <Phone className="w-3 h-3 text-[#0B7A4B] shrink-0" />
                        <span>{b.phone || partner?.phone || b.branch_code}</span>
                      </p>
                    </button>

                    {/* Active / Inactive Switch + Chevron */}
                    <div className="flex items-center gap-1 shrink-0">
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={b.is_active}
                          aria-label={`Status ${b.name}`}
                          disabled={isBusy || !canManage}
                          onClick={() => handleToggleBranch(b)}
                          className={`w-10 h-5.5 rounded-full p-0.5 transition cursor-pointer disabled:opacity-60 ${
                            b.is_active ? 'bg-[#0B9A5B]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`block w-4.5 h-4.5 rounded-full bg-white shadow-xs transition-transform ${
                              b.is_active ? 'translate-x-[18px]' : 'translate-x-0'
                            }`}
                          />
                        </button>
                        <span
                          className={`text-[9px] font-extrabold ${
                            b.is_active ? 'text-[#0B7A4B]' : 'text-slate-500'
                          }`}
                        >
                          {b.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => (canManage ? openEditModal(b) : onSelectBranchPerformance(b.id))}
                        aria-label={`Ubah ${b.name}`}
                        className="p-0.5 text-[#044B2F] hover:bg-emerald-50 rounded-full cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {pagination}

          {/* Cream Notes Card */}
          <div className="rounded-2xl bg-[#FFF9E8] border border-[#F5E3AC]/90 px-3.5 py-3 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-[#C27803] shrink-0 mt-0.5" />
            <div className="text-[10.5px] sm:text-xs text-slate-800 space-y-1">
              <p className="font-extrabold text-slate-900">Catatan:</p>
              <ul className="list-disc pl-4 space-y-0.5 leading-snug text-slate-700">
                <li>Anda dapat menambahkan beberapa cabang sesuai kebutuhan.</li>
                <li>Setiap cabang bisa memiliki penawaran (voucher) dan kuota sendiri.</li>
                <li>Cabang nonaktif tidak akan ditampilkan kepada member.</li>
              </ul>
            </div>
          </div>

          {/* Bottom Button: Lihat Performa per Cabang */}
          <button
            type="button"
            onClick={onOpenPerformance}
            className="gratoz-press w-full py-3 px-4 rounded-2xl bg-white hover:bg-emerald-50/50 border border-[#0B7A4B]/35 shadow-2xs flex items-center justify-between gap-2 text-[#044B2F] cursor-pointer transition"
          >
            <span className="flex items-center gap-2.5 text-xs sm:text-sm font-extrabold">
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Lihat Performa per Cabang</span>
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        {/* Staff / Cashier Section Preserved Cleanly */}
        <div className={isMobileView ? '' : 'col-span-2'}>{staffSection}</div>
      </div>

      {/* Add / Edit Branch Modal / Bottom Sheet */}
      {modalMode !== 'closed' &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className={`${
              mobilePreviewMode ? 'absolute' : 'fixed'
            } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
          >
            <button
              type="button"
              aria-label="Tutup form cabang"
              onClick={() => setModalMode('closed')}
              className="absolute inset-0 w-full h-full bg-slate-950/45 backdrop-blur-[2px] cursor-pointer"
            />
            <div
              className={`gratoz-pop relative z-10 w-full max-w-md max-h-[85%] bg-white shadow-2xl flex flex-col overflow-hidden ${
                isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
              }`}
            >
              <div className="px-4 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
                <h3 className="font-extrabold text-sm text-slate-900">
                  {modalMode === 'create' ? 'Tambah Cabang Baru' : 'Ubah Data Cabang'}
                </h3>
                <button
                  type="button"
                  onClick={() => setModalMode('closed')}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <form onSubmit={handleSubmitModal} className="p-4 space-y-3 text-xs overflow-y-auto no-scrollbar">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nama Cabang</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Contoh: Warung Kita – Grand Galaxy"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alamat Lengkap</label>
                  <input
                    type="text"
                    required
                    value={formAddress}
                    onChange={(e) => setFormAddress(e.target.value)}
                    placeholder="Jl. Raya ..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Kota</label>
                    <input
                      type="text"
                      required
                      value={formCity}
                      onChange={(e) => setFormCity(e.target.value)}
                      placeholder="Bekasi"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Jam Operasional</label>
                    <input
                      type="text"
                      value={formHours}
                      onChange={(e) => setFormHours(e.target.value)}
                      placeholder="08:00 - 22:00"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Nomor Kontak Cabang</label>
                  <input
                    type="tel"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="081234567890"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
                {modalMode === 'edit' && editingBranch && (
                  <button
                    type="button"
                    onClick={() => {
                      setModalMode('closed');
                      onSelectBranchPerformance(editingBranch.id);
                    }}
                    className="w-full py-2 rounded-full bg-emerald-50 hover:bg-emerald-100 text-[#044B2F] font-extrabold cursor-pointer"
                  >
                    Lihat Ringkasan Cabang Ini
                  </button>
                )}
                <button
                  type="submit"
                  disabled={saving}
                  className="gratoz-press w-full py-2.5 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-extrabold cursor-pointer shadow-sm"
                >
                  {saving ? 'Menyimpan...' : modalMode === 'create' ? 'Simpan Cabang' : 'Simpan Perubahan'}
                </button>
              </form>
            </div>
          </div>,
          (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
        )}
    </div>
  );
}
