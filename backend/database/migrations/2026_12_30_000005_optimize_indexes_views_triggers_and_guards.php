<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1. Composite Query Indexes for high-throughput catalog, claim, voucher, and notification queries
        Schema::table('offers', function (Blueprint $table) {
            $table->index(['status', 'category_id', 'is_featured', 'id'], 'idx_offers_active_featured');
            $table->index(['partner_id', 'status'], 'idx_offers_partner_status');
            $table->index(['id', 'status', 'quota_remaining', 'quota_total'], 'idx_offers_live_stock');
        });

        Schema::table('vouchers', function (Blueprint $table) {
            $table->index(['user_id', 'status', 'claimed_at'], 'idx_vouchers_member_status_claimed');
            $table->index(['user_id', 'offer_id', 'status'], 'idx_vouchers_member_offer_status');
            $table->index(['user_id', 'partner_id', 'status', 'claimed_at'], 'idx_vouchers_member_partner_period');
            $table->index(['offer_id', 'reservation_date', 'reservation_slot', 'status'], 'idx_vouchers_offer_slot');
            $table->index(['partner_id', 'status', 'claimed_at'], 'idx_vouchers_partner_status');
        });

        Schema::table('partner_branches', function (Blueprint $table) {
            $table->index(['is_active', 'city', 'partner_id'], 'idx_branches_active_city');
        });

        Schema::table('notifications', function (Blueprint $table) {
            $table->index(['user_id', 'read_at', 'created_at'], 'idx_notifications_user_unread');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->unique('voucher_id', 'uniq_reviews_voucher');
            $table->index(['partner_id', 'created_at'], 'idx_reviews_partner_created');
        });

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->index(['entity_type', 'entity_id', 'created_at'], 'idx_audit_entity_created');
            $table->index(['action', 'created_at'], 'idx_audit_action_created');
        });

        // 2. Normalized Read Views (eliminate heavy ORM hydration for live stock & city/rating aggregations)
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
            WHERE pb.is_active = 1
              AND pb.deleted_at IS NULL
            GROUP BY pb.city
            HAVING offers_count > 0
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

            // Optional stored SQL function for Geo distance calculations directly in MySQL queries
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

        if (in_array($driver, ['mysql', 'mariadb'], true)) {
            try {
                DB::unprepared('DROP FUNCTION IF EXISTS fn_haversine_km');
            } catch (\Throwable) {
                // ignore
            }
        }

        Schema::table('audit_logs', function (Blueprint $table) {
            $table->dropIndex('idx_audit_entity_created');
            $table->dropIndex('idx_audit_action_created');
        });

        Schema::table('reviews', function (Blueprint $table) {
            $table->dropUnique('uniq_reviews_voucher');
            $table->dropIndex('idx_reviews_partner_created');
        });

        Schema::table('notifications', function (Blueprint $table) {
            $table->dropIndex('idx_notifications_user_unread');
        });

        Schema::table('partner_branches', function (Blueprint $table) {
            $table->dropIndex('idx_branches_active_city');
        });

        Schema::table('vouchers', function (Blueprint $table) {
            $table->dropIndex('idx_vouchers_member_status_claimed');
            $table->dropIndex('idx_vouchers_member_offer_status');
            $table->dropIndex('idx_vouchers_member_partner_period');
            $table->dropIndex('idx_vouchers_offer_slot');
            $table->dropIndex('idx_vouchers_partner_status');
        });

        Schema::table('offers', function (Blueprint $table) {
            $table->dropIndex('idx_offers_active_featured');
            $table->dropIndex('idx_offers_partner_status');
            $table->dropIndex('idx_offers_live_stock');
        });
    }

    private function dropViews(): void
    {
        DB::statement('DROP VIEW IF EXISTS v_partner_rating_summary');
        DB::statement('DROP VIEW IF EXISTS v_active_city_catalog_summary');
        DB::statement('DROP VIEW IF EXISTS v_live_offer_stock');
    }

    private function dropTriggers(string $driver): void
    {
        if (in_array($driver, ['sqlite', 'mysql', 'mariadb'], true)) {
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_insert_stock_guard');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_before_update_stock_guard');
            DB::unprepared('DROP TRIGGER IF EXISTS trg_offers_after_update_status_sync');
        }
    }
};
