import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bug,
  CheckCircle2,
  Lightbulb,
  MessageSquareHeart,
  Palette,
  Send,
  Star,
  Store,
  X,
} from 'lucide-react';
import { apiRequest } from '../api/client';
import { TurnstileWidget, useTurnstileConfig } from './TurnstileWidget';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { AppFeedback } from '../types/gratoz';
import { formatDateTimeId } from '../utils/format';

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  pageContext?: string;
}

const FEEDBACK_CATEGORIES: Array<{
  key: AppFeedback['category'];
  label: string;
  icon: typeof Lightbulb;
}> = [
  { key: 'feature', label: 'Fitur Baru', icon: Lightbulb },
  { key: 'ui_ux', label: 'Tampilan / UI', icon: Palette },
  { key: 'bug', label: 'Kendala / Bug', icon: Bug },
  { key: 'partner', label: 'Saran Mitra', icon: Store },
  { key: 'suggestion', label: 'Masukan Umum', icon: MessageSquareHeart },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Perlu banyak perbaikan',
  2: 'Kurang memuaskan',
  3: 'Cukup baik',
  4: 'Bagus & membantu',
  5: 'Sangat puas!',
};

const STATUS_BADGE: Record<AppFeedback['status'], { label: string; cls: string }> = {
  new: { label: 'Baru', cls: 'bg-sky-100 text-sky-800' },
  reviewed: { label: 'Ditinjau', cls: 'bg-amber-100 text-amber-800' },
  planned: { label: 'Masuk Roadmap', cls: 'bg-violet-100 text-violet-800' },
  done: { label: 'Selesai', cls: 'bg-emerald-100 text-[#044B2F]' },
};

export function FeedbackModal({ open, onClose, pageContext }: FeedbackModalProps) {
  const { user, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();

  const [view, setView] = useState<'form' | 'history' | 'sent'>('form');
  const [category, setCategory] = useState<AppFeedback['category']>('suggestion');
  const [rating, setRating] = useState<number>(5);
  const [message, setMessage] = useState('');
  const [senderName, setSenderName] = useState('');
  const [senderContact, setSenderContact] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const turnstileConfig = useTurnstileConfig();

  const [myFeedbacks, setMyFeedbacks] = useState<AppFeedback[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoadingHistory(true);
    try {
      const res = await apiRequest<{ feedbacks: AppFeedback[] }>('/feedback/mine');
      setMyFeedbacks(res.feedbacks || []);
    } catch {
      // ignore
    } finally {
      setLoadingHistory(false);
    }
  }, [user]);

  useEffect(() => {
    if (!open) return;
    setView('form');
    if (user) {
      loadHistory();
    }
  }, [open, user, loadHistory]);

  if (!open || typeof document === 'undefined') return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.trim().length < 5) {
      showToast('Tuliskan masukan atau saran minimal 5 karakter.', 'error');
      return;
    }
    if (!user && turnstileConfig.enabled && !turnstileToken) {
      showToast('Selesaikan verifikasi keamanan Cloudflare Turnstile.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; feedback: AppFeedback }>('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          category,
          rating: rating || null,
          message: message.trim(),
          sender_name: !user ? senderName.trim() || null : null,
          sender_contact: !user ? senderContact.trim() || null : null,
          page_context: pageContext || window.location.pathname,
          ...(!user && turnstileToken ? { cf_turnstile_token: turnstileToken } : {}),
        }),
      });
      if (user) {
        setMyFeedbacks((prev) => [res.feedback, ...prev]);
      }
      setMessage('');
      setSenderName('');
      setSenderContact('');
      setView('sent');
      showToast(res.message, 'success');
    } catch (err) {
      setTurnstileResetKey((k) => k + 1);
      showToast(err instanceof Error ? err.message : 'Gagal mengirim masukan.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className={`gratoz-backdrop ${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px] flex ${
        isMobileView ? 'items-end' : 'items-center'
      } justify-center`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`gratoz-pop relative z-10 w-full max-w-md max-h-[90%] bg-white shadow-2xl flex flex-col overflow-hidden ${
          isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
        }`}
      >
        {/* Emerald Wave Header */}
        <div
          className="relative px-4 pt-4 pb-5 text-white overflow-hidden shrink-0"
          style={{
            background: 'linear-gradient(125deg, #045A38 0%, #0B7A4B 60%, #14A867 100%)',
          }}
        >
          <svg
            viewBox="0 0 420 80"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-10 pointer-events-none"
            aria-hidden="true"
          >
            <path
              d="M0 32C110 8 270 58 420 22V80H0V32Z"
              fill="#FFFFFF"
              fillOpacity="0.14"
            />
          </svg>

          <div className="relative z-10 flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                <MessageSquareHeart className="w-5 h-5 text-[#FFD23F]" />
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-[15px] leading-tight">
                  Masukan &amp; Saran
                </h3>
                <p className="text-[11px] text-emerald-50/90 mt-0.5">
                  Saran Anda langsung diterima Admin GRATOZ
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {user && view !== 'sent' && (
            <div className="relative z-10 mt-3 grid grid-cols-2 gap-1 p-1 rounded-full bg-black/20">
              <button
                type="button"
                onClick={() => setView('form')}
                className={`py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                  view === 'form' ? 'bg-white text-[#044B2F] shadow-xs' : 'text-white/85 hover:text-white'
                }`}
              >
                Kirim Saran
              </button>
              <button
                type="button"
                onClick={() => setView('history')}
                className={`py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                  view === 'history' ? 'bg-white text-[#044B2F] shadow-xs' : 'text-white/85 hover:text-white'
                }`}
              >
                Riwayat ({myFeedbacks.length})
              </button>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto no-scrollbar">
          {view === 'sent' && (
            <div className="py-5 text-center space-y-3">
              <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-[#0B7A4B] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-extrabold text-slate-900">
                  Terima Kasih Atas Masukannya!
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed max-w-xs mx-auto">
                  Saran Anda sudah masuk ke panel <strong>Admin GRATOZ</strong> dan akan kami tinjau untuk pengembangan aplikasi berikutnya.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => setView('history')}
                    className="gratoz-press px-4 py-2 rounded-full bg-emerald-50 border border-emerald-200 text-[#044B2F] text-xs font-extrabold cursor-pointer"
                  >
                    Lihat Riwayat
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="gratoz-press px-5 py-2 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-extrabold cursor-pointer"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}

          {view === 'form' && (
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              {/* Star Rating */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-3 text-center space-y-1.5">
                <p className="text-[11px] font-bold text-slate-700">
                  Seberapa puas Anda menggunakan GRATOZ?
                </p>
                <div className="flex items-center justify-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Nilai ${star} bintang`}
                      className="p-1 cursor-pointer transition-transform hover:scale-110"
                    >
                      <Star
                        className={`w-7 h-7 transition ${
                          star <= rating
                            ? 'fill-[#F5B700] text-[#F5B700]'
                            : 'text-slate-300'
                        }`}
                      />
                    </button>
                  ))}
                </div>
                <p className="text-[10.5px] font-semibold text-[#0B7A4B]">
                  {RATING_LABELS[rating] || 'Pilih penilaian'}
                </p>
              </div>

              {/* Category Chips */}
              <div className="space-y-1.5">
                <label className="block font-extrabold text-slate-800">
                  Kategori Masukan
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {FEEDBACK_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = category === cat.key;
                    return (
                      <button
                        key={cat.key}
                        type="button"
                        onClick={() => setCategory(cat.key)}
                        className={`gratoz-press px-2.5 py-1.5 rounded-full text-[10.5px] font-bold inline-flex items-center gap-1 border cursor-pointer transition ${
                          active
                            ? 'bg-[#0B7A4B] text-white border-[#0B7A4B] shadow-2xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message */}
              <div className="space-y-1">
                <label className="block font-extrabold text-slate-800">
                  Tulis Masukan atau Saran Anda <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  maxLength={1500}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Contoh: Akan lebih keren jika ada filter jarak maksimal 3 km atau notifikasi kuota hampir habis..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 focus:outline-none focus:border-[#0B7A4B] resize-none leading-relaxed"
                />
                <p className="text-right text-[10px] text-slate-400 font-semibold">
                  {message.length}/1500
                </p>
              </div>

              {/* Optional Guest Info */}
              {!user && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Nama (Opsional)
                    </label>
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="Nama Anda"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-bold text-slate-600 mb-1">
                      Email / HP (Opsional)
                    </label>
                    <input
                      type="text"
                      value={senderContact}
                      onChange={(e) => setSenderContact(e.target.value)}
                      placeholder="Untuk tindak lanjut"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
                    />
                  </div>
                </div>
              )}

              {!user && (
                <TurnstileWidget
                  onToken={setTurnstileToken}
                  resetKey={turnstileResetKey}
                />
              )}

              <button
                type="submit"
                disabled={submitting}
                className="gratoz-press w-full py-3 rounded-full bg-gradient-to-r from-[#0B7A4B] to-[#10995E] hover:from-[#065F3B] hover:to-[#0B7A4B] disabled:opacity-60 text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 shadow-md cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Mengirim...' : 'Kirim Masukan & Saran'}
              </button>
            </form>
          )}

          {view === 'history' && (
            <div className="space-y-2.5">
              {loadingHistory ? (
                <div className="h-24 rounded-2xl bg-slate-100 animate-pulse" />
              ) : myFeedbacks.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-6">
                  Belum ada masukan yang pernah dikirim.
                </p>
              ) : (
                myFeedbacks.map((fb) => {
                  const badge = STATUS_BADGE[fb.status] || STATUS_BADGE.new;
                  const catLabel =
                    FEEDBACK_CATEGORIES.find((c) => c.key === fb.category)?.label || fb.category;
                  return (
                    <div
                      key={fb.id}
                      className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[9.5px] font-bold text-slate-700">
                          {catLabel}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>
                      {fb.rating && (
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((s) => (
                            <Star
                              key={s}
                              className={`w-3 h-3 ${
                                s <= (fb.rating || 0)
                                  ? 'fill-[#F5B700] text-[#F5B700]'
                                  : 'text-slate-200'
                              }`}
                            />
                          ))}
                        </div>
                      )}
                      <p className="text-xs text-slate-800 leading-relaxed">{fb.message}</p>
                      {fb.admin_note && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 text-[11px] text-[#044B2F]">
                          <strong>Balasan Admin:</strong> {fb.admin_note}
                        </div>
                      )}
                      <p className="text-[10px] text-slate-400">
                        {formatDateTimeId(fb.created_at)}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
  );
}
