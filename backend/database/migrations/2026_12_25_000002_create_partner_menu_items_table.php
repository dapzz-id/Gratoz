<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('partner_menu_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->string('name', 120);
            $table->string('category_label', 60)->default('Menu Utama');
            $table->text('description')->nullable();
            $table->unsignedInteger('price')->default(0);
            $table->boolean('is_free')->default(false);
            $table->string('badge_text', 40)->nullable();
            $table->string('image_url', 500)->nullable();
            $table->boolean('is_available')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();

            $table->index(['partner_id', 'is_free', 'is_available']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('partner_menu_items');
    }
};
