<?php

use Database\Seeders\PartnerMenuItemSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('partner_menu_items') && Schema::hasTable('partners') && DB::table('partners')->exists()) {
            (new PartnerMenuItemSeeder())->run();
        }
    }

    public function down(): void
    {
        // Non-destructive data migration: keep partner menu items intact on rollback.
    }
};
