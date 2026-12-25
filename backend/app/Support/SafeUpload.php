<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class SafeUpload
{
    private const ALLOWED_MIME_EXTENSIONS = [
        'image/jpeg' => 'jpg',
        'image/jpg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    /**
     * Validate actual image bytes and MIME type, generate a safe filename, and store it.
     */
    public static function storeImage(
        Request $request,
        UploadedFile $file,
        string $subdir,
        string $prefix,
        string $fieldName = 'photo'
    ): string {
        $realPath = $file->getRealPath();
        $mime = strtolower((string) ($file->getMimeType() ?: ''));

        if (! isset(self::ALLOWED_MIME_EXTENSIONS[$mime]) || ! $realPath || @getimagesize($realPath) === false) {
            throw ValidationException::withMessages([
                $fieldName => ['File yang diunggah harus berupa gambar valid (JPG, PNG, atau WEBP).'],
            ]);
        }

        $safeSubdir = trim(preg_replace('/[^a-z0-9\-_]/i', '', $subdir) ?: 'misc', '/');
        $safePrefix = preg_replace('/[^a-z0-9\-_]/i', '', $prefix) ?: 'img';
        $ext = self::ALLOWED_MIME_EXTENSIONS[$mime];

        $dir = public_path('uploads/' . $safeSubdir);
        File::ensureDirectoryExists($dir);

        $filename = $safePrefix . '-' . time() . '-' . Str::lower(Str::random(10)) . '.' . $ext;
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
