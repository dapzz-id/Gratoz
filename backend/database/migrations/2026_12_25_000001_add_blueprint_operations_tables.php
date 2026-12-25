<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('member_number', 32)->nullable()->unique()->after('role');
            $table->string('account_status', 24)->default('active')->after('is_verified');
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->string('activation_note', 255)->nullable()->after('status');
        });

        Schema::table('vouchers', function (Blueprint $table) {
            $table->string('verification_note', 255)->nullable()->after('voluntary_upsell_amount');
            $table->boolean('is_flagged')->default(false)->after('verification_note');
            $table->string('flag_reason', 255)->nullable()->after('is_flagged');
        });

        Schema::create('partner_prospects', function (Blueprint $table) {
            $table->id();
            $table->string('business_name', 150);
            $table->string('category_slug', 40)->default('food');
            $table->string('city', 80)->default('Bekasi');
            $table->string('contact_name', 120);
            $table->string('contact_phone', 40)->nullable();
            $table->string('stage', 32)->default('prospek'); // prospek | dihubungi | negosiasi | siap_aktif | ditolak
            $table->unsignedInteger('estimated_monthly_quota')->default(100);
            $table->foreignId('assigned_to_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('partner_id')->nullable()->constrained('partners')->nullOnDelete();
            $table->text('notes')->nullable();
            $table->date('next_follow_up_at')->nullable();
            $table->timestamps();
        });

        Schema::create('marketing_campaigns', function (Blueprint $table) {
            $table->id();
            $table->string('title', 160);
            $table->string('category_slug', 40)->default('food');
            $table->string('city', 80)->nullable();
            $table->string('channel', 40)->default('app_banner'); // app_banner | community | merchant_promo | referral
            $table->string('status', 24)->default('active'); // draft | active | paused | completed
            $table->string('budget_note', 160)->nullable();
            $table->unsignedInteger('target_claims')->default(250);
            $table->unsignedInteger('achieved_claims')->default(0);
            $table->date('starts_at')->nullable();
            $table->date('ends_at')->nullable();
            $table->foreignId('created_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('strategic_decisions', function (Blueprint $table) {
            $table->id();
            $table->string('category_slug', 40)->nullable();
            $table->string('title', 160);
            $table->string('decision_type', 40)->default('expansion'); // expansion | category_activation | quota_policy | partnership | risk_control
            $table->text('summary');
            $table->string('target_region', 120)->nullable();
            $table->string('status', 24)->default('approved'); // proposed | approved | monitoring | archived
            $table->foreignId('decided_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('strategic_decisions');
        Schema::dropIfExists('marketing_campaigns');
        Schema::dropIfExists('partner_prospects');

        Schema::table('vouchers', function (Blueprint $table) {
            $table->dropColumn(['verification_note', 'is_flagged', 'flag_reason']);
        });

        Schema::table('categories', function (Blueprint $table) {
            $table->dropColumn(['activation_note']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['member_number', 'account_status']);
        });
    }
};
