<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('wallet_topups', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reference_id', 64)->unique();
            $table->string('fluxpay_transaction_id', 64)->nullable()->unique();
            $table->string('idempotency_key', 64)->unique();
            $table->string('method_type', 32); // qris, va, ewallet, retail, payment_link
            $table->string('method_code', 32)->nullable(); // BCA, OVO, ALFAMART, etc.
            $table->unsignedBigInteger('amount');
            $table->unsignedBigInteger('fee')->default(0);
            $table->unsignedBigInteger('total_payment')->default(0);
            $table->unsignedBigInteger('net_amount')->default(0);
            $table->string('status', 32)->default('pending')->index(); // pending, paid, expired, cancelled, failed
            $table->json('payment_payload')->nullable();
            $table->text('checkout_url')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent', 512)->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('wallet_topups');
    }
};
