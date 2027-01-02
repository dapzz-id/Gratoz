<?php

use App\Http\Middleware\EnsureActiveAccount;
use App\Http\Middleware\EnsureFeatureEnabled;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->trustProxies(
            at: ['127.0.0.1', '::1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'],
            headers: Request::HEADER_X_FORWARDED_FOR
                | Request::HEADER_X_FORWARDED_HOST
                | Request::HEADER_X_FORWARDED_PORT
                | Request::HEADER_X_FORWARDED_PROTO
        );
        $middleware->append(SecurityHeaders::class);
        $middleware->alias([
            'active_account' => EnsureActiveAccount::class,
            'feature' => EnsureFeatureEnabled::class,
            'role' => EnsureRole::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        $exceptions->render(function (\Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            $friendlyServerError = 'Maaf, fitur ini sedang mengalami kendala teknis sementara. Silakan coba beberapa saat lagi.';

            if ($e instanceof AuthenticationException) {
                return response()->json([
                    'message' => 'Silakan login terlebih dahulu untuk melanjutkan.',
                ], 401);
            }

            if ($e instanceof AuthorizationException) {
                $msg = trim((string) $e->getMessage());
                $isSystemText = $msg === '' || stripos($msg, 'This action is unauthorized') !== false;
                return response()->json([
                    'message' => $isSystemText
                        ? 'Anda tidak memiliki izin untuk mengakses atau melakukan tindakan ini.'
                        : $msg,
                ], 403);
            }

            if ($e instanceof ValidationException) {
                $errors = $e->errors();
                $firstMessage = collect($errors)->flatten()->first();
                $cleanTopMessage = is_string($firstMessage) && trim($firstMessage) !== ''
                    ? trim($firstMessage)
                    : 'Mohon periksa dan lengkapi data yang Anda masukkan.';

                return response()->json([
                    'message' => $cleanTopMessage,
                    'errors' => $errors,
                ], $e->status);
            }

            if ($e instanceof ModelNotFoundException) {
                return response()->json([
                    'message' => 'Data yang Anda cari tidak ditemukan atau sudah tidak tersedia.',
                ], 404);
            }

            if ($e instanceof ThrottleRequestsException) {
                return response()->json([
                    'message' => 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu beberapa saat lalu coba lagi.',
                ], 429);
            }

            if ($e instanceof PostTooLargeException) {
                return response()->json([
                    'message' => 'Ukuran file atau data yang diunggah melebihi batas maksimal server.',
                ], 413);
            }

            if ($e instanceof TokenMismatchException) {
                return response()->json([
                    'message' => 'Sesi formulir telah kedaluwarsa. Silakan muat ulang lalu coba lagi.',
                ], 419);
            }

            if ($e instanceof QueryException || $e instanceof \PDOException) {
                return response()->json(['message' => $friendlyServerError], 500);
            }

            if ($e instanceof HttpExceptionInterface) {
                $status = $e->getStatusCode();
                $msg = trim((string) $e->getMessage());
                $looksTechnicalOrEnglish = $msg === ''
                    || preg_match('/^(Unauthenticated|Unauthorized|Forbidden|Not Found|Too Many Attempts|The route .* could not be found|No query results|The .* method is not supported)/i', $msg)
                    || preg_match('/sqlstate|sqlite|mysql|pdo|exception|stack trace|database|[a-z]:\\\\|\/var\/|\/www\//i', $msg);

                if ($status >= 500) {
                    return response()->json(['message' => $friendlyServerError], $status);
                }

                $fallbackByStatus = match ($status) {
                    401 => 'Silakan login terlebih dahulu untuk melanjutkan.',
                    403 => 'Anda tidak memiliki izin untuk mengakses atau melakukan tindakan ini.',
                    404 => 'Data atau halaman yang Anda cari tidak ditemukan.',
                    405 => 'Metode permintaan tidak didukung.',
                    413 => 'Ukuran file atau data yang diunggah melebihi batas maksimal.',
                    419 => 'Sesi formulir telah kedaluwarsa. Silakan muat ulang lalu coba lagi.',
                    429 => 'Terlalu banyak percobaan dalam waktu singkat. Silakan tunggu beberapa saat lalu coba lagi.',
                    default => 'Permintaan tidak dapat diproses. Mohon periksa kembali data Anda.',
                };

                return response()->json([
                    'message' => $looksTechnicalOrEnglish ? $fallbackByStatus : $msg,
                ], $status);
            }

            return response()->json(['message' => $friendlyServerError], 500);
        });
    })->create();
