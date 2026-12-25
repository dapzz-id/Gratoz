<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('home_banners', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->string('highlight_text', 100)->nullable();
            $table->string('subtitle', 320)->nullable();
            $table->string('badge_text', 40)->nullable();
            $table->string('cta_label', 60)->nullable();
            $table->string('link_url', 255)->nullable()->default('/categories');
            $table->string('display_mode', 20)->default('template'); // 'template' | 'image'
            $table->string('template_key', 30)->nullable(); // 'main' | 'food' | 'fun' | null
            $table->string('theme_color', 20)->default('emerald'); // 'emerald' | 'purple' | 'amber' | 'blue'
            $table->string('image_url', 500)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->boolean('show_on_mobile')->default(true);
            $table->boolean('show_on_desktop')->default(true);
            $table->timestamps();
        });

        $now = now();
        DB::table('home_banners')->insert([
            [
                'title' => 'Nikmati Berbagai Manfaat Gratis',
                'highlight_text' => 'Manfaat Gratis',
                'subtitle' => 'Makan, hiburan, perawatan, kebutuhan harian, layanan, perjalanan, hingga edukasi & event — di satu aplikasi.',
                'badge_text' => null,
                'cta_label' => 'Lihat Penawaran',
                'link_url' => '/categories',
                'display_mode' => 'template',
                'template_key' => 'main',
                'theme_color' => 'emerald',
                'image_url' => '/images/ayam-geprek.jpg',
                'sort_order' => 1,
                'is_active' => true,
                'show_on_mobile' => true,
                'show_on_desktop' => false,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'title' => 'Makan Gratis Nasi Ayam Geprek',
                'highlight_text' => 'Nasi Ayam Geprek',
                'subtitle' => 'Hanya untuk pengguna GRATOZ',
                'badge_text' => 'FOOD',
                'cta_label' => 'Lihat Penawaran',
                'link_url' => '/offers/nasi-ayam-geprek-spesial',
                'display_mode' => 'template',
                'template_key' => 'food',
                'theme_color' => 'emerald',
                'image_url' => '/images/ayam-geprek.jpg',
                'sort_order' => 2,
                'is_active' => true,
                'show_on_mobile' => true,
                'show_on_desktop' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'title' => 'Nonton, Nyanyi, Main, Semua Gratis!',
                'highlight_text' => 'Semua Gratis!',
                'subtitle' => 'Nikmati berbagai penawaran hiburan seru dari mitra GRATOZ.',
                'badge_text' => 'FUN',
                'cta_label' => 'Lihat Semua',
                'link_url' => '/category/fun',
                'display_mode' => 'template',
                'template_key' => 'fun',
                'theme_color' => 'purple',
                'image_url' => '/images/karaoke-fun.jpg',
                'sort_order' => 3,
                'is_active' => true,
                'show_on_mobile' => true,
                'show_on_desktop' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('home_banners');
    }
};
