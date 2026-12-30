import { File as ExpoFile } from 'expo-file-system';

export type MobileMediaKind = 'image' | 'video' | 'document';

const DEFAULT_MAX_BYTES: Record<MobileMediaKind, number> = {
  image: 5 * 1024 * 1024,     // 5 MB
  video: 25 * 1024 * 1024,    // 25 MB
  document: 10 * 1024 * 1024, // 10 MB
};

function hasDangerousSignature(bytes: Uint8Array): boolean {
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    return true;
  }
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    return true;
  }

  let head = '';
  const len = Math.min(bytes.length, 256);
  for (let i = 0; i < len; i += 1) {
    head += String.fromCharCode(bytes[i]);
  }
  const normalized = head.trimStart().toLowerCase();

  return (
    normalized.startsWith('<?php') ||
    normalized.startsWith('<?=') ||
    normalized.startsWith('<script') ||
    normalized.startsWith('<svg') ||
    normalized.startsWith('<!doctype') ||
    normalized.startsWith('<html') ||
    normalized.startsWith('<?xml') ||
    normalized.startsWith('#!/') ||
    normalized.includes('<?php') ||
    normalized.includes('<script')
  );
}

function matchesMagicBytes(kind: MobileMediaKind, bytes: Uint8Array): boolean {
  if (kind === 'image') {
    if (bytes.length < 12) return false;
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    const isPng =
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a;
    const isWebp =
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50;
    return isJpeg || isPng || isWebp;
  }

  if (kind === 'video') {
    if (bytes.length < 12) return false;
    const isMp4OrMov =
      bytes[4] === 0x66 && bytes[5] === 0x74 && bytes[6] === 0x79 && bytes[7] === 0x70;
    const isWebm =
      bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
    return isMp4OrMov || isWebm;
  }

  if (bytes.length < 5) return false;
  const isPdf =
    bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
  const isZipOoxml =
    bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  return isPdf || isZipOoxml;
}

/**
 * Verify local mobile URI file size & real magic bytes before creating a multipart FormData upload.
 */
export async function validateSafeMobileMedia(
  uri: string,
  options: {
    kind?: MobileMediaKind;
    maxBytes?: number;
    knownFileSize?: number | null;
  } = {}
): Promise<void> {
  const kind = options.kind ?? 'image';
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES[kind];

  const file = new ExpoFile(uri);
  const fileSize = options.knownFileSize ?? file.size ?? 0;

  if (fileSize <= 0) {
    throw new Error('File media kosong atau tidak dapat dibaca.');
  }

  if (fileSize > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
    throw new Error(`Ukuran file terlalu besar (maksimal ${maxMb} MB).`);
  }

  const headBuffer = await file.slice(0, 256).arrayBuffer();
  const bytes = new Uint8Array(headBuffer);

  if (hasDangerousSignature(bytes)) {
    throw new Error('File ditolak karena terdeteksi mengandung skrip atau konten berbahaya.');
  }

  if (!matchesMagicBytes(kind, bytes)) {
    const msg =
      kind === 'image'
        ? 'Isi file bukan gambar JPG, PNG, atau WEBP asli yang valid.'
        : kind === 'video'
        ? 'Isi file bukan video MP4, MOV, atau WEBM valid.'
        : 'Isi file bukan dokumen PDF, DOCX, atau XLSX valid.';
    throw new Error(msg);
  }
}
