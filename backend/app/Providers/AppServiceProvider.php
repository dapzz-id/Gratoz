<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Safety guard for persistent pooled DB connections under PHP-FPM/web SAPI:
        // 1) Enforce PostgreSQL statement/lock/idle-in-transaction timeouts per connection
        //    so runaway queries or abandoned locks cannot exhaust the pool.
        // 2) Never allow an uncommitted transaction to leak into the next HTTP request.
        if (PHP_SAPI !== 'cli' && ! $this->app->runningUnitTests()) {
            Event::listen(ConnectionEstablished::class, function (ConnectionEstablished $event): void {
                if ($event->connection->getDriverName() !== 'pgsql') {
                    return;
                }
                $stmtMs = max(1000, (int) config('database.connections.pgsql.statement_timeout_ms', 30000));
                $lockMs = max(1000, (int) config('database.connections.pgsql.lock_timeout_ms', 10000));
                $idleTxMs = max(1000, (int) config('database.connections.pgsql.idle_in_transaction_session_timeout_ms', 15000));
                try {
                    $pdo = $event->connection->getPdo();
                    $pdo->exec("SET statement_timeout = {$stmtMs}");
                    $pdo->exec("SET lock_timeout = {$lockMs}");
                    $pdo->exec("SET idle_in_transaction_session_timeout = {$idleTxMs}");
                } catch (\Throwable) {
                    // Graceful skip if managed proxy/pooler restricts session SET
                }
            });

            $this->app->terminating(function (): void {
                foreach (DB::getConnections() as $connection) {
                    try {
                        if ($connection->transactionLevel() > 0) {
                            $connection->rollBack(0);
                        }
                    } catch (\Throwable) {
                        $connection->disconnect();
                    }
                }
            });
        }

        RateLimiter::for('auth-login', function (Request $request) {
            $idKey = strtolower(trim((string) $request->input('identifier', '')));
            return [
                Limit::perMinute(10)->by($request->ip() . '|' . hash('sha256', $idKey)),
                Limit::perMinute(25)->by('login-ip|' . $request->ip()),
            ];
        });

        RateLimiter::for('auth-register', function (Request $request) {
            return Limit::perMinute(5)->by('register|' . $request->ip());
        });

        RateLimiter::for('auth-otp-request', function (Request $request) {
            $idKey = strtolower(trim((string) $request->input('identifier', '')));
            return [
                Limit::perMinute(3)->by('otp-id|' . hash('sha256', $idKey)),
                Limit::perMinute(10)->by('otp-ip|' . $request->ip()),
            ];
        });

        RateLimiter::for('auth-otp-verify', function (Request $request) {
            $idKey = strtolower(trim((string) $request->input('identifier', '')));
            return [
                Limit::perMinute(8)->by('otp-verify-id|' . hash('sha256', $idKey)),
                Limit::perMinute(15)->by('otp-verify-ip|' . $request->ip()),
            ];
        });

        RateLimiter::for('auth-refresh', function (Request $request) {
            return Limit::perMinute(30)->by('refresh|' . $request->ip());
        });

        RateLimiter::for('feedback', function (Request $request) {
            return Limit::perMinute(10)->by('feedback|' . ($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('voucher-claim', function (Request $request) {
            return Limit::perMinute(20)->by('claim|' . ($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('voucher-verify', function (Request $request) {
            return Limit::perMinute(30)->by('verify|' . ($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('media-upload', function (Request $request) {
            return Limit::perMinute(20)->by('upload|' . ($request->user()?->id ?: $request->ip()));
        });

        RateLimiter::for('topup-create', function (Request $request) {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return [
                Limit::perMinute(20)->by($key),
                Limit::perHour(100)->by($key),
            ];
        });

        RateLimiter::for('topup-read', function (Request $request) {
            $key = $request->user()?->id ? 'user:'.$request->user()->id : 'ip:'.$request->ip();

            return Limit::perMinute(120)->by($key);
        });

        RateLimiter::for('fluxpay-webhook', function (Request $request) {
            return Limit::perMinute(120)->by((string) $request->ip());
        });

        RateLimiter::for('pdp-export', function (Request $request) {
            $key = $request->user()?->id ? 'pdp-export:user:'.$request->user()->id : 'pdp-export:ip:'.$request->ip();

            return Limit::perHour(5)->by($key);
        });

        RateLimiter::for('api-authenticated', function (Request $request) {
            $key = $request->user()?->id ? 'auth-api:user:'.$request->user()->id : 'auth-api:ip:'.$request->ip();

            return Limit::perMinute(90)->by($key);
        });
    }
}
