<?php

use App\Http\Middleware\EnsureActiveAccount;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\SecurityHeaders;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;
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
        $middleware->append(SecurityHeaders::class);
        $middleware->alias([
            'active_account' => EnsureActiveAccount::class,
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

            if (
                $e instanceof ValidationException ||
                $e instanceof AuthenticationException ||
                $e instanceof AuthorizationException ||
                $e instanceof ModelNotFoundException
            ) {
                return null;
            }

            if ($e instanceof HttpExceptionInterface && $e->getStatusCode() < 500) {
                return null;
            }

            $friendlyMessage = 'Maaf, fitur ini sedang mengalami kendala teknis. Silakan coba beberapa saat lagi.';

            if ($e instanceof QueryException || $e instanceof \PDOException) {
                return response()->json(['message' => $friendlyMessage], 500);
            }

            if ($e instanceof HttpExceptionInterface) {
                $msg = (string) $e->getMessage();
                $looksTechnical = $msg === '' || preg_match('/sqlstate|sqlite|mysql|pdo|exception|stack trace|database|[a-z]:\\\\|\/var\/|\/www\//i', $msg);
                return response()->json(
                    ['message' => $looksTechnical ? $friendlyMessage : $msg],
                    $e->getStatusCode()
                );
            }

            return response()->json(['message' => $friendlyMessage], 500);
        });
    })->create();
