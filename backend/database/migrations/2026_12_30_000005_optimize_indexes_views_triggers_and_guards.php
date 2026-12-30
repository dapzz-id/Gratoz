<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Idempotent Composite Query Indexes for high-throughput catalog, claim, voucher, and notification queries
        $this->ensureIndex('offers', ['status', 'category_id', 'is_featured', 'id'], 'idx_offers_active_featured');
        $this->ensureIndex('offers', ['partner_id', 'status'], 'idx_offers_partner_status');
        $this->ensureIndex('offers', ['id', 'status', 'quota_remaining', 'quota_total'], 'idx_offers_live_stock');

        $this->ensureIndex('vouchers', ['user_id', 'status', 'claimed_at'], 'idx_vouchers_member_status_claimed');
        $this->ensureIndex('vouchers', ['user_id', 'offer_id', 'status'], 'idx_vouchers_member_offer_status');
        $this->ensureIndex('vouchers', ['user_id', 'partner_id', 'status', 'claimed_at'], 'idx_vouchers_member_partner_period');
        $this->ensureIndex('vouchers', ['offer_id', 'reservation_date', 'reservation_slot', 'status'], 'idx_vouchers_offer_slot');
        $this->ensureIndex('vouchers', ['partner_id', 'status', 'claimed_at'], 'idx_vouchers_partner_status');

        $this->ensureIndex('partner_branches', ['is_active', 'city', 'partner_id'], 'idx_branches_active_city');
        $this->ensureIndex('notifications', ['user_id', 'read_at', 'created_at'], 'idx_notifications_user_unread');

        if (! Schema::hasIndex('reviews', 'uniq_reviews_voucher')) {
            Schema::table('reviews', function (Blueprint $table) {
                $table->unique('voucher_id', 'uniq_reviews_voucher');
            });
        }
        $this->ensureIndex('reviews', ['partner_id', 'created_at'], 'idx_reviews_partner_created');

        $this->ensureIndex('audit_logs', ['entity_type', 'entity_id', 'created_at'], 'idx_audit_entity_created');
        $this->ensureIndex('audit_logs', ['action', 'created_at'], 'idx_audit_action_created');

        // 2. Normalized Read Views compatible across PostgreSQL, MySQL/MariaDB, and SQLite
        $this->dropViews();

        DB::statement('
            CREATE VIEW v_live_offer_stock AS
            SELECT
                o.id AS offer_id,
                o.uid AS uid,
                o.slug AS slug,
                o.category_id AS category_id,
                o.partner_id AS partner_id,
                o.quota_total AS quota_total,
                o.quota_remaining AS quota_remaining,
                o.quota_new_customer AS quota_new_customer,
                o.quota_returning_customer AS quota_returning_customer,
                o.claimed_new_count AS claimed_new_count,
                o.claimed_returning_count AS claimed_returning_count,
                (o.claimed_new_count + o.claimed_returning_count) AS total_claimed,
                o.status AS status,
                o.updated_at AS updated_at
            FROM offers o
            WHERE o.deleted_at IS NULL
        ');

        DB::statement("
            CREATE VIEW v_active_city_catalog_summary AS
            SELECT
                pb.city AS city_name,
                COUNT(DISTINCT pb.id) AS branches_count,
                COUNT(DISTINCT CASE WHEN o.status = 'active' AND o.deleted_at IS NULL THEN o.id END) AS offers_count
            FROM partner_branches pb
            INNER JOIN partners p
                ON p.id = pb.partner_id
                AND p.status = 'active'
                AND p.deleted_at IS NULL
            LEFT JOIN offer_branch ob ON ob.branch_id = pb.id
            LEFT JOIN offers o ON o.id = ob.offer_id
            WHERE pb.is_active = TRUE
              AND pb.deleted_at IS NULL
            GROUP BY pb.city
            HAVING COUNT(DISTINCT CASE WHEN o.status = 'active' AND o.deleted_at IS NULL THEN o.id END) > 0
        ");

        DB::statement('
            CREATE VIEW v_partner_rating_summary AS
            SELECT
                p.id AS partner_id,
                COUNT(r.id) AS total_reviews,
                COALESCE(ROUND(AVG(r.rating), 2), p.rating) AS avg_rating
            FROM partners p
            LEFT JOIN reviews r
                ON r.partner_id = p.id
                AND r.deleted_at IS NULL
            WHERE p.deleted_at IS NULL
            GROUP BY p.id, p.rating
        ');

        // 3. Engine-Level Triggers & Deterministic SQL Function (anti-negative stock guard & status sync)
        $driver = DB::getDriverName();
        $this->dropTriggers($driver);

        if ($driver === 'sqlite') {
            DB::unprepared("
                CREATE TRIGGER trg_offers_before_insert_stock_guard
                BEFORE INSERT ON offers
                FOR EACH ROW
                WHEN NEW.quota_remaining < 0 OR NEW.quota_remaining > NEW.quota_total
                BEGIN
                    SELECT RAISE(ABORT, 'Kuota penawaran tidak valid.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_offers_before_update_stock_guard
                BEFORE UPDATE OF quota_remaining, quota_total ON offers
                FOR EACH ROW
                WHEN NEW.quota_remaining < 0
                BEGIN
                    SELECT RAISE(ABORT, 'Stok penawaran telah habis.');
                END;
            ");

            DB::unprepared("
                CREATE TRIGGER trg_offers_after_update_status_sync
                AFTER UPDATE OF quota_remaining ON offers
                FOR EACH ROW
                WHEN NEW.quota_remaining = 0 AND NEW.status = 'active'
                BEGIN
                    UPDATE offers SET status = 'fully_claimed' WHERE id = NEW.id;
                END;
            ");
        } elseif ($driver === 'pgsql') {
            DB::unprepared("
                CREATE OR REPLACE FUNCTION fn_offers_stock_guard_trigger()
                RETURNS TRIGGER AS \$func\$
                BEGIN
                    IF NEW.quota_remaining < 0 THEN
                        RAISE EXCEPTION 'Stok penawaran telah habis.';
                    END IF;
                    IF NEW.quota_remaining > NEW.quota_total THEN
                        NEW.quota_remaining := NEW.quota_total;
                    END IF;
                    IF TG_OP = 'INSERT' THEN
                        IF NEW.quota_remaining = 0 AND NEW.status = 'active' THEN
                            NEW.status := 'fully_claimed';
                        END IF;
                    ELSE
                        IF NEW.quota_remaining = 0 AND NEW.status = 'active' THEN
                            NEW.status := 'fully_claimed';
                        ELSIF NEW.quota_remaining > 0 AND OLD.status = 'fully_claimed' AND NEW.status = 'fully_claimed' THEN
                            NEW.status := 'active';
                        END IF;
                    END IF;
                    RETURN NEW;
                END;
                \$func\$ LANGUAGE plpgsql;
            ");

            DB::unprepared('
                CREATE TRIGGER trg_offers_before_insert_stock_guard
                BEFORE INSERT ON offers
                FOR EACH ROW
                EXECUTE FUNCTION fn_offers_stock_guard_trigger();
            ');

            DB::unprepared('
                CREATE TRIGGER trg_offers_before_update_stock_guard
                BEFORE UPDATE ON offers
                FOR EACH ROW
                EXECUTE FUNCTION fn_offers_stock_guard_trigger();
            ');

            DB::unprepared('
                CREATE OR REPLACE FUNCTION fn_haversine_km(
                    lat1 DOUBLE PRECISION,
                    lng1 DOUBLE PRECISION,
                    lat2 DOUBLE PRECISION,
                    lng2 DOUBLE PRECISION
                ) RETURNS DOUBLE PRECISION
                LANGUAGE plpgsql
                IMMUTABLE
                AS $func$
                BEGIN
                    IF lat1 IS NULL OR lng1 IS NULL OR lat2 IS NULL OR lng2 IS NULL THEN
                        RETURN NULL;
                    END IF;
                    RETURN ROUND((
                        6371.0 * ACOS(
                            LEAST(1.0, GREATEST(-1.0,
                                COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * COS(RADIANS(lng2) - RADIANS(lng1))
                                + SIN(RADIANS(lat1)) * SIN(RADIANS(lat2))
                            ))
                        )
                    )::numeric, 2)::DOUBLE PRECISION;
                END;
                $func$;
            ');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::unprepared("
                CREATE TRIGGER trg_offers_before_insert_stock_guard
                BEFORE INSERT ON offers
                FOR EACH ROW
                BEGIN
                    IF NEW.quota_remaining < 0 THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stok penawaran tidak boleh negatif.';
                    END IF;
                    IF NEW.quota_remaining > NEW.quota_total THEN
                        SET NEW.quota_remaining = NEW.quota_total;
                    END IF;
                    IF NEW.quota_remaining = 0 AND NEW.status = 'active' THEN
                        SET NEW.status = 'fully_claimed';
                    END IF;
                END
            ");

            DB::unprepared("
                CREATE TRIGGER trg_offers_before_update_stock_guard
                BEFORE UPDATE ON offers
                FOR EACH ROW
                BEGIN
                    IF NEW.quota_remaining < 0 THEN
                        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Stok penawaran telah habis.';
                    END IF;
                    IF NEW.quota_remaining > NEW.quota_total THEN
                        SET NEW.quota_remaining = NEW.quota_total;
                    END IF;
                    IF NEW.quota_remaining = 0 AND NEW.status = 'active' THEN
                        SET NEW.status = 'fully_claimed';
                    ELSEIF NEW.quota_remaining > 0 AND OLD.status = 'fully_claimed' AND NEW.status = 'fully_claimed' THEN
                        SET NEW.status = 'active';
                    END IF;
                END
            ");

            try {
                DB::unprepared('DROP FUNCTION IF EXISTS fn_haversine_km');
                DB::unprepared('
                    CREATE FUNCTION fn_haversine_km(
                        lat1 DOUBLE,
                        lng1 DOUBLE,
                        lat2 DOUBLE,
                        lng2 DOUBLE
                    ) RETURNS DOUBLE
                    DETERMINISTIC
                    NO SQL
                    BEGIN
                        IF lat1 IS NULL OR lng1 IS NULL OR lat2 IS NULL OR lng2 IS NULL THEN
                            RETURN NULL;
                        END IF;
                        RETURN ROUND(
                            6371.0 * ACOS(
                                LEAST(1.0, GREATEST(-1.0,
                                    COS(RADIANS(lat1)) * COS(RADIANS(lat2)) * COS(RADIANS(lng2) - RADIANS(lng1))
                                    + SIN(RADIANS(lat1)) * SIN(RADIANS(lat2))
                                ))
                            ),
                            2
                        );
                    END
                ');
            } catch (\Throwable) {
                // Graceful skip if MySQL account lacks SUPER/log_bin_trust_function_creators privilege
            }
        }
    }

    public function down(): void
    {
        $driver = DB::getDriverName();
        $this->dropTriggers($driver);
        $this->dropViews();

        if ($driver === 'pgsql') {
            DB::unprepared('DROP FUNCTION IF EXISTS fn_haversine_km(DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION, DOUBLE PRECISION)');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            try {
                DB::unprepared('DROP FUNCTION IF EXISTS fn_haversine_km');
            } catch (\Throwable) {
                // ignore
            }
        }

        $this->dropIndexIfExists('audit_logs', 'idx_audit_entity_created');
        $this->dropIndexIfExists('audit_logs', 'idx_audit_action_created');

        if (Schema::hasIndex('reviews', 'uniq_reviews_voucher')) {
            Schema::table('reviews', fn (Blueprint $table) => $table->dropUnique('uniq_reviews_voucher'));
        }
        $this->dropIndexIfExists('reviews', 'idx_reviews_partner_created');

        $this->dropIndexIfExists('notifications', 'idx_notifications_user_unread');
        $this->dropIndexIfExists('partner_branches', 'idx_branches_active_city');

        $this->dropIndexIfExists('vouchers', 'idx_vouchers_member_status_claimed');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_member_offer_status');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_member_partner_period');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_offer_slot');
        $this->dropIndexIfExists('vouchers', 'idx_vouchers_partner_status');

        $this->dropIndexIfExists('offers', 'idx_offers_active_featured');
        $this->dropIndexIfExists('offers', 'idx_offers_partner_status');
        $this->dropIndexIfExists('offers', 'idx_offers_live_stock');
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

    private function dropViews(): void
    {
        DB::statement('DROP VIEW IF EXISTS v_partner_rating_summary');
        DB::statement('DROP VIEW IF EXISTS v_active_city_catalog_summary');
        DB::statement('DROP VIEW IF EXISTS v_live_offer_stock');
    }

    private function dropTriggers(string $driver): void
    {
        if ($driver === 'pgsql') {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_insert_stock_guard ON offers');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_update_stock_guard ON offers');
            DB::unprepared('DROP FUNCTION IF EXISTS fn_offers_stock_guard_trigger()');
        } elseif ($driver === 'sqlite') {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_insert_stock_guard');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_update_stock_guard');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_after_update_status_sync');
        } elseif (in_array($driver, ['mysql', 'mariadb'], true)) {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_insert_stock_guard');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_update_stock_guard');
        }
    }
};
