<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (! Schema::hasColumn('users', 'suspended_until')) {
                    $table->timestamp('suspended_until')->nullable()->after('account_status');
                    $table->index('suspended_until', 'idx_users_suspended_until');
                }
                if (! Schema::hasColumn('users', 'banned_at')) {
                    $table->timestamp('banned_at')->nullable()->after('suspended_until');
                }
                if (! Schema::hasColumn('users', 'ban_reason')) {
                    $table->string('ban_reason', 255)->nullable()->after('banned_at');
                }
                if (! Schema::hasColumn('users', 'deleted_at')) {
                    $table->timestamp('deleted_at')->nullable()->after('updated_at');
                    $table->index('deleted_at', 'idx_users_deleted_at');
                }
            });
        }

        if (! Schema::hasTable('feature_flags')) {
            Schema::create('feature_flags', function (Blueprint $table) {
                $table->id();
                $table->string('key', 64)->unique();
                $table->string('name', 120);
                $table->text('description')->nullable();
                $table->string('category', 32)->default('core')->index();
                $table->string('access_mode', 20)->default('public')->index(); // public | allowlist | disabled
                $table->json('allowed_roles')->nullable();
                $table->json('allowed_user_ids')->nullable();
                $table->json('allowed_emails')->nullable();
                $table->string('maintenance_message', 255)->nullable();
                $table->foreignId('updated_by_user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamps();
            });
        }

        $now = now();
        $defaults = [
            [
                'key' => 'voucher_claim',
                'name' => 'Klaim Voucher Gratis',
                'description' => 'Mengatur izin klaim voucher gratis maupun berbayar saldo oleh member di Web & Mobile.',
                'category' => 'core',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Fitur klaim voucher sedang dalam pemeliharaan sementara. Silakan coba beberapa saat lagi.',
            ],
            [
                'key' => 'wallet_topup',
                'name' => 'Top-up Saldo GRATOZ',
                'description' => 'Mengatur fitur pengisian saldo GRATOZ melalui FluxPay (saldo non-payout khusus klaim voucher).',
                'category' => 'finance',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Fitur top-up saldo sedang dalam pemeliharaan sementara. Saldo Anda tetap aman.',
            ],
            [
                'key' => 'partner_registration',
                'name' => 'Pendaftaran Mitra Baru',
                'description' => 'Mengatur pendaftaran akun mitra baru lewat halaman registrasi publik.',
                'category' => 'core',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Pendaftaran mitra baru sedang ditutup sementara untuk pemeliharaan sistem.',
            ],
            [
                'key' => 'voucher_review',
                'name' => 'Ulasan & Rating Voucher',
                'description' => 'Mengatur pengiriman ulasan dan rating oleh member setelah voucher ditebus.',
                'category' => 'community',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Fitur ulasan voucher sedang dinonaktifkan sementara.',
            ],
            [
                'key' => 'support_tickets',
                'name' => 'Tiket Bantuan & Pengaduan',
                'description' => 'Mengatur pembuatan tiket dukungan dan pelaporan kendala oleh pengguna.',
                'category' => 'community',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Layanan tiket bantuan sedang dalam pemeliharaan sementara.',
            ],
            [
                'key' => 'feedback_submission',
                'name' => 'Kritik & Saran Aplikasi',
                'description' => 'Mengatur pengiriman masukan/feedback aplikasi dari halaman publik maupun member.',
                'category' => 'community',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Formulir kritik & saran sedang dinonaktifkan sementara.',
            ],
            [
                'key' => 'social_login_google',
                'name' => 'Login & Daftar via Google',
                'description' => 'Mengatur autentikasi akun menggunakan Google Sign-In di Web & Mobile.',
                'category' => 'auth',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Login via Google sedang dalam pemeliharaan. Gunakan email & password.',
            ],
            [
                'key' => 'social_login_facebook',
                'name' => 'Login & Daftar via Facebook',
                'description' => 'Mengatur autentikasi akun menggunakan Facebook Login di Web & Mobile.',
                'category' => 'auth',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Login via Facebook sedang dalam pemeliharaan. Gunakan metode masuk lain.',
            ],
            [
                'key' => 'social_login_github',
                'name' => 'Login & Daftar via GitHub',
                'description' => 'Mengatur autentikasi akun menggunakan GitHub OAuth di Web & Mobile.',
                'category' => 'auth',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Login via GitHub sedang dalam pemeliharaan. Gunakan metode masuk lain.',
            ],
            [
                'key' => 'social_login_microsoft',
                'name' => 'Login & Daftar via Microsoft',
                'description' => 'Mengatur autentikasi akun menggunakan Microsoft Account di Web & Mobile.',
                'category' => 'auth',
                'access_mode' => 'public',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Login via Microsoft sedang dalam pemeliharaan. Gunakan metode masuk lain.',
            ],
            [
                'key' => 'beta_lab_features',
                'name' => 'Fitur Baru & Lab Pengujian (Beta)',
                'description' => 'Akses khusus fitur eksperimental / rilis baru untuk akun tester & developer sebelum dirilis ke publik.',
                'category' => 'beta',
                'access_mode' => 'allowlist',
                'allowed_roles' => json_encode(['superadmin', 'admin']),
                'allowed_user_ids' => json_encode([]),
                'allowed_emails' => json_encode([]),
                'maintenance_message' => 'Fitur ini masih dalam tahap uji coba internal (khusus tester & developer).',
            ],
        ];

        foreach ($defaults as $flag) {
            DB::table('feature_flags')->updateOrInsert(
                ['key' => $flag['key']],
                array_merge($flag, [
                    'created_at' => $now,
                    'updated_at' => $now,
                ])
            );
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('feature_flags');

        if (Schema::hasTable('users')) {
            Schema::table('users', function (Blueprint $table) {
                if (Schema::hasColumn('users', 'deleted_at')) {
                    $table->dropIndex('idx_users_deleted_at');
                    $table->dropColumn('deleted_at');
                }
                if (Schema::hasColumn('users', 'ban_reason')) {
                    $table->dropColumn('ban_reason');
                }
                if (Schema::hasColumn('users', 'banned_at')) {
                    $table->dropColumn('banned_at');
                }
                if (Schema::hasColumn('users', 'suspended_until')) {
                    $table->dropIndex('idx_users_suspended_until');
                    $table->dropColumn('suspended_until');
                }
            });
        }
    }
};
