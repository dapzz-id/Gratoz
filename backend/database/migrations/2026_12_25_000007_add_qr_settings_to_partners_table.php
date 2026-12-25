<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('partners', function (Blueprint $table) {
            if (! Schema::hasColumn('partners', 'qr_logo_mode')) {
                $table->string('qr_logo_mode', 20)->default('partner')->after('cover_url');
            }
            if (! Schema::hasColumn('partners', 'qr_logo_shape')) {
                $table->string('qr_logo_shape', 20)->default('circle')->after('qr_logo_mode');
            }
            if (! Schema::hasColumn('partners', 'qr_logo_url')) {
                $table->string('qr_logo_url', 500)->nullable()->after('qr_logo_shape');
            }
        });
    }

    public function down(): void
    {
        Schema::table('partners', function (Blueprint $table) {
            $cols = array_filter(
                ['qr_logo_mode', 'qr_logo_shape', 'qr_logo_url'],
                fn (string $c) => Schema::hasColumn('partners', $c)
            );
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
