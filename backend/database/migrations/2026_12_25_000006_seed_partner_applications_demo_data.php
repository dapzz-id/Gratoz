<?php

use Database\Seeders\PartnerApplicationsDemoSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('partners') && Schema::hasTable('users') && DB::table('partners')->exists()) {
            (new PartnerApplicationsDemoSeeder())->run();
        }
    }

    public function down(): void
    {
        // Non-destructive data migration: keep demo partner applications intact on rollback.
    }
};
