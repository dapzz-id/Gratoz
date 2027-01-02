<?php

use App\Support\AntiFraud;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('canonical_email', 160)->nullable()->after('email')->index();
        });

        Schema::table('vouchers', function (Blueprint $table) {
            $table->string('claimed_device_hash', 64)->nullable()->after('qr_expires_at')->index();
            $table->string('claimed_ip', 45)->nullable()->after('claimed_device_hash')->index();
        });

        // Backfill canonical_email for existing user rows
        DB::table('users')
            ->whereNotNull('email')
            ->orderBy('id')
            ->chunkById(200, function ($rows) {
                foreach ($rows as $row) {
                    $canonical = AntiFraud::canonicalEmail((string) $row->email);
                    if ($canonical !== null) {
                        DB::table('users')
                            ->where('id', $row->id)
                            ->update(['canonical_email' => $canonical]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('vouchers', function (Blueprint $table) {
            $table->dropIndex(['claimed_device_hash']);
            $table->dropIndex(['claimed_ip']);
            $table->dropColumn(['claimed_device_hash', 'claimed_ip']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['canonical_email']);
            $table->dropColumn('canonical_email');
        });
    }
};
