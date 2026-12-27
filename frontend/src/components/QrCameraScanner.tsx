import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { CameraOff, RefreshCw } from 'lucide-react';

/**
 * Extracts a usable GRATOZ voucher code / QR token from raw decoded QR text.
 * Handles plain strings (voucher_code / qr_token), JSON payloads, and URLs with query params.
 */
export function extractQrCode(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // JSON payload support
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      const candidate =
        parsed.voucher_code ?? parsed.qr_token ?? parsed.code ?? parsed.token;
      if (typeof candidate === 'string' && candidate.trim()) {
        return candidate.trim();
      }
    } catch {
      // fall through to URL / raw handling
    }
  }

  // URL payload support
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const fromQuery =
        url.searchParams.get('code') ||
        url.searchParams.get('token') ||
        url.searchParams.get('qr_token') ||
        url.searchParams.get('voucher_code');
      if (fromQuery?.trim()) return fromQuery.trim();
    } catch {
      // fall through
    }
  }

  return trimmed;
}

/**
 * Decodes a QR code directly from an image File (camera photo capture or gallery upload).
 * Works on plain HTTP LAN browsers where live getUserMedia is restricted.
 */
export async function decodeQrFromImageFile(file: File): Promise<string | null> {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar QR.'));
      el.src = bitmapUrl;
    });

    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, width, height);
    const imageData = ctx.getImageData(0, 0, width, height);
    const result = jsQR(imageData.data, width, height, {
      inversionAttempts: 'attemptBoth',
    });

    return result?.data ? extractQrCode(result.data) : null;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

interface QrCameraScannerProps {
  active: boolean;
  torchOn?: boolean;
  onScan: (code: string) => void;
  onError?: (message: string) => void;
  onTorchSupported?: (supported: boolean) => void;
  className?: string;
}

export function QrCameraScanner({
  active,
  torchOn = false,
  onScan,
  onError,
  onTorchSupported,
  className = '',
}: QrCameraScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ value: string; at: number }>({ value: '', at: 0 });
  const rafRef = useRef<number | null>(null);
  const lastTickRef = useRef<number>(0);

  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const onTorchSupportedRef = useRef(onTorchSupported);
  onTorchSupportedRef.current = onTorchSupported;

  const [status, setStatus] = useState<'idle' | 'starting' | 'scanning' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [retryKey, setRetryKey] = useState(0);

  // Stop helper
  const stopStream = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  // Start / stop camera lifecycle
  useEffect(() => {
    if (!active) {
      stopStream();
      setStatus('idle');
      setErrorMsg('');
      return;
    }

    let cancelled = false;

    const startCamera = async () => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        const msg =
          !window.isSecureContext
            ? 'Kamera live memerlukan HTTPS (atau aplikasi Android). Gunakan tombol "Foto / Galeri QR" di bawah.'
            : 'Perangkat ini tidak mendukung akses kamera live. Gunakan tombol "Foto / Galeri QR" atau input manual.';
        if (!cancelled) {
          setStatus('error');
          setErrorMsg(msg);
          onErrorRef.current?.(msg);
        }
        return;
      }

      setStatus('starting');
      setErrorMsg('');

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        // Detect hardware torch capability
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          onTorchSupportedRef.current?.(Boolean(caps.torch));
        } else {
          onTorchSupportedRef.current?.(false);
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        if (!cancelled) {
          setStatus('scanning');
        }

        const tick = (ts: number) => {
          if (cancelled) return;
          rafRef.current = requestAnimationFrame(tick);

          // Decode at ~12 fps for crisp responsiveness without draining battery
          if (ts - lastTickRef.current < 80) return;
          lastTickRef.current = ts;

          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (!vid || !canvas || vid.readyState < vid.HAVE_ENOUGH_DATA) return;

          const targetW = Math.min(720, vid.videoWidth || 640);
          const ratio = targetW / (vid.videoWidth || 640);
          const targetH = Math.max(1, Math.round((vid.videoHeight || 480) * ratio));

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;

          ctx.drawImage(vid, 0, 0, targetW, targetH);
          const imageData = ctx.getImageData(0, 0, targetW, targetH);
          const code = jsQR(imageData.data, targetW, targetH, {
            inversionAttempts: 'attemptBoth',
          });

          if (code?.data) {
            const clean = extractQrCode(code.data);
            const now = Date.now();
            if (
              clean &&
              (clean !== lastScannedRef.current.value || now - lastScannedRef.current.at > 2600)
            ) {
              lastScannedRef.current = { value: clean, at: now };
              if (typeof navigator.vibrate === 'function') {
                try {
                  navigator.vibrate(60);
                } catch {
                  // ignore vibrate errors
                }
              }
              onScanRef.current(clean);
            }
          }
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch (err) {
        if (cancelled) return;
        const name = err instanceof Error ? err.name : '';
        const msg =
          name === 'NotAllowedError' || name === 'PermissionDeniedError'
            ? 'Izin kamera ditolak. Aktifkan izin Kamera untuk aplikasi GRATOZ di Pengaturan ponsel.'
            : name === 'NotFoundError' || name === 'DevicesNotFoundError'
            ? 'Kamera belakang tidak ditemukan pada perangkat ini. Gunakan "Foto / Galeri QR" atau input manual.'
            : name === 'NotReadableError'
            ? 'Kamera sedang digunakan aplikasi lain. Tutup aplikasi lain lalu coba lagi.'
            : 'Tidak dapat membuka kamera live. Gunakan tombol "Foto / Galeri QR" atau input manual.';
        setStatus('error');
        setErrorMsg(msg);
        onErrorRef.current?.(msg);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      stopStream();
    };
  }, [active, retryKey]);

  // Apply torch constraint dynamically
  useEffect(() => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || typeof track.applyConstraints !== 'function') return;
    const caps = (typeof track.getCapabilities === 'function'
      ? track.getCapabilities()
      : {}) as MediaTrackCapabilities & { torch?: boolean };
    if (!caps.torch) return;
    track
      .applyConstraints({
        advanced: [{ torch: torchOn } as MediaTrackConstraintSet],
      })
      .catch(() => {
        // ignore unsupported torch runtime failures
      });
  }, [torchOn, status]);

  return (
    <div className={`relative w-full h-full overflow-hidden bg-slate-950 ${className}`}>
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className={`w-full h-full object-cover ${status === 'scanning' ? 'opacity-100' : 'opacity-0'} transition-opacity duration-200`}
      />
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />

      {status === 'starting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white bg-slate-950/75 px-4 text-center">
          <div className="w-8 h-8 rounded-full border-3 border-[#4ADE80]/30 border-t-[#4ADE80] animate-spin" />
          <p className="text-[11px] font-bold">Mengaktifkan kamera…</p>
        </div>
      )}

      {status === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 text-white bg-slate-950/88 px-4 text-center">
          <CameraOff className="w-8 h-8 text-amber-300" />
          <p className="text-[10.5px] font-semibold leading-snug text-slate-100 max-w-[240px]">
            {errorMsg}
          </p>
          <button
            type="button"
            onClick={() => setRetryKey((k) => k + 1)}
            className="gratoz-press inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-[10.5px] font-extrabold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Coba Lagi
          </button>
        </div>
      )}
    </div>
  );
}
