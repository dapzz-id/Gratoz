<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('home_banners', function (Blueprint $table) {
            $table->boolean('show_on_member_mobile')->default(true)->after('show_on_mobile');
        });

        // Guest mobile hero ('main') stays strictly for guest mobile by default
        DB::table('home_banners')
            ->where('template_key', 'main')
            ->update(['show_on_member_mobile' => false]);

        // Seed the dedicated logged-in Member mobile hero banner (burger/fries/mie promo)
        $exists = DB::table('home_banners')->where('template_key', 'member_main')->exists();
        if (! $exists) {
            $now = now();
            DB::table('home_banners')->insert([
                'title' => 'Nikmati Berbagai Penawaran Gratis',
                'highlight_text' => 'Gratis',
                'subtitle' => 'Berbagai penawaran gratis makanan dan minuman pilihan untuk member GRATOZ.',
                'badge_text' => 'MEMBER',
                'cta_label' => 'Lihat Penawaran',
                'link_url' => '/category/food',
                'display_mode' => 'template',
                'template_key' => 'member_main',
                'theme_color' => 'emerald',
                'image_url' => '/images/member-promo-food.jpg',
                'sort_order' => 0,
                'is_active' => true,
                'show_on_mobile' => false,
                'show_on_member_mobile' => true,
                'show_on_desktop' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        DB::table('home_banners')->where('template_key', 'member_main')->delete();
        Schema::table('home_banners', function (Blueprint $table) {
            $table->dropColumn('show_on_member_mobile');
        });
    }
};
