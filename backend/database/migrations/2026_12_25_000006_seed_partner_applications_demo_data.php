<?php

use App\Models\Partner;
use Database\Seeders\PartnerApplicationsDemoSeeder;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('partners') && Schema::hasTable('users') && Partner::exists()) {
            (new PartnerApplicationsDemoSeeder())->run();
        }
    }

    public function down(): void
    {
        // Non-destructive data migration: keep demo partner applications intact on rollback.
    }
};
