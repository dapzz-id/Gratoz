import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  ImagePlus,
  Lock,
  QrCode,
  RotateCcw,
  X,
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { PartnerBranch, PartnerSummary } from '../types/gratoz';
import { GratozLogo } from './GratozLogo';

type CenterLogoMode = 'partner' | 'gratoz' | 'custom' | 'none';
type CenterBadgeShape = 'circle' | 'rounded';

interface PartnerQrModalProps {
  open: boolean;
  onClose: () => void;
  partner: PartnerSummary;
  primaryBranch?: PartnerBranch | null;
  hidePublicLink?: boolean;
  canCustomize?: boolean;
  onUpdated?: () => void;
}

const GRATOZ_G_TEAL_PATH =
  'M31.8 11.5C28.9 7.5 24.5 5 19.5 5C10.9 5 4 11.9 4 20.5C4 29.1 10.9 36 19.5 36C23.5 36 27.2 34.5 30 31.9L24.7 26.3C23.3 27.5 21.5 28.2 19.5 28.2C15.2 28.2 11.8 24.8 11.8 20.5C11.8 16.2 15.2 12.8 19.5 12.8C22 12.8 24.2 14 25.6 15.9L31.8 11.5Z';
const GRATOZ_G_GOLD_PATH =
  'M20.2 18.2H35.5C35.8 19.4 36 20.6 36 21.8C36 28.4 32.1 34 26.4 36L23.5 29.2C25.9 28.2 27.7 26.2 28.3 23.6H20.2C19.5 23.6 19 23 19 22.3V19.5C19 18.8 19.5 18.2 20.2 18.2Z';

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

function drawGratozMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number
) {
  ctx.save();
  ctx.translate(x, y);
  const scale = size / 40;
  ctx.scale(scale, scale);

  const tealGrad = ctx.createLinearGradient(6, 6, 28, 34);
  tealGrad.addColorStop(0, '#0D9460');
  tealGrad.addColorStop(1, '#045838');
  ctx.fillStyle = tealGrad;
  ctx.fill(new Path2D(GRATOZ_G_TEAL_PATH));

  const goldGrad = ctx.createLinearGradient(20, 18, 36, 33);
  goldGrad.addColorStop(0, '#FFD23F');
  goldGrad.addColorStop(1, '#F5A600');
  ctx.fillStyle = goldGrad;
  ctx.fill(new Path2D(GRATOZ_G_GOLD_PATH));

  ctx.restore();
}

async function loadImageAsSafeDataUrl(src: string): Promise<HTMLImageElement | null> {
  let finalSrc = src;
  if (!src.startsWith('data:')) {
    try {
      const resp = await fetch(src, { mode: 'cors' });
      if (resp.ok) {
        const blob = await resp.blob();
        finalSrc = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('read error'));
          reader.readAsDataURL(blob);
        });
      }
    } catch {
      return null;
    }
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = finalSrc;
  });
}

function GratozMarkSvg({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="qrGTeal" x1="6" y1="6" x2="28" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0D9460" />
          <stop offset="100%" stopColor="#045838" />
        </linearGradient>
        <linearGradient id="qrGGold" x1="20" y1="18" x2="36" y2="33" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFD23F" />
          <stop offset="100%" stopColor="#F5A600" />
        </linearGradient>
      </defs>
      <path d={GRATOZ_G_TEAL_PATH} fill="url(#qrGTeal)" />
      <path d={GRATOZ_G_GOLD_PATH} fill="url(#qrGGold)" />
    </svg>
  );
}

export function PartnerQrModal({
  open,
  onClose,
  partner,
  primaryBranch,
  hidePublicLink = false,
  canCustomize,
  onUpdated,
}: PartnerQrModalProps) {
  const { user, isMobileView, mobilePreviewMode } = useAuth();
  const { showToast } = useToast();
  const qrWrapRef = useRef<HTMLDivElement>(null);
  const customInputRef = useRef<HTMLInputElement>(null);

  const partnerLogoSrc = partner.logo_url || partner.cover_url || null;
  const isPartnerOwner = Boolean(
    user &&
      user.role === 'partner_owner' &&
      partner.owner_id != null &&
      Number(user.id) === Number(partner.owner_id)
  );
  const allowCustomize = Boolean(isPartnerOwner && (canCustomize ?? true));

  const defaultMode: CenterLogoMode = partnerLogoSrc ? 'partner' : 'gratoz';
  const [logoMode, setLogoMode] = useState<CenterLogoMode>(
    (partner.qr_logo_mode as CenterLogoMode) || defaultMode
  );
  const [badgeShape, setBadgeShape] = useState<CenterBadgeShape>(
    (partner.qr_logo_shape as CenterBadgeShape) || 'circle'
  );
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(
    partner.qr_logo_url || null
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLogoMode((partner.qr_logo_mode as CenterLogoMode) || (partnerLogoSrc ? 'partner' : 'gratoz'));
    setBadgeShape((partner.qr_logo_shape as CenterBadgeShape) || 'circle');
    setCustomLogoUrl(partner.qr_logo_url || null);
  }, [partner.id, partner.qr_logo_mode, partner.qr_logo_shape, partner.qr_logo_url, partnerLogoSrc]);

  if (!open || typeof document === 'undefined') return null;

  const publicPath = `/mitra/${partner.slug}`;
  const publicUrl = `${window.location.origin}${publicPath}`;
  const cityLabel = primaryBranch
    ? `${primaryBranch.district ? `${primaryBranch.district}, ` : ''}${primaryBranch.city}`
    : 'Mitra GRATOZ';

  const effectiveCenterMode: CenterLogoMode =
    logoMode === 'custom' && !customLogoUrl
      ? 'gratoz'
      : logoMode === 'partner' && !partnerLogoSrc
      ? 'gratoz'
      : logoMode;

  const persistQrSettings = async (
    nextMode: CenterLogoMode,
    nextShape: CenterBadgeShape,
    clearCustomLogo = false
  ) => {
    if (!allowCustomize) return;
    const prevMode = logoMode;
    const prevShape = badgeShape;
    const prevCustom = customLogoUrl;

    setLogoMode(nextMode);
    setBadgeShape(nextShape);
    if (clearCustomLogo) setCustomLogoUrl(null);
    setSavingSettings(true);

    try {
      const res = await apiRequest<{ message: string; partner: PartnerSummary }>(
        '/business/partner/qr-settings',
        {
          method: 'PATCH',
          body: JSON.stringify({
            partner_id: partner.id,
            qr_logo_mode: nextMode,
            qr_logo_shape: nextShape,
            clear_custom_logo: clearCustomLogo,
          }),
        }
      );
      if (res.partner) {
        setLogoMode((res.partner.qr_logo_mode as CenterLogoMode) || defaultMode);
        setBadgeShape((res.partner.qr_logo_shape as CenterBadgeShape) || 'circle');
        setCustomLogoUrl(res.partner.qr_logo_url || null);
      }
      onUpdated?.();
      if (clearCustomLogo) {
        showToast('Logo tengah dikembalikan ke default.', 'info');
      }
    } catch (err) {
      setLogoMode(prevMode);
      setBadgeShape(prevShape);
      setCustomLogoUrl(prevCustom);
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan QR.',
        'error'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUploadCustomLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !allowCustomize) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast('Ukuran logo maksimal 3 MB.', 'error');
      return;
    }

    setSavingSettings(true);
    try {
      const fd = new FormData();
      fd.append('partner_id', String(partner.id));
      fd.append('photo', file);
      const res = await apiRequest<{ message: string; qr_logo_url: string }>(
        '/business/partner/qr-logo',
        {
          method: 'POST',
          body: fd,
        }
      );
      setCustomLogoUrl(res.qr_logo_url);
      setLogoMode('custom');
      onUpdated?.();
      showToast('Logo tengah QR berhasil diubah & berlaku untuk semua pengunjung!', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengunggah logo custom QR.',
        'error'
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetCustomLogo = () => {
    if (!allowCustomize) return;
    persistQrSettings(partnerLogoSrc ? 'partner' : 'gratoz', badgeShape, true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      showToast('Link profil mitra berhasil disalin!', 'success');
    } catch {
      showToast(`Link profil mitra: ${publicUrl}`, 'info');
    }
  };

  const handleDownloadPng = async () => {
    const qrCanvas = qrWrapRef.current?.querySelector('canvas');
    if (!qrCanvas) {
      showToast('QR Code belum siap, coba beberapa saat lagi.', 'error');
      return;
    }

    setDownloading(true);
    try {
      const W = 900;
      const H = 1180;
      const out = document.createElement('canvas');
      out.width = W;
      out.height = H;
      const ctx = out.getContext('2d');
      if (!ctx) return;

      // Soft mint canvas background
      ctx.fillStyle = '#F2F9F5';
      ctx.fillRect(0, 0, W, H);

      // Outer white poster card
      ctx.save();
      ctx.shadowColor = 'rgba(4, 75, 47, 0.14)';
      ctx.shadowBlur = 40;
      ctx.shadowOffsetY = 16;
      drawRoundRect(ctx, 48, 48, W - 96, H - 96, 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      drawRoundRect(ctx, 48, 48, W - 96, H - 96, 48);
      ctx.strokeStyle = '#D1EADF';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Emerald gradient top banner
      ctx.save();
      drawRoundRect(ctx, 48, 48, W - 96, 310, 48);
      ctx.clip();
      const grad = ctx.createLinearGradient(48, 48, W - 48, 360);
      grad.addColorStop(0, '#045A38');
      grad.addColorStop(0.55, '#0B7A4B');
      grad.addColorStop(1, '#14A867');
      ctx.fillStyle = grad;
      ctx.fillRect(48, 48, W - 96, 330);

      ctx.fillStyle = 'rgba(74, 222, 128, 0.22)';
      ctx.beginPath();
      ctx.moveTo(48, 290);
      ctx.bezierCurveTo(260, 220, 560, 355, W - 48, 260);
      ctx.lineTo(W - 48, 400);
      ctx.lineTo(48, 400);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Yellow pill badge inside banner
      drawRoundRect(ctx, W / 2 - 140, 96, 280, 46, 23);
      ctx.fillStyle = '#FFD23F';
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = '800 22px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GRATOZ • PROFIL MITRA', W / 2, 119);

      // Partner Name
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 48px system-ui, -apple-system, Segoe UI, sans-serif';
      const nameLines = wrapText(ctx, partner.name, 700);
      nameLines.forEach((ln, i) => {
        ctx.fillText(ln, W / 2, (nameLines.length === 1 ? 210 : 192) + i * 54);
      });

      // Category & City line
      ctx.fillStyle = 'rgba(236, 253, 245, 0.94)';
      ctx.font = '600 26px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText(
        `${partner.business_type}  •  ${cityLabel}`,
        W / 2,
        nameLines.length === 1 ? 276 : 306
      );

      // White QR container box
      const qrBoxSize = 510;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = 408;
      ctx.save();
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 24;
      ctx.shadowOffsetY = 8;
      drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      drawRoundRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 36);
      ctx.strokeStyle = '#0B7A4B';
      ctx.lineWidth = 6;
      ctx.stroke();

      // Draw crisp high-res QR code
      const pad = 34;
      const qrSize = qrBoxSize - pad * 2;
      const qrX = qrBoxX + pad;
      const qrY = qrBoxY + pad;
      ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

      // Composite Center Logo Badge (keeps QR level="H" 100% scannable)
      let fellBackToGratoz = false;
      if (effectiveCenterMode !== 'none') {
        const badgeOuter = 104;
        const badgeInner = 88;
        const cx = qrX + qrSize / 2;
        const cy = qrY + qrSize / 2;
        const outerRadius = badgeShape === 'circle' ? badgeOuter / 2 : 24;
        const innerRadius = badgeShape === 'circle' ? badgeInner / 2 : 18;

        // White halo + soft shadow
        ctx.save();
        ctx.shadowColor = 'rgba(4, 75, 47, 0.22)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 3;
        drawRoundRect(ctx, cx - badgeOuter / 2, cy - badgeOuter / 2, badgeOuter, badgeOuter, outerRadius);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();

        // Thin emerald frame ring
        drawRoundRect(ctx, cx - badgeOuter / 2, cy - badgeOuter / 2, badgeOuter, badgeOuter, outerRadius);
        ctx.strokeStyle = '#0B7A4B';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Draw chosen center logo inside clipped area
        ctx.save();
        drawRoundRect(ctx, cx - badgeInner / 2, cy - badgeInner / 2, badgeInner, badgeInner, innerRadius);
        ctx.clip();

        if (effectiveCenterMode === 'gratoz') {
          ctx.fillStyle = '#F4FBF7';
          ctx.fillRect(cx - badgeInner / 2, cy - badgeInner / 2, badgeInner, badgeInner);
          drawGratozMark(ctx, cx - 34, cy - 34, 68);
        } else {
          const targetSrc = effectiveCenterMode === 'custom' ? customLogoUrl : partnerLogoSrc;
          const loadedImg = targetSrc ? await loadImageAsSafeDataUrl(targetSrc) : null;
          if (loadedImg) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(cx - badgeInner / 2, cy - badgeInner / 2, badgeInner, badgeInner);
            // Cover-fit image cleanly inside badgeInner square
            const imgAspect = loadedImg.width / Math.max(1, loadedImg.height);
            let drawW = badgeInner;
            let drawH = badgeInner;
            let dx = cx - badgeInner / 2;
            let dy = cy - badgeInner / 2;
            if (imgAspect > 1) {
              drawW = badgeInner * imgAspect;
              dx = cx - drawW / 2;
            } else if (imgAspect < 1) {
              drawH = badgeInner / imgAspect;
              dy = cy - drawH / 2;
            }
            ctx.drawImage(loadedImg, dx, dy, drawW, drawH);
          } else {
            fellBackToGratoz = true;
            ctx.fillStyle = '#F4FBF7';
            ctx.fillRect(cx - badgeInner / 2, cy - badgeInner / 2, badgeInner, badgeInner);
            drawGratozMark(ctx, cx - 34, cy - 34, 68);
          }
        }
        ctx.restore();
      }

      // CTA Headline & Subtitle
      ctx.fillStyle = '#044B2F';
      ctx.font = '800 32px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('Scan untuk Lihat Menu & Promo', W / 2, 972);

      ctx.fillStyle = '#475569';
      ctx.font = '600 23px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('Tersedia Menu GRATIS (Rp 0) & Menu Berbayar', W / 2, 1014);
      ctx.fillStyle = '#64748B';
      ctx.font = '500 20px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.fillText('Bisa langsung dibuka tanpa login', W / 2, 1046);

      // URL footer pill
      drawRoundRect(ctx, 118, 1076, W - 236, 46, 23);
      ctx.fillStyle = '#E8F5EE';
      ctx.fill();
      ctx.fillStyle = '#065F3B';
      ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
      const shortUrl = publicUrl.length > 48 ? `${publicUrl.slice(0, 45)}...` : publicUrl;
      ctx.fillText(shortUrl, W / 2, 1099);

      const a = document.createElement('a');
      a.href = out.toDataURL('image/png');
      a.download = `qr-mitra-${partner.slug}.png`;
      a.click();

      if (fellBackToGratoz) {
        showToast(
          'QR diunduh dengan logo GRATOZ karena gambar mitra tidak mengizinkan ekspor lintas domain. Gunakan Upload Custom jika ingin logo sendiri.',
          'info'
        );
      } else {
        showToast(`QR Code ${partner.name} berhasil diunduh!`, 'success');
      }
    } finally {
      setDownloading(false);
    }
  };

  const shapeClass = badgeShape === 'circle' ? 'rounded-full' : 'rounded-xl';
  const innerShapeClass = badgeShape === 'circle' ? 'rounded-full' : 'rounded-lg';

  return createPortal(
    <div
      className={`${
        mobilePreviewMode ? 'absolute' : 'fixed'
      } inset-0 z-50 flex ${isMobileView ? 'items-end' : 'items-center'} justify-center`}
    >
      <button
        type="button"
        aria-label="Tutup QR mitra"
        onClick={onClose}
        className="absolute inset-0 w-full h-full bg-slate-950/55 backdrop-blur-[2px] cursor-pointer"
      />
      <div
        className={`gratoz-pop relative z-10 w-full max-w-sm max-h-[92%] bg-white shadow-2xl flex flex-col overflow-hidden ${
          isMobileView ? 'rounded-t-3xl' : 'rounded-3xl mx-4'
        }`}
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h3 className="font-extrabold text-sm text-slate-900 flex items-center gap-1.5">
            <QrCode className="w-4 h-4 text-[#0B7A4B]" />
            QR Code Profil Mitra
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto no-scrollbar space-y-3">
          {/* Printable Preview Card */}
          <div className="rounded-3xl border border-emerald-200/80 overflow-hidden bg-white shadow-sm text-center">
            <div
              className="px-4 py-3 text-white space-y-1"
              style={{
                background: 'linear-gradient(125deg, #045A38 0%, #0B7A4B 60%, #14A867 100%)',
              }}
            >
              <div className="inline-flex items-center justify-center bg-white rounded-full px-2.5 py-1 shadow-xs">
                <GratozLogo mini />
              </div>
              <h4 className="font-extrabold text-base leading-tight pt-1 truncate">
                {partner.name}
              </h4>
              <p className="text-[10.5px] text-emerald-50/95 inline-flex items-center gap-1 justify-center">
                <CheckCircle2 className="w-3 h-3 text-[#FFD23F]" />
                {partner.business_type} • {cityLabel}
              </p>
            </div>

            <div className="p-3.5 flex flex-col items-center gap-2 bg-gradient-to-b from-white to-[#F4FBF7]">
              {/* QR + Center Custom Logo Overlay */}
              <div className="relative p-3 rounded-2xl bg-white border-2 border-[#0B7A4B]/80 shadow-xs inline-flex items-center justify-center">
                <div ref={qrWrapRef} className="inline-flex">
                  <QRCodeCanvas
                    value={publicUrl}
                    size={520}
                    level="H"
                    includeMargin={false}
                    style={{ width: 184, height: 184 }}
                  />
                </div>

                {effectiveCenterMode !== 'none' && (
                  <div
                    className={`pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[44px] h-[44px] p-[3px] bg-white border-[1.5px] border-[#0B7A4B] shadow-md flex items-center justify-center ${shapeClass}`}
                  >
                    <div
                      className={`w-full h-full overflow-hidden flex items-center justify-center bg-[#F4FBF7] ${innerShapeClass}`}
                    >
                      {effectiveCenterMode === 'gratoz' ? (
                        <GratozMarkSvg className="w-7 h-7" />
                      ) : (
                        <img
                          src={
                            (effectiveCenterMode === 'custom'
                              ? customLogoUrl
                              : partnerLogoSrc) || ''
                          }
                          alt="Logo tengah QR"
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-0.5">
                <p className="text-xs font-extrabold text-[#044B2F]">
                  Scan untuk Lihat Menu &amp; Voucher Gratis
                </p>
                <p className="text-[10px] text-slate-500">
                  Tamu &amp; member belum login bisa langsung melihat menu gratis (Rp 0) &amp; berbayar.
                </p>
              </div>
            </div>
          </div>

          {/* Custom Center Logo Controls — Owner Only */}
          {allowCustomize ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-extrabold text-slate-800 block">
                    Logo Tengah QR (Pemilik Mitra)
                  </span>
                  <span className="text-[9.5px] text-slate-500">
                    {savingSettings ? 'Menyimpan perubahan...' : 'Perubahan tampil ke semua pengunjung.'}
                  </span>
                </div>
                <div className="inline-flex rounded-full bg-white border border-slate-200 p-0.5 text-[9.5px] font-bold shrink-0">
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => persistQrSettings(logoMode, 'circle')}
                    className={`px-2 py-0.5 rounded-full cursor-pointer transition disabled:opacity-50 ${
                      badgeShape === 'circle'
                        ? 'bg-[#0B7A4B] text-white'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Bulat
                  </button>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={() => persistQrSettings(logoMode, 'rounded')}
                    className={`px-2 py-0.5 rounded-full cursor-pointer transition disabled:opacity-50 ${
                      badgeShape === 'rounded'
                        ? 'bg-[#0B7A4B] text-white'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Kotak
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { key: 'partner', label: 'Mitra', disabled: !partnerLogoSrc },
                    { key: 'gratoz', label: 'GRATOZ', disabled: false },
                    { key: 'custom', label: 'Custom', disabled: false },
                    { key: 'none', label: 'Polos', disabled: false },
                  ] as const
                ).map((opt) => {
                  const active = logoMode === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      disabled={opt.disabled || savingSettings}
                      onClick={() => {
                        if (opt.key === 'custom' && !customLogoUrl) {
                          customInputRef.current?.click();
                          return;
                        }
                        persistQrSettings(opt.key, badgeShape);
                      }}
                      className={`py-1.5 px-1 rounded-xl text-[10px] font-extrabold border transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        active
                          ? 'bg-[#0B7A4B] text-white border-[#0B7A4B] shadow-2xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <input
                ref={customInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadCustomLogo}
                className="hidden"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => customInputRef.current?.click()}
                  className="gratoz-press flex-1 py-1.5 px-3 rounded-full bg-white hover:bg-emerald-50 border border-emerald-200 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  {customLogoUrl ? 'Ganti Logo Custom' : 'Upload Logo Sendiri'}
                </button>
                {customLogoUrl && (
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleResetCustomLogo}
                    title="Reset ke logo default"
                    className="gratoz-press py-1.5 px-2.5 rounded-full bg-white hover:bg-rose-50 border border-slate-200 text-slate-600 hover:text-rose-600 text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-50 border border-slate-200/80 px-3 py-2 flex items-center gap-2 text-[10.5px] text-slate-600">
              <div className="w-6 h-6 rounded-full bg-emerald-100 text-[#0B7A4B] flex items-center justify-center shrink-0">
                <Lock className="w-3 h-3" />
              </div>
              <p className="leading-snug">
                QR resmi <strong className="text-slate-800">{partner.name}</strong>. Hanya pemilik mitra yang dapat mengubah tampilan logo QR.
              </p>
            </div>
          )}

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleCopyLink}
              className="gratoz-press py-2.5 px-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Salin Link
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPng}
              className="gratoz-press py-2.5 px-3 rounded-full bg-[#0B7A4B] hover:bg-[#065F3B] disabled:opacity-70 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading ? 'Menyiapkan...' : 'Download QR'}
            </button>
          </div>

          {!hidePublicLink && (
            <Link
              to={publicPath}
              onClick={onClose}
              className="gratoz-press w-full py-2.5 px-4 rounded-full bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#044B2F] text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka Halaman Publik Mitra
            </Link>
          )}
        </div>
      </div>
    </div>,
    (mobilePreviewMode && document.getElementById('gratoz-mobile-frame')) || document.body
  );
}
