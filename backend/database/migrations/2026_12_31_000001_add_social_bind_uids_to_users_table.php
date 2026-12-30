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
            if (! Schema::hasColumn('users', 'google_uid')) {
                $table->string('google_uid', 128)->nullable()->unique()->after('firebase_uid');
            }
            if (! Schema::hasColumn('users', 'google_email')) {
                $table->string('google_email', 255)->nullable()->after('google_uid');
            }
            if (! Schema::hasColumn('users', 'facebook_uid')) {
                $table->string('facebook_uid', 128)->nullable()->unique()->after('google_email');
            }
            if (! Schema::hasColumn('users', 'facebook_email')) {
                $table->string('facebook_email', 255)->nullable()->after('facebook_uid');
            }
        });

        // Backfill existing Google/Facebook accounts cleanly across SQLite & PostgreSQL
        DB::table('users')
            ->whereNotNull('firebase_uid')
            ->whereIn('auth_provider', ['google', 'facebook'])
            ->orderBy('id')
            ->chunkById(200, function ($rows): void {
                foreach ($rows as $row) {
                    if ($row->auth_provider === 'google' && empty($row->google_uid)) {
                        DB::table('users')->where('id', $row->id)->update([
                            'google_uid' => $row->firebase_uid,
                            'google_email' => $row->email,
                        ]);
                    } elseif ($row->auth_provider === 'facebook' && empty($row->facebook_uid)) {
                        DB::table('users')->where('id', $row->id)->update([
                            'facebook_uid' => $row->firebase_uid,
                            'facebook_email' => $row->email,
                        ]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['facebook_email', 'facebook_uid', 'google_email', 'google_uid'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    if (in_array($col, ['google_uid', 'facebook_uid'], true)) {
                        $table->dropUnique([$col]);
                    }
                    $table->dropColumn($col);
                }
            }
        });
    }
};
