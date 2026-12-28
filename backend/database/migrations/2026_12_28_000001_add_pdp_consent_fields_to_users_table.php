<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('terms_accepted_at')->nullable()->after('privacy_consent_at');
            $table->string('privacy_consent_version', 24)->nullable()->after('terms_accepted_at');
            $table->string('terms_version', 24)->nullable()->after('privacy_consent_version');
            $table->string('privacy_consent_ip', 45)->nullable()->after('terms_version');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'terms_accepted_at',
                'privacy_consent_version',
                'terms_version',
                'privacy_consent_ip',
            ]);
        });
    }
};
