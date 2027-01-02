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
            if (! Schema::hasColumn('users', 'github_uid')) {
                $table->string('github_uid', 128)->nullable()->unique()->after('microsoft_email');
            }
            if (! Schema::hasColumn('users', 'github_email')) {
                $table->string('github_email', 255)->nullable()->after('github_uid');
            }
        });

        DB::table('users')
            ->whereNotNull('firebase_uid')
            ->where('auth_provider', 'github')
            ->orderBy('id')
            ->chunkById(200, function ($rows): void {
                foreach ($rows as $row) {
                    if (empty($row->github_uid)) {
                        DB::table('users')->where('id', $row->id)->update([
                            'github_uid' => $row->firebase_uid,
                            'github_email' => $row->email,
                        ]);
                    }
                }
            });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['github_email', 'github_uid'] as $col) {
                if (Schema::hasColumn('users', $col)) {
                    if ($col === 'github_uid') {
                        $table->dropUnique([$col]);
                    }
                    $table->dropColumn($col);
                }
            }
        });
    }
};
