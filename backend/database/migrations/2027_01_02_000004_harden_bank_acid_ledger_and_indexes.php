<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. High-throughput composite indexes for anti-fraud device checks, expiration sweeps, wallet, and active sessions
        $this->ensureIndex('vouchers', ['offer_id', 'claimed_device_hash', 'status'], 'idx_vouchers_offer_device_status');
        $this->ensureIndex('vouchers', ['partner_id', 'claimed_device_hash', 'status', 'claimed_at'], 'idx_vouchers_partner_device_period');
        $this->ensureIndex('vouchers', ['status', 'expires_at'], 'idx_vouchers_status_expires');
        $this->ensureIndex('wallet_topups', ['user_id', 'status', 'id'], 'idx_wallet_topups_user_status_id');
        $this->ensureIndex('refresh_tokens', ['user_id', 'consumed_at', 'revoked_at', 'expires_at'], 'idx_refresh_tokens_user_active');
        $this->ensureIndex('refresh_tokens', ['access_token_id'], 'idx_refresh_tokens_access_token');

        // 2. Database-enforced financial idempotency: a topup credit, voucher debit, or voucher refund can NEVER be recorded twice
        if (! Schema::hasIndex('wallet_transactions', 'uniq_wallet_tx_ref_type')) {
            Schema::table('wallet_transactions', function (Blueprint $table) {
                $table->unique(['reference_type', 'reference_id', 'type'], 'uniq_wallet_tx_ref_type');
            });
        }

        // 3. Bank-grade ACID & Immutability triggers (SQLite, MySQL/MariaDB, PostgreSQL)
        $driver = DB::getDriverName();
        $this->dropTriggers($driver);

        if ($driver === 'sqlite') {
            DB::unprepared("
                CREATE TRIGGER trg_users_wallet_non_negative_insert
                BEFORE INSERT ON users
                FOR EACH ROW
                WHEN NEW.wallet_balance < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Saldo dompet tidak boleh negatif.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_users_wallet_non_negative_update
                BEFORE UPDATE OF wallet_balance ON users
                FOR EACH ROW
                WHEN NEW.wallet_balance < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Saldo dompet tidak boleh negatif.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_math_guard_insert
                BEFORE INSERT ON wallet_transactions
                FOR EACH ROW
                WHEN NEW.balance_before < 0 OR NEW.balance_after < 0 OR NEW.amount = 0 OR (NEW.balance_before + NEW.amount) != NEW.balance_after
                BEGIN
                    SELECT RAISE(ABORT, 'Integritas buku besar dompet tidak valid.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_immutable_update
                BEFORE UPDATE ON wallet_transactions
                FOR EACH ROW
                BEGIN
                    SELECT RAISE(ABORT, 'Buku besar transaksi dompet bersifat permanen (append-only).');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_immutable_delete
                BEFORE DELETE ON wallet_transactions
                FOR EACH ROW
                BEGIN
                    SELECT RAISE(ABORT, 'Buku besar transaksi dompet tidak dapat dihapus.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_audit_logs_immutable_update
                BEFORE UPDATE ON audit_logs
                FOR EACH ROW
                BEGIN
                    SELECT RAISE(ABORT, 'Audit log keamanan bersifat permanen (append-only).');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_audit_logs_immutable_delete
                BEFORE DELETE ON audit_logs
                FOR EACH ROW
                BEGIN
                    SELECT RAISE(ABORT, 'Audit log keamanan tidak dapat dihapus.');
                END;
            ");
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::unprepared("
                CREATE TRIGGER trg_users_wallet_non_negative_insert
                BEFORE INSERT ON users
                FOR EACH ROW
                BEGIN
                    IF NEW.wallet_balance < 0 THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Saldo dompet tidak boleh negatif.';
                    END IF;
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_users_wallet_non_negative_update
                BEFORE UPDATE ON users
                FOR EACH ROW
                BEGIN
                    IF NEW.wallet_balance < 0 THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Saldo dompet tidak boleh negatif.';
                    END IF;
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_math_guard_insert
                BEFORE INSERT ON wallet_transactions
                FOR EACH ROW
                BEGIN
                    IF NEW.balance_before < 0 OR NEW.balance_after < 0 OR NEW.amount = 0 OR (NEW.balance_before + NEW.amount) != NEW.balance_after THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Integritas buku besar dompet tidak valid.';
                    END IF;
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_immutable_update
                BEFORE UPDATE ON wallet_transactions
                FOR EACH ROW
                BEGIN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Buku besar transaksi dompet bersifat permanen (append-only).';
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_wallet_tx_immutable_delete
                BEFORE DELETE ON wallet_transactions
                FOR EACH ROW
                BEGIN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Buku besar transaksi dompet tidak dapat dihapus.';
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_audit_logs_immutable_update
                BEFORE UPDATE ON audit_logs
                FOR EACH ROW
                BEGIN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit log keamanan bersifat permanen (append-only).';
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_audit_logs_immutable_delete
                BEFORE DELETE ON audit_logs
                FOR EACH ROW
                BEGIN
                    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Audit log keamanan tidak dapat dihapus.';
                END
            ");
        } elseif ($driver === 'pgsql') {
            DB::unprepared("
                CREATE OR REPLACE FUNCTION fn_users_wallet_non_negative()
                RETURNS TRIGGER AS \$func\$
                BEGIN
                    IF NEW.wallet_balance < 0 THEN
                        RAISE EXCEPTION 'Saldo dompet tidak boleh negatif.';
                    END IF;
                    RETURN NEW;
                END;
                \$func\$ LANGUAGE plpgsql;
            ");

            DB::unprepared('CREATE TRIGGER trg_users_wallet_non_negative_insert BEFORE INSERT ON users FOR EACH ROW EXECUTE FUNCTION fn_users_wallet_non_negative();');
            DB::unprepared('CREATE TRIGGER trg_users_wallet_non_negative_update BEFORE UPDATE OF wallet_balance ON users FOR EACH ROW EXECUTE FUNCTION fn_users_wallet_non_negative();');

            DB::unprepared("
                CREATE OR REPLACE FUNCTION fn_wallet_tx_math_guard()
                RETURNS TRIGGER AS \$func\$
                BEGIN
                    IF NEW.balance_before < 0 OR NEW.balance_after < 0 OR NEW.amount = 0 OR (NEW.balance_before + NEW.amount) != NEW.balance_after THEN
                        RAISE EXCEPTION 'Integritas buku besar dompet tidak valid.';
                    END IF;
                    RETURN NEW;
                END;
                \$func\$ LANGUAGE plpgsql;
            ");
            DB::unprepared('CREATE TRIGGER trg_wallet_tx_math_guard_insert BEFORE INSERT ON wallet_transactions FOR EACH ROW EXECUTE FUNCTION fn_wallet_tx_math_guard();');

            DB::unprepared("
                CREATE OR REPLACE FUNCTION fn_append_only_ledger_guard()
                RETURNS TRIGGER AS \$func\$
                BEGIN
                    RAISE EXCEPTION 'Tabel ledger/audit bersifat permanen (append-only).';
                END;
                \$func\$ LANGUAGE plpgsql;
            ");
            DB::unprepared('CREATE TRIGGER trg_wallet_tx_immutable_update BEFORE UPDATE ON wallet_transactions FOR EACH ROW EXECUTE FUNCTION fn_append_only_ledger_guard();');
            DB::unprepared('CREATE TRIGGER trg_wallet_tx_immutable_delete BEFORE DELETE ON wallet_transactions FOR EACH ROW EXECUTE FUNCTION fn_append_only_ledger_guard();');
            DB::unprepared('CREATE TRIGGER trg_audit_logs_immutable_update BEFORE UPDATE ON audit_logs FOR EACH ROW EXECUTE FUNCTION fn_append_only_ledger_guard();');
            DB::unprepared('CREATE TRIGGER trg_audit_logs_immutable_delete BEFORE DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION fn_append_only_ledger_guard();');
        }
    }

    public function down(): void
    {
        $this->dropTriggers(DB::getDriverName());

        if (Schema::hasIndex('wallet_transactions', 'uniq_wallet_tx_ref_type')) {
            Schema::table('wallet_transactions', fn (Blueprint $table) => $table->dropUnique('uniq_wallet_tx_ref_type'));
        }

        $this->dropIndexIfExists('refresh_tokens', 'idx_refresh_tokens_access_token');
        $this->dropIndexIfExists('refresh_tokens', 'idx_refresh_tokens_user_active');
        $this->dropIndexIfExists('wallet_topups', 'idx_wallet_topups_user_status_id');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_status_expires');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_partner_device_period');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_offer_device_status');
    }

    /**
     * @param  array<int, string>  $columns
     */
    private function ensureIndex(string $tableName, array $columns, string $indexName): void
    {
        if (! Schema::hasIndex($tableName, $indexName)) {
            Schema::table($tableName, function (Blueprint $table) use ($columns, $indexName) {
                $table->index($columns, $indexName);
            });
        }
    }

    private function dropIndexIfExists(string $tableName, string $indexName): void
    {
        if (Schema::hasIndex($tableName, $indexName)) {
            Schema::table($tableName, function (Blueprint $table) use ($indexName) {
                $table->dropIndex($indexName);
            });
        }
    }

    private function dropTriggers(string $driver): void
    {
        if ($driver === 'pgsql') {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_users_wallet_non_negative_insert ON users');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_users_wallet_non_negative_update ON users');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_math_guard_insert ON wallet_transactions');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_immutable_update ON wallet_transactions');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_immutable_delete ON wallet_transactions');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_audit_logs_immutable_update ON audit_logs');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_audit_logs_immutable_delete ON audit_logs');
            DB::unprepared('DROP FUNCTION IF EXISTS fn_users_wallet_non_negative()');
            DB::unprepared('DROP FUNCTION IF EXISTS fn_wallet_tx_math_guard()');
            DB::unprepared('DROP FUNCTION IF EXISTS fn_append_only_ledger_guard()');
        } elseif ($driver === 'sqlite' || in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_users_wallet_non_negative_insert');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_users_wallet_non_negative_update');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_math_guard_insert');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_immutable_update');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_wallet_tx_immutable_delete');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_audit_logs_immutable_update');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_audit_logs_immutable_delete');
        }
    }
};
