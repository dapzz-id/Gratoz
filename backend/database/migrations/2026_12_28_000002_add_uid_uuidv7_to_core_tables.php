<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    /** @var list<string> */
    private array $tables = [
        'users',
        'partners',
        'partner_branches',
        'offers',
        'vouchers',
        'wallet_topups',
        'wallet_transactions',
        'support_tickets',
        'app_feedbacks',
        'notifications',
    ];

    public function up(): void
    {
        foreach ($this->tables as $tableName) {
            if (! Schema::hasTable($tableName) || Schema::hasColumn($tableName, 'uid')) {
                continue;
            }

            Schema::table($tableName, function (Blueprint $table) {
                $table->uuid('uid')->nullable()->unique()->after('id');
            });

            DB::table($tableName)
                ->whereNull('uid')
                ->orderBy('id')
                ->chunkById(200, function ($rows) use ($tableName) {
                    foreach ($rows as $row) {
                        DB::table($tableName)
                            ->where('id', $row->id)
                            ->update(['uid' => (string) Str::uuid7()]);
                    }
                });
        }
    }

    public function down(): void
    {
        foreach (array_reverse($this->tables) as $tableName) {
            if (! Schema::hasTable($tableName) || ! Schema::hasColumn($tableName, 'uid')) {
                continue;
            }

            Schema::table($tableName, function (Blueprint $table) use ($tableName) {
                $table->dropUnique($tableName.'_uid_unique');
                $table->dropColumn('uid');
            });
        }
    }
};
