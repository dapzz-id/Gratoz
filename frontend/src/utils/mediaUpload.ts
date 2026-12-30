export type MediaKind = 'image' | 'video' | 'document';

export interface ValidateMediaOptions {
  kind: MediaKind;
  maxBytes?: number;
}

export interface PrepareImageOptions {
  maxBytes?: number;
  maxInputBytes?: number;
  maxDimension?: number;
  quality?: number;
}

const DEFAULT_MAX_BYTES: Record<MediaKind, number> = {
  image: 5 * 1024 * 1024,     // 5 MB
  video: 25 * 1024 * 1024,    // 25 MB
  document: 10 * 1024 * 1024, // 10 MB
};

function containsDangerousHeader(bytes: Uint8Array): boolean {
  // ELF executable (\x7fELF) or Windows PE executable (MZ)
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return true;
  }
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return true;
  }

  let text = '';
  const limit = Math.min(bytes.length, 512);
  for (let i = 0; i < limit; i += 1) {
    text += String.fromCharCode(bytes[i]);
  }
  const head = text.trimStart().toLowerCase();

  return (
    head.startsWith('<?php') ||
    head.startsWith('<?=') ||
    head.startsWith('<script') ||
    head.startsWith('<svg') ||
    head.startsWith('<!doctype') ||
    head.startsWith('<html') ||
    head.startsWith('<?xml') ||
    head.startsWith('#!/') ||
    head.includes('<?php') ||
    head.includes('<script')
  );
}

function matchesImageMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return true;
  }
  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return true;
  }
  return false;
}

function matchesVideoMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  // MP4 / MOV: "ftyp" at offset 4..7
  if (bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70) {
    return true;
  }
  // WebM / Matroska: 1A 45 DF A3
  if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
    return true;
  }
  return false;
}

function matchesDocumentMagicBytes(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  // PDF: %PDF-
  if (
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return true;
  }
  // DOCX / XLSX (OOXML ZIP container): PK\x03\x04
  if (bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04) {
    return true;
  }
  return false;
}

/**
 * Inspect actual magic bytes, size cap, and dangerous script/executable signatures before upload.
 */
export async function validateSafeMediaFile(
  file: File,
  { kind, maxBytes = DEFAULT_MAX_BYTES[kind] }: ValidateMediaOptions
): Promise<void> {
  if (!file || file.size <= 0) {
    throw new Error('File kosong atau tidak valid.');
  }

  if (file.size > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    throw new Error(`Ukuran file terlalu besar (maksimal ${maxMb} MB).`);
  }

  const headBuffer = await file.slice(0, 512).arrayBuffer();
  const bytes = new Uint8Array(headBuffer);

  if (containsDangerousHeader(bytes)) {
    throw new Error('File ditolak karena terdeteksi mengandung skrip atau konten berbahaya.');
  }

  if (kind === 'image' && !matchesImageMagicBytes(bytes)) {
    throw new Error('Isi file bukan gambar JPG, PNG, atau WEBP yang valid.');
  }
  if (kind === 'video' && !matchesVideoMagicBytes(bytes)) {
    throw new Error('Isi file bukan video MP4, MOV, atau WEBM yang valid.');
  }
  if (kind === 'document' && !matchesDocumentMagicBytes(bytes)) {
    throw new Error('Isi file bukan dokumen PDF, DOCX, atau XLSX yang valid.');
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('File gambar rusak atau tidak dapat didekode.'));
    img.src = src;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), type, quality);
  });
}

/**
 * Verify genuine image bytes, re-encode onto a clean Canvas (stripping EXIF & any
 * trailing polyglot payload), compress size into WebP while preserving visual crispness,
 * and verify the final upload fits maxBytes.
 */
export async function prepareSafeImageUpload(
  file: File,
  options: PrepareImageOptions = {}
): Promise<File> {
  const maxBytes = options.maxBytes ?? 5 * 1024 * 1024;
  const maxInputBytes = options.maxInputBytes ?? 25 * 1024 * 1024;
  const maxDimension = options.maxDimension ?? 1600;
  const quality = options.quality ?? 0.88;

  await validateSafeMediaFile(file, { kind: 'image', maxBytes: maxInputBytes });

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;

    if (!origW || !origH || origW > 8000 || origH > 8000) {
      throw new Error('Dimensi gambar tidak valid atau melebihi batas aman.');
    }

    const ratio = Math.min(maxDimension / origW, maxDimension / origH, 1);
    const targetW = Math.max(1, Math.round(origW * ratio));
    const targetH = Math.max(1, Math.round(origH * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser gagal memproses gambar.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Export to crisp WebP first (supported natively across modern Web, Android & iOS)
    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let ext = 'webp';
    let mime = 'image/webp';

    if (!blob || (blob.type && blob.type !== 'image/webp')) {
      blob = await canvasToBlob(canvas, 'image/jpeg', 0.9);
      ext = 'jpg';
      mime = 'image/jpeg';
    }

    if (!blob) {
      throw new Error('Gagal mengompresi gambar sebelum diunggah.');
    }

    // Gentle second compression pass only if compressed image still exceeds target maxBytes
    if (blob.size > maxBytes) {
      const retryBlob = await canvasToBlob(canvas, mime, 0.78);
      if (retryBlob && retryBlob.size < blob.size) {
        blob = retryBlob;
      }
    }

    if (blob.size > maxBytes) {
      const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
      throw new Error(`Ukuran gambar setelah kompresi masih melebihi ${maxMb} MB.`);
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'gratoz-upload';
    return new File([blob], `${baseName}.${ext}`, {
      type: mime,
      lastModified: Date.now(),
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
