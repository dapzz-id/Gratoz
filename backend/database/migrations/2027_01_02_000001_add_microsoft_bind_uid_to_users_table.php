<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'microsoft_uid')) {
                $table->string('microsoft_uid', 128)->nullable()->unique()->after('facebook_email');
            }
            if (! Schema::hasColumn('users', 'microsoft_email')) {
                $table->string('microsoft_email', 255)->nullable()->after('microsoft_uid');
            }
        });

        DB::table('users')
            ->whereNotNull('firebase_uid')
            ->where('auth_provider', 'microsoft')
            ->orderBy('id')
            ->chunkById(200, function ($rows): void {
                foreach ($rows as $row) {
                    if (empty($row->microsoft_uid)) {
                        DB::table('users')->where('id', $row->id)->update([
                            'microsoft_uid' => $row->firebase_uid,
                            'microsoft_email' => $row->email,
                        ]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['microsoft_email', 'microsoft_uid'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    if ($col === 'microsoft_uid') {
                        $table->dropUnique([$col]);
                    }
                    $table->dropColumn($col);
                }
            }
        });
    }
};
