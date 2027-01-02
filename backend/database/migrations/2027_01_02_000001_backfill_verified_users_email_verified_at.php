<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')
            ->whereNull('email_verified_at')
            ->whereNotNull('email')
            ->where(function ($q) {
                $q->where('is_verified', true)
                    ->orWhereIn('auth_provider', ['google', 'facebook', 'github', 'microsoft']);
            })
            ->update([
                'email_verified_at' => DB::raw('COALESCE(created_at, CURRENT_TIMESTAMP)'),
                'is_verified' => true,
            ]);
    }

    public function down(): void
    {
        // Data backfill migration is intentionally non-destructive on rollback.
    }
};
