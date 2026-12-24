<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('email')->nullable()->change();
            $table->string('password')->nullable()->change();
            $table->string('phone')->nullable()->unique()->after('email');
            $table->string('role')->default('member')->after('password');
            $table->string('city')->default('Bekasi')->after('role');
            $table->string('avatar_url')->nullable()->after('city');
            $table->boolean('is_verified')->default(true)->after('avatar_url');
            $table->timestamp('privacy_consent_at')->nullable()->after('is_verified');
            $table->string('risk_note')->nullable()->after('privacy_consent_at');
        });

        Schema::create('otp_codes', function (Blueprint $table) {
            $table->id();
            $table->string('identifier')->index();
            $table->string('channel')->default('phone');
            $table->string('code', 10);
            $table->timestamp('expires_at');
            $table->timestamp('consumed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('slug')->unique();
            $table->string('name');
            $table->string('tagline')->nullable();
            $table->text('description')->nullable();
            $table->string('icon_key')->default('sparkles');
            $table->string('accent_color')->default('#0B7A4B');
            $table->string('status')->default('coming_soon'); // active | coming_soon
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('partners', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('category_focus')->default('food'); // food | fun | both
            $table->string('business_type')->default('Restoran');
            $table->text('description')->nullable();
            $table->string('logo_url')->nullable();
            $table->string('cover_url')->nullable();
            $table->string('phone')->nullable();
            $table->decimal('rating', 3, 2)->default(4.80);
            $table->unsignedInteger('review_count')->default(0);
            $table->string('status')->default('active'); // active | pending | suspended
            $table->timestamps();
        });

        Schema::create('partner_branches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->string('name');
            $table->string('branch_code')->unique();
            $table->string('address');
            $table->string('city')->default('Bekasi');
            $table->string('district')->nullable();
            $table->decimal('latitude', 10, 7)->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('distance_km', 5, 2)->default(1.20);
            $table->string('operating_hours')->default('10:00 - 22:00');
            $table->string('phone')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('partner_staff', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('branch_id')->nullable()->constrained('partner_branches')->nullOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('role_label')->default('Kasir Cabang');
            $table->boolean('can_manage_offers')->default(false);
            $table->boolean('can_verify_vouchers')->default(true);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('offers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('category_id')->constrained('categories')->cascadeOnDelete();
            $table->string('subcategory')->default('Umum');
            $table->string('title');
            $table->string('slug')->unique();
            $table->string('benefit_type')->default('free_product'); // free_product | free_service | bonus | discount | paid_voucher | upgrade
            $table->string('benefit_label');
            $table->string('badge_text')->default('GRATIS');
            $table->boolean('requires_purchase')->default(false);
            $table->string('purchase_requirement_note')->nullable();
            $table->unsignedInteger('admin_fee_amount')->default(0);
            $table->string('optional_upsell_note')->nullable();
            $table->string('min_purchase_label')->default('Min. pembelian: Rp 0');
            $table->text('description');
            $table->json('terms')->nullable();
            $table->string('image_url')->nullable();
            $table->unsignedInteger('quota_total')->default(100);
            $table->unsignedInteger('quota_remaining')->default(100);
            $table->unsignedInteger('quota_new_customer')->default(0);
            $table->unsignedInteger('quota_returning_customer')->default(0);
            $table->unsignedInteger('claimed_new_count')->default(0);
            $table->unsignedInteger('claimed_returning_count')->default(0);
            $table->string('target_audience')->default('all'); // all | new_customer | returning_customer
            $table->unsignedInteger('claim_limit_per_member')->default(1);
            $table->unsignedInteger('claim_limit_per_partner_period')->default(2);
            $table->string('reservation_mode')->default('none'); // none | auto | approval
            $table->unsignedInteger('duration_minutes')->nullable();
            $table->unsignedInteger('slot_capacity')->nullable();
            $table->string('time_window_label')->nullable();
            $table->string('operating_days')->nullable();
            $table->json('available_slots')->nullable();
            $table->string('no_show_policy')->nullable();
            $table->string('cancellation_policy')->nullable();
            $table->timestamp('starts_at')->nullable();
            $table->timestamp('ends_at')->nullable();
            $table->string('status')->default('active');
            $table->text('review_note')->nullable();
            $table->boolean('is_featured')->default(false);
            $table->timestamps();
        });

        Schema::create('offer_branch', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('partner_branches')->cascadeOnDelete();
            $table->unique(['offer_id', 'branch_id']);
        });

        Schema::create('vouchers', function (Blueprint $table) {
            $table->id();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained('partner_branches')->cascadeOnDelete();
            $table->string('voucher_code')->unique();
            $table->string('qr_token')->unique();
            $table->timestamp('qr_expires_at');
            $table->string('customer_segment')->default('new_customer'); // new_customer | returning_customer
            $table->string('status')->default('active'); // pending | active | used | expired | cancelled | no_show
            $table->date('reservation_date')->nullable();
            $table->string('reservation_slot')->nullable();
            $table->unsignedInteger('party_size')->default(1);
            $table->timestamp('claimed_at');
            $table->timestamp('expires_at');
            $table->timestamp('verified_at')->nullable();
            $table->foreignId('verified_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->unsignedInteger('voluntary_upsell_amount')->default(0);
            $table->string('cancellation_reason')->nullable();
            $table->timestamps();
        });

        Schema::create('favorites', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->unique(['user_id', 'offer_id']);
            $table->timestamps();
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('type')->default('system'); // transaction | promo | system
            $table->string('title');
            $table->text('body');
            $table->json('data')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();
        });

        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('voucher_id')->constrained('vouchers')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('partner_id')->constrained('partners')->cascadeOnDelete();
            $table->foreignId('offer_id')->constrained('offers')->cascadeOnDelete();
            $table->unsignedTinyInteger('rating');
            $table->text('comment')->nullable();
            $table->timestamps();
        });

        Schema::create('support_tickets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->foreignId('voucher_id')->nullable()->constrained('vouchers')->nullOnDelete();
            $table->string('category')->default('general');
            $table->string('subject');
            $table->text('message');
            $table->string('status')->default('open'); // open | in_progress | resolved
            $table->text('response_note')->nullable();
            $table->timestamps();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('entity_type');
            $table->unsignedBigInteger('entity_id')->nullable();
            $table->string('action');
            $table->string('from_status')->nullable();
            $table->string('to_status')->nullable();
            $table->text('reason')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('support_tickets');
        Schema::dropIfExists('reviews');
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('favorites');
        Schema::dropIfExists('vouchers');
        Schema::dropIfExists('offer_branch');
        Schema::dropIfExists('offers');
        Schema::dropIfExists('partner_staff');
        Schema::dropIfExists('partner_branches');
        Schema::dropIfExists('partners');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('otp_codes');
    }
};
