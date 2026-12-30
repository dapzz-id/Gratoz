<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('wallet_topups', function (Blueprint $table): void {
            $table->timestamp('order_expires_at')->nullable()->after('expires_at');
            $table->timestamp('last_renewed_at')->nullable()->after('order_expires_at');
            $table->unsignedSmallInteger('attempt_count')->default(1)->after('status');
            $table->index(['user_id', 'status', 'order_expires_at'], 'wallet_topups_user_status_window_idx');
        });

        DB::table('wallet_topups')
            ->whereNull('order_expires_at')
            ->orderBy('id')
            ->chunkById(100, function ($rows): void {
                foreach ($rows as $row) {
                    $created = $row->created_at ? Carbon::parse($row->created_at) : now();
                    DB::table('wallet_topups')
                        ->where('id', $row->id)
                        ->update(['order_expires_at' => $created->copy()->addHours(24)]);
                }
            });
    }

    public function down(): void
    {
        Schema::table('wallet_topups', function (Blueprint $table): void {
            $table->dropIndex('wallet_topups_user_status_window_idx');
            $table->dropColumn(['order_expires_at', 'last_renewed_at', 'attempt_count']);
        });
    }
};
