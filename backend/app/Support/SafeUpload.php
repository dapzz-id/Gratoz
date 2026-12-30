<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SafeUpload
{
    public const MAX_IMAGE_BYTES = 5 * 1024 * 1024;    // 5 MB
    public const MAX_VIDEO_BYTES = 25 * 1024 * 1024;   // 25 MB
    public const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024; // 10 MB
    private const MAX_IMAGE_DIMENSION_PX = 6000;

    private const ALLOWED_IMAGE_MIME_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    private const ALLOWED_VIDEO_MIME_EXTENSIONS = [
        'video/mp4' => 'mp4',
        'video/quicktime' => 'mov',
        'video/webm' => 'webm',
    ];

    private const ALLOWED_DOCUMENT_MIME_EXTENSIONS = [
        'application/pdf' => 'pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'xlsx',
    ];

    /**
     * Validate actual image magic bytes, reject disguised malware/scripts, strip EXIF/polyglot
     * payloads by re-encoding via GD into high-quality WebP, and store cleanly.
     */
    public static function storeImage(
        Request $request,
        UploadedFile $file,
        string $subdir,
        string $prefix,
        string $fieldName = 'photo',
        int $maxBytes = self::MAX_IMAGE_BYTES,
        int $maxWidth = 1920,
        int $maxHeight = 1920,
        int $quality = 88
    ): string {
        $realPath = $file->getRealPath();
        $size = (int) ($file->getSize() ?: ($realPath && is_file($realPath) ? filesize($realPath) : 0));

        if (! $realPath || ! is_file($realPath) || $size <= 0) {
            throw ValidationException::withMessages([
                $fieldName => ['File gambar kosong atau tidak valid.'],
            ]);
        }

        if ($size > $maxBytes) {
            $maxMb = round($maxBytes / (1024 * 1024), 1);
            throw ValidationException::withMessages([
                $fieldName => ["Ukuran gambar melebihi batas maksimum {$maxMb} MB."],
            ]);
        }

        $bytes = @file_get_contents($realPath);
        if (! is_string($bytes) || strlen($bytes) < 12) {
            throw ValidationException::withMessages([
                $fieldName => ['File gambar tidak dapat dibaca atau rusak.'],
            ]);
        }

        self::assertNoDangerousSignatures($bytes, $fieldName);

        $mime = self::detectRealMime($realPath, (string) ($file->getMimeType() ?: ''));
        if (! isset(self::ALLOWED_IMAGE_MIME_EXTENSIONS[$mime]) || ! self::matchesImageMagicBytes($bytes, $mime)) {
            throw ValidationException::withMessages([
                $fieldName => ['File yang diunggah harus berupa gambar asli yang valid (JPG, PNG, atau WEBP).'],
            ]);
        }

        $imageInfo = @getimagesize($realPath);
        if ($imageInfo === false || empty($imageInfo[0]) || empty($imageInfo[1])) {
            throw ValidationException::withMessages([
                $fieldName => ['Konten gambar tidak valid atau rusak.'],
            ]);
        }

        return self::encodeAndStoreImageBytes(
            $request,
            $bytes,
            $mime,
            $subdir,
            $prefix,
            $fieldName,
            (int) $imageInfo[0],
            (int) $imageInfo[1],
            $realPath,
            $maxWidth,
            $maxHeight,
            $quality,
            $file
        );
    }

    /**
     * Validate raw binary image bytes fetched from trusted remote providers (e.g. OAuth avatar)
     * and store them locally as compressed, sanitized WebP.
     */
    public static function storeImageFromBytes(
        Request $request,
        string $bytes,
        string $subdir,
        string $prefix,
        string $fieldName = 'photo',
        int $maxBytes = self::MAX_IMAGE_BYTES,
        int $maxWidth = 512,
        int $maxHeight = 512,
        int $quality = 88
    ): string {
        $size = strlen($bytes);
        if ($size < 12 || $size > $maxBytes) {
            throw ValidationException::withMessages([
                $fieldName => ['Ukuran gambar tidak valid atau melebihi batas.'],
            ]);
        }

        self::assertNoDangerousSignatures($bytes, $fieldName);

        $mime = '';
        if (function_exists('finfo_open')) {
            $finfo = @finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $detected = @finfo_buffer($finfo, $bytes);
                @finfo_close($finfo);
                if (is_string($detected)) {
                    $mime = strtolower($detected);
                }
            }
        }
        if ($mime === '' && function_exists('getimagesizefromstring')) {
            $meta = @getimagesizefromstring($bytes);
            if (is_array($meta) && ! empty($meta['mime'])) {
                $mime = strtolower((string) $meta['mime']);
            }
        }

        if (! isset(self::ALLOWED_IMAGE_MIME_EXTENSIONS[$mime]) || ! self::matchesImageMagicBytes($bytes, $mime)) {
            throw ValidationException::withMessages([
                $fieldName => ['Konten gambar tidak didukung atau tidak valid.'],
            ]);
        }

        $imageInfo = function_exists('getimagesizefromstring') ? @getimagesizefromstring($bytes) : false;
        if ($imageInfo === false || empty($imageInfo[0]) || empty($imageInfo[1])) {
            throw ValidationException::withMessages([
                $fieldName => ['Konten gambar rusak atau tidak valid.'],
            ]);
        }

        return self::encodeAndStoreImageBytes(
            $request,
            $bytes,
            $mime,
            $subdir,
            $prefix,
            $fieldName,
            (int) $imageInfo[0],
            (int) $imageInfo[1],
            null,
            $maxWidth,
            $maxHeight,
            $quality,
            null
        );
    }

    private static function encodeAndStoreImageBytes(
        Request $request,
        string $bytes,
        string $mime,
        string $subdir,
        string $prefix,
        string $fieldName,
        int $origW,
        int $origH,
        ?string $sourceRealPath,
        int $maxWidth,
        int $maxHeight,
        int $quality,
        ?UploadedFile $fallbackUploadedFile
    ): string {
        if ($origW > self::MAX_IMAGE_DIMENSION_PX || $origH > self::MAX_IMAGE_DIMENSION_PX) {
            throw ValidationException::withMessages([
                $fieldName => ['Dimensi gambar terlalu besar (maksimal 6000x6000 piksel).'],
            ]);
        }

        $safeSubdir = trim(preg_replace('/[^a-z0-9\-_]/i', '', $subdir) ?: 'misc', '/');
        $safePrefix = preg_replace('/[^a-z0-9\-_]/i', '', $prefix) ?: 'img';
        $dir = public_path('uploads/' . $safeSubdir);
        File::ensureDirectoryExists($dir);

        // Re-encode via GD -> strips EXIF & any trailing polyglot bytes, preserves high quality & converts to WebP
        if (function_exists('imagecreatefromstring')) {
            $src = @imagecreatefromstring($bytes);
            if ($src === false) {
                throw ValidationException::withMessages([
                    $fieldName => ['File gambar rusak atau disamarkan dan tidak dapat diproses.'],
                ]);
            }

            if ($sourceRealPath && ($mime === 'image/jpeg' || $mime === 'image/jpg')) {
                $src = self::normalizeExifOrientation($src, $sourceRealPath);
                $origW = imagesx($src);
                $origH = imagesy($src);
            }

            $ratio = min($maxWidth / max(1, $origW), $maxHeight / max(1, $origH), 1);
            $targetW = max(1, (int) round($origW * $ratio));
            $targetH = max(1, (int) round($origH * $ratio));

            $canvas = imagecreatetruecolor($targetW, $targetH);
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
            imagefill($canvas, 0, 0, $transparent);
            imagecopyresampled($canvas, $src, 0, 0, 0, 0, $targetW, $targetH, $origW, $origH);
            imagedestroy($src);

            if (function_exists('imagewebp')) {
                $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.webp';
                $destPath = $dir . DIRECTORY_SEPARATOR . $filename;
                if (@imagewebp($canvas, $destPath, max(65, min(95, $quality)))) {
                    imagedestroy($canvas);
                    return self::publicBaseUrl($request) . '/uploads/' . $safeSubdir . '/' . $filename;
                }
            }

            $fallbackExt = self::ALLOWED_IMAGE_MIME_EXTENSIONS[$mime];
            $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.' . $fallbackExt;
            $destPath = $dir . DIRECTORY_SEPARATOR . $filename;
            $saved = match ($fallbackExt) {
                'png' => @imagepng($canvas, $destPath, 6),
                default => @imagejpeg($canvas, $destPath, max(75, min(95, $quality))),
            };
            imagedestroy($canvas);

            if ($saved) {
                return self::publicBaseUrl($request) . '/uploads/' . $safeSubdir . '/' . $filename;
            }
        }

        $ext = self::ALLOWED_IMAGE_MIME_EXTENSIONS[$mime];
        $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.' . $ext;
        if ($fallbackUploadedFile) {
            $fallbackUploadedFile->move($dir, $filename);
        } else {
            File::put($dir . DIRECTORY_SEPARATOR . $filename, $bytes);
        }

        return self::publicBaseUrl($request) . '/uploads/' . $safeSubdir . '/' . $filename;
    }

    /**
     * Validate actual video file magic bytes, block malware/script payloads, enforce max MB, and store safely.
     */
    public static function storeVideo(
        Request $request,
        UploadedFile $file,
        string $subdir,
        string $prefix,
        string $fieldName = 'video',
        int $maxBytes = self::MAX_VIDEO_BYTES
    ): string {
        $realPath = $file->getRealPath();
        $size = (int) ($file->getSize() ?: ($realPath && is_file($realPath) ? filesize($realPath) : 0));

        if (! $realPath || ! is_file($realPath) || $size <= 0) {
            throw ValidationException::withMessages([
                $fieldName => ['File video kosong atau tidak valid.'],
            ]);
        }

        if ($size > $maxBytes) {
            $maxMb = round($maxBytes / (1024 * 1024), 1);
            throw ValidationException::withMessages([
                $fieldName => ["Ukuran video melebihi batas maksimum {$maxMb} MB."],
            ]);
        }

        $header = @file_get_contents($realPath, false, null, 0, 8192);
        if (! is_string($header) || strlen($header) < 12) {
            throw ValidationException::withMessages([
                $fieldName => ['File video tidak dapat dibaca atau rusak.'],
            ]);
        }

        self::assertNoDangerousSignatures($header, $fieldName);

        $mime = self::detectRealMime($realPath, (string) ($file->getMimeType() ?: ''));
        if (! isset(self::ALLOWED_VIDEO_MIME_EXTENSIONS[$mime]) || ! self::matchesVideoMagicBytes($header, $mime)) {
            throw ValidationException::withMessages([
                $fieldName => ['File yang diunggah harus berupa video valid (MP4, MOV, atau WEBM).'],
            ]);
        }

        $safeSubdir = trim(preg_replace('/[^a-z0-9\-_]/i', '', $subdir) ?: 'videos', '/');
        $safePrefix = preg_replace('/[^a-z0-9\-_]/i', '', $prefix) ?: 'vid';
        $ext = self::ALLOWED_VIDEO_MIME_EXTENSIONS[$mime];

        $dir = public_path('uploads/' . $safeSubdir);
        File::ensureDirectoryExists($dir);

        $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.' . $ext;
        $file->move($dir, $filename);

        return self::publicBaseUrl($request) . '/uploads/' . $safeSubdir . '/' . $filename;
    }

    /**
     * Validate document magic bytes (PDF / DOCX / XLSX), reject embedded scripts/macros/executables,
     * enforce max MB, and store safely.
     */
    public static function storeDocument(
        Request $request,
        UploadedFile $file,
        string $subdir,
        string $prefix,
        string $fieldName = 'document',
        int $maxBytes = self::MAX_DOCUMENT_BYTES
    ): string {
        $realPath = $file->getRealPath();
        $size = (int) ($file->getSize() ?: ($realPath && is_file($realPath) ? filesize($realPath) : 0));

        if (! $realPath || ! is_file($realPath) || $size <= 0) {
            throw ValidationException::withMessages([
                $fieldName => ['File dokumen kosong atau tidak valid.'],
            ]);
        }

        if ($size > $maxBytes) {
            $maxMb = round($maxBytes / (1024 * 1024), 1);
            throw ValidationException::withMessages([
                $fieldName => ["Ukuran dokumen melebihi batas maksimum {$maxMb} MB."],
            ]);
        }

        $bytes = @file_get_contents($realPath);
        if (! is_string($bytes) || strlen($bytes) < 8) {
            throw ValidationException::withMessages([
                $fieldName => ['File dokumen tidak dapat dibaca atau rusak.'],
            ]);
        }

        self::assertNoDangerousSignatures($bytes, $fieldName);

        $mime = self::detectRealMime($realPath, (string) ($file->getMimeType() ?: ''));
        $ext = strtolower((string) $file->getClientOriginalExtension());

        // OOXML formats (.docx/.xlsx) are ZIP containers detected as application/zip by finfo
        if ($mime === 'application/zip' && in_array($ext, ['docx', 'xlsx'], true)) {
            $mime = $ext === 'docx'
                ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
                : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        }

        if (! isset(self::ALLOWED_DOCUMENT_MIME_EXTENSIONS[$mime]) || ! self::matchesDocumentMagicBytes($bytes, $mime)) {
            throw ValidationException::withMessages([
                $fieldName => ['Dokumen harus berupa PDF, DOCX, atau XLSX asli yang valid.'],
            ]);
        }

        if ($mime === 'application/pdf') {
            if (preg_match('/\/(?:JavaScript|JS|Launch|OpenAction|AA|RichMedia)\b/i', $bytes)) {
                throw ValidationException::withMessages([
                    $fieldName => ['Dokumen PDF ditolak karena mengandung skrip atau aksi otomatis berbahaya.'],
                ]);
            }
        } elseif (stripos($bytes, 'vbaProject.bin') !== false || stripos($bytes, '<script') !== false) {
            throw ValidationException::withMessages([
                $fieldName => ['Dokumen Office dengan macro atau skrip tertanam tidak diizinkan.'],
            ]);
        }

        $safeSubdir = trim(preg_replace('/[^a-z0-9\-_]/i', '', $subdir) ?: 'docs', '/');
        $safePrefix = preg_replace('/[^a-z0-9\-_]/i', '', $prefix) ?: 'doc';
        $finalExt = self::ALLOWED_DOCUMENT_MIME_EXTENSIONS[$mime];

        $dir = public_path('uploads/' . $safeSubdir);
        File::ensureDirectoryExists($dir);

        $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.' . $finalExt;
        $file->move($dir, $filename);

        return self::publicBaseUrl($request) . '/uploads/' . $safeSubdir . '/' . $filename;
    }

    /**
     * Safely delete a previously uploaded file inside a specific uploads subdirectory.
     */
    public static function deleteIfLocal(?string $url, string $subdir): void
    {
        if (! $url) {
            return;
        }

        $safeSubdir = trim(preg_replace('/[^a-z0-9\-_]/i', '', $subdir) ?: 'misc', '/');
        $prefix = '/uploads/' . $safeSubdir . '/';
        $parsedPath = parse_url($url, PHP_URL_PATH);

        if (! is_string($parsedPath) || ! str_starts_with($parsedPath, $prefix)) {
            return;
        }

        $baseDir = realpath(public_path('uploads/' . $safeSubdir));
        $target = realpath(public_path(ltrim($parsedPath, '/')));

        if ($baseDir && $target && str_starts_with($target, $baseDir . DIRECTORY_SEPARATOR) && is_file($target)) {
            @unlink($target);
        }
    }

    private static function detectRealMime(string $realPath, string $fallbackMime): string
    {
        if (function_exists('finfo_open')) {
            $finfo = @finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo) {
                $detected = @finfo_file($finfo, $realPath);
                finfo_close($finfo);
                if (is_string($detected) && $detected !== '') {
                    return strtolower($detected);
                }
            }
        }

        return strtolower($fallbackMime);
    }

    private static function assertNoDangerousSignatures(string $bytes, string $fieldName): void
    {
        $head = ltrim(substr($bytes, 0, 512));

        // Reject ELF executables, Windows PE/MZ executables, shebang scripts, SVG/XML/HTML/PHP payloads
        if (
            str_starts_with($bytes, "\x7fELF")
            || str_starts_with($bytes, "MZ")
            || str_starts_with($head, '#!/')
            || preg_match('/^(?:<\?php|<\?=|<script|<svg|<!doctype|<html|<\?xml)/i', $head)
            || preg_match('/<\?php|<\?=\s|<script\b/i', $bytes)
        ) {
            throw ValidationException::withMessages([
                $fieldName => ['File ditolak karena terdeteksi mengandung skrip atau konten berbahaya.'],
            ]);
        }
    }

    private static function matchesImageMagicBytes(string $bytes, string $mime): bool
    {
        return match ($mime) {
            'image/jpeg', 'image/jpg' => str_starts_with($bytes, "\xFF\xD8\xFF"),
            'image/png' => str_starts_with($bytes, "\x89PNG\r\n\x1a\n"),
            'image/webp' => str_starts_with($bytes, 'RIFF') && substr($bytes, 8, 4) === 'WEBP',
            default => false,
        };
    }

    private static function matchesVideoMagicBytes(string $bytes, string $mime): bool
    {
        return match ($mime) {
            'video/mp4', 'video/quicktime' => strlen($bytes) >= 12 && substr($bytes, 4, 4) === 'ftyp',
            'video/webm' => str_starts_with($bytes, "\x1A\x45\xDF\xA3"),
            default => false,
        };
    }

    private static function matchesDocumentMagicBytes(string $bytes, string $mime): bool
    {
        return match ($mime) {
            'application/pdf' => str_starts_with($bytes, '%PDF-'),
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => str_starts_with($bytes, "PK\x03\x04")
                && str_contains($bytes, '[Content_Types].xml'),
            default => false,
        };
    }

    private static function normalizeExifOrientation(\GdImage $image, string $realPath): \GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($realPath);
        $orientation = (int) ($exif['Orientation'] ?? 1);
        $rotated = match ($orientation) {
            3 => @imagerotate($image, 180, 0),
            6 => @imagerotate($image, -90, 0),
            8 => @imagerotate($image, 90, 0),
            default => false,
        };

        if ($rotated instanceof \GdImage) {
            imagedestroy($image);
            return $rotated;
        }

        return $image;
    }

    /**
     * Prefer configured APP_URL in production to defend against Host Header Injection.
     */
    private static function publicBaseUrl(Request $request): string
    {
        if (app()->environment('production')) {
            return rtrim((string) config('app.url'), '/');
        }

        $host = $request->getHttpHost();
        if (preg_match('/^[a-zA-Z0-9.\-:]+$/', $host)) {
            $scheme = $request->isSecure() ? 'https' : 'http';
            return $scheme . '://' . $host;
        }

        return rtrim((string) config('app.url'), '/');
    }
}
