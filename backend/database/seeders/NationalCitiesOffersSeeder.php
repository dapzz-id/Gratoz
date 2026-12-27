<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\PartnerMenuItem;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Seeds a nationwide catalog of Indonesian cities with active FOOD & FUN partners,
 * realistic districts & GPS coordinates, rich free GRATOZ offers (original_price -> Rp 0),
 * and full free + paid PartnerMenuItem lists. Fully idempotent via updateOrCreate.
 */
class NationalCitiesOffersSeeder extends Seeder
{
    public function run(): void
    {
        $foodCat = Category::where('slug', 'food')->first();
        $funCat = Category::where('slug', 'fun')->first();

        if (! $foodCat || ! $funCat) {
            $this->command?->warn('Kategori food/fun belum tersedia. Jalankan GratozSeeder terlebih dahulu.');
            return;
        }

        $owner = User::where('role', 'partner_owner')->first()
            ?? User::where('role', 'admin')->first();

        if (! $owner) {
            $this->command?->warn('Akun partner_owner/admin belum tersedia.');
            return;
        }

        $cities = $this->cityCatalog();

        $foodTemplates = [
            [
                'key' => 'ayam-geprek',
                'sub' => 'Restoran',
                'title' => 'Nasi Ayam Geprek Sambal Bawang',
                'benefit' => 'Gratis 1 porsi',
                'price' => 18000,
                'img' => '/images/ayam-geprek.jpg',
                'desc' => 'Nikmati 1 porsi nasi ayam geprek crispy dengan sambal bawang ulek segar dan lalapan. 100% gratis untuk member GRATOZ tanpa wajib belanja.',
                'hours' => '10:00 - 21:00',
                'label' => 'Makanan',
            ],
            [
                'key' => 'mie-ayam',
                'sub' => 'Restoran',
                'title' => 'Mie Ayam Jamur Spesial',
                'benefit' => 'Gratis 1 mangkuk',
                'price' => 20000,
                'img' => '/images/mie-ayam.jpg',
                'desc' => 'Semangkuk mie ayam jamur kenyal dengan kuah kaldu hangat gurih dan pangsit renyah. Murni gratis tanpa syarat pembelian tambahan.',
                'hours' => '10:00 - 21:00',
                'label' => 'Makanan',
            ],
            [
                'key' => 'kopi-susu',
                'sub' => 'Kafe',
                'title' => 'Kopi Susu Gula Aren',
                'benefit' => 'Gratis 1 cup',
                'price' => 22000,
                'img' => '/images/kopi-susu.jpg',
                'desc' => 'Racikan espresso house blend, susu segar creamy, dan gula aren murni nusantara. Tersedia dingin maupun hangat tanpa wajib belanja lain.',
                'hours' => '08:00 - 22:00',
                'label' => 'Minuman',
            ],
            [
                'key' => 'es-teh',
                'sub' => 'Minuman',
                'title' => 'Es Teh Manis Jumbo Segar',
                'benefit' => 'Gratis 1 gelas',
                'price' => 10000,
                'img' => '/images/es-teh-manis.jpg',
                'desc' => 'Seduhan teh melati wangi segar ukuran jumbo disajikan dingin. Berlaku dine-in maupun takeaway tanpa syarat minimum pembelian.',
                'hours' => '09:00 - 22:00',
                'label' => 'Minuman',
            ],
            [
                'key' => 'dimsum',
                'sub' => 'Snack',
                'title' => 'Dimsum Ayam Udang Hangat',
                'benefit' => 'Gratis 1 porsi',
                'price' => 20000,
                'img' => '/images/dimsum-sore.jpg',
                'desc' => 'Dimsum kukus hangat isi ayam udang padat dengan saus chili oil spesial. Klaim gratis khusus member aktif GRATOZ.',
                'hours' => '11:00 - 21:30',
                'label' => 'Snack',
            ],
            [
                'key' => 'matcha',
                'sub' => 'Minuman',
                'title' => 'Iced Matcha Latte Creamy',
                'benefit' => 'Gratis 1 cup',
                'price' => 25000,
                'img' => '/images/matcha-latte.jpg',
                'desc' => 'Paduan bubuk matcha Uji otentik dan susu segar dingin yang lembut menyegarkan. Tanpa syarat pembelian menu lain.',
                'hours' => '09:00 - 22:00',
                'label' => 'Minuman',
            ],
        ];

        $funTemplates = [
            [
                'key' => 'karaoke',
                'sub' => 'Karaoke',
                'title' => 'Sesi Karaoke Room 1 Jam',
                'benefit' => 'Gratis 1 jam',
                'price' => 45000,
                'img' => '/images/karaoke-fun.jpg',
                'desc' => 'Nikmati keseruan bernyanyi 1 jam gratis di ruang karaoke ber-AC lengkap koleksi lagu Indonesia & mancanegara terbaru.',
                'hours' => '12:00 - 23:00',
                'label' => 'Hiburan',
            ],
            [
                'key' => 'biliar',
                'sub' => 'Biliar',
                'title' => 'Main Biliar 1 Jam Gratis',
                'benefit' => 'Gratis 1 jam',
                'price' => 40000,
                'img' => '/images/biliar-fun.jpg',
                'desc' => 'Main biliar 1 jam penuh di meja turnamen berkarpet halus dengan pencahayaan nyaman. Cocok bersama teman tanpa biaya tambahan.',
                'hours' => '13:00 - 23:00',
                'label' => 'Hiburan',
            ],
            [
                'key' => 'wahana',
                'sub' => 'Wahana',
                'title' => 'Tiket Masuk Wahana Seru',
                'benefit' => 'Gratis 1 tiket',
                'price' => 35000,
                'img' => '/images/wahana-fun.jpg',
                'desc' => 'Akses 1 tiket wahana rekreasi pilihan untuk melepas penat di akhir pekan maupun hari kerja bersama keluarga.',
                'hours' => '09:00 - 18:00',
                'label' => 'Rekreasi',
            ],
            [
                'key' => 'spa',
                'sub' => 'Relaksasi',
                'title' => 'Voucher Relaksasi Refleksi 30 Menit',
                'benefit' => 'Gratis 1 sesi',
                'price' => 65000,
                'img' => '/images/spa-lounge.jpg',
                'desc' => 'Sesi refleksi kaki & bahu 30 menit di lounge tenang beraroma terapi. 100% gratis untuk member GRATOZ.',
                'hours' => '10:00 - 21:00',
                'label' => 'Relaksasi',
            ],
        ];

        $paidMenuTemplates = [
            [
                'name' => 'Paket Komplit Nusantara',
                'category_label' => 'Paket',
                'description' => 'Menu utama pilihan, nasi pulen hangat, lauk pendamping, dan es teh manis.',
                'price' => 32000,
                'badge_text' => 'Terlaris',
                'image_url' => '/images/member-promo-food.jpg',
            ],
            [
                'name' => 'Paket Berdua Hemat',
                'category_label' => 'Paket',
                'description' => '2 porsi menu favorit lengkap 2 minuman dingin segar untuk makan bareng.',
                'price' => 58000,
                'badge_text' => 'Hemat',
                'image_url' => '/images/ayam-geprek.jpg',
            ],
            [
                'name' => 'Platter Camilan Goreng',
                'category_label' => 'Snack',
                'description' => 'Kombinasi kentang goreng, tahu crispy, dan dimsum goreng saus sambal.',
                'price' => 28000,
                'badge_text' => 'Favorit',
                'image_url' => '/images/dimsum-sore.jpg',
            ],
            [
                'name' => 'Caramel Latte Signature',
                'category_label' => 'Minuman',
                'description' => 'Espresso creamy dengan sirup karamel panggang dan topping foam lembut.',
                'price' => 29000,
                'badge_text' => 'Signature',
                'image_url' => '/images/kopi-susu.jpg',
            ],
        ];

        $paidFunTemplates = [
            [
                'name' => 'Paket Karaoke VIP 3 Jam + Snack',
                'category_label' => 'Paket',
                'description' => 'Ruang VIP kapasitas 6-8 orang lengkap platter snack dan minuman dingin.',
                'price' => 185000,
                'badge_text' => 'Best Value',
                'image_url' => '/images/karaoke-fun.jpg',
            ],
            [
                'name' => 'Paket Biliar Turnamen 3 Jam',
                'category_label' => 'Paket',
                'description' => 'Sewa meja turnamen 3 jam penuh dengan 2 minuman dingin pilihan.',
                'price' => 115000,
                'badge_text' => 'Favorit',
                'image_url' => '/images/biliar-fun.jpg',
            ],
            [
                'name' => 'Tiket Terusan Wahana All-Day',
                'category_label' => 'Tiket',
                'description' => 'Akses seluruh wahana rekreasi sepuasnya sepanjang jam operasional.',
                'price' => 95000,
                'badge_text' => 'Terlaris',
                'image_url' => '/images/wahana-fun.jpg',
            ],
        ];

        DB::transaction(function () use (
            $cities,
            $owner,
            $foodCat,
            $funCat,
            $foodTemplates,
            $funTemplates,
            $paidMenuTemplates,
            $paidFunTemplates
        ) {
            foreach ($cities as $cIdx => $city) {
                $citySlug = Str::slug($city['name']);
                $foodPartnerName = "Dapur Rasa {$city['name']}";
                $funPartnerName = "Zona Seru {$city['name']}";

                $foodPartner = Partner::updateOrCreate(
                    ['slug' => "dapur-rasa-{$citySlug}"],
                    [
                        'owner_id' => $owner->id,
                        'name' => $foodPartnerName,
                        'category_focus' => 'food',
                        'business_type' => 'Restoran & Kafe',
                        'description' => "Mitra kuliner unggulan GRATOZ di {$city['name']} yang menyajikan menu Nusantara, dimsum hangat, serta kopi & minuman segar.",
                        'cover_url' => $foodTemplates[$cIdx % count($foodTemplates)]['img'],
                        'phone' => sprintf('0812-%04d-%04d', 2000 + $cIdx, 3100 + $cIdx),
                        'rating' => round(4.5 + (($cIdx % 5) * 0.1), 1),
                        'review_count' => 180 + ($cIdx * 17),
                        'status' => 'active',
                    ]
                );

                $funPartner = Partner::updateOrCreate(
                    ['slug' => "zona-seru-{$citySlug}"],
                    [
                        'owner_id' => $owner->id,
                        'name' => $funPartnerName,
                        'category_focus' => 'fun',
                        'business_type' => 'Hiburan & Rekreasi',
                        'description' => "Pusat hiburan favorit warga {$city['name']} dengan ruang karaoke nyaman, meja biliar, wahana rekreasi, dan lounge relaksasi.",
                        'cover_url' => $funTemplates[$cIdx % count($funTemplates)]['img'],
                        'phone' => sprintf('0813-%04d-%04d', 4000 + $cIdx, 5200 + $cIdx),
                        'rating' => round(4.4 + (($cIdx % 6) * 0.1), 1),
                        'review_count' => 140 + ($cIdx * 13),
                        'status' => 'active',
                    ]
                );

                $foodBranchIds = [];
                $funBranchIds = [];
                foreach ($city['districts'] as $dIdx => $dist) {
                    $latOffset = ($dIdx * 0.011) - 0.005;
                    $lngOffset = ($dIdx * 0.012) - 0.006;

                    $fb = PartnerBranch::updateOrCreate(
                        ['branch_code' => sprintf('GRZ-NF%02d%01d', $cIdx + 1, $dIdx + 1)],
                        [
                            'partner_id' => $foodPartner->id,
                            'name' => "{$foodPartnerName} — {$dist}",
                            'address' => "Jl. Utama {$dist} No. " . (10 + $dIdx * 7) . ", {$city['name']}",
                            'city' => $city['name'],
                            'district' => $dist,
                            'latitude' => round($city['lat'] + $latOffset, 6),
                            'longitude' => round($city['lng'] + $lngOffset, 6),
                            'distance_km' => round(1.1 + ($dIdx * 1.4), 1),
                            'operating_hours' => '09:00 - 22:00',
                            'phone' => sprintf('0812-%04d-%04d', 2000 + $cIdx, 3100 + $cIdx),
                            'is_active' => true,
                        ]
                    );
                    $foodBranchIds[] = $fb->id;

                    $hb = PartnerBranch::updateOrCreate(
                        ['branch_code' => sprintf('GRZ-NH%02d%01d', $cIdx + 1, $dIdx + 1)],
                        [
                            'partner_id' => $funPartner->id,
                            'name' => "{$funPartnerName} — {$dist}",
                            'address' => "Jl. Sentra {$dist} No. " . (22 + $dIdx * 5) . ", {$city['name']}",
                            'city' => $city['name'],
                            'district' => $dist,
                            'latitude' => round($city['lat'] - $latOffset * 0.8, 6),
                            'longitude' => round($city['lng'] + $lngOffset * 0.7, 6),
                            'distance_km' => round(1.6 + ($dIdx * 1.2), 1),
                            'operating_hours' => '11:00 - 23:00',
                            'phone' => sprintf('0813-%04d-%04d', 4000 + $cIdx, 5200 + $cIdx),
                            'is_active' => true,
                        ]
                    );
                    $funBranchIds[] = $hb->id;
                }

                // Seed 6 FREE FOOD offers per city
                foreach ($foodTemplates as $tIdx => $tpl) {
                    $quotaTotal = 60 + (($cIdx + $tIdx) % 5) * 20;
                    $claimedNew = 8 + (($cIdx * 3 + $tIdx * 5) % 18);
                    $claimedRet = 2 + (($cIdx + $tIdx) % 6);
                    $quotaRemaining = max(12, $quotaTotal - $claimedNew - $claimedRet);

                    $offer = Offer::updateOrCreate(
                        ['slug' => "gratis-{$tpl['key']}-{$citySlug}"],
                        [
                            'partner_id' => $foodPartner->id,
                            'category_id' => $foodCat->id,
                            'subcategory' => $tpl['sub'],
                            'title' => "{$tpl['title']} — {$city['name']}",
                            'benefit_type' => 'free_product',
                            'benefit_label' => $tpl['benefit'],
                            'original_price' => $tpl['price'],
                            'badge_text' => 'GRATIS',
                            'requires_purchase' => false,
                            'purchase_requirement_note' => 'Tanpa wajib membeli menu lain.',
                            'admin_fee_amount' => 0,
                            'optional_upsell_note' => 'Menu berbayar tambahan tersedia secara sukarela di profil mitra.',
                            'min_purchase_label' => 'Min. pembelian: Rp 0',
                            'description' => $tpl['desc'],
                            'terms' => [
                                "Tunjukkan QR / kode voucher aktif ke kasir {$foodPartnerName}.",
                                'Berlaku untuk dine-in maupun takeaway sesuai jam operasional cabang.',
                                '100% gratis tanpa wajib membeli menu lain.',
                                '1 kali klaim per member selama periode program.',
                            ],
                            'image_url' => $tpl['img'],
                            'quota_total' => $quotaTotal,
                            'quota_remaining' => $quotaRemaining,
                            'quota_new_customer' => (int) round($quotaTotal * 0.7),
                            'quota_returning_customer' => $quotaTotal - (int) round($quotaTotal * 0.7),
                            'claimed_new_count' => $claimedNew,
                            'claimed_returning_count' => $claimedRet,
                            'target_audience' => 'all',
                            'claim_limit_per_member' => 1,
                            'claim_limit_per_partner_period' => 3,
                            'reservation_mode' => 'none',
                            'time_window_label' => $tpl['hours'],
                            'operating_days' => 'Setiap hari',
                            'starts_at' => now()->subDays(4),
                            'ends_at' => now()->addDays(45),
                            'status' => 'active',
                            'is_featured' => $tIdx === 0 && $cIdx < 12,
                        ]
                    );
                    $offer->branches()->sync($foodBranchIds);

                    PartnerMenuItem::updateOrCreate(
                        [
                            'partner_id' => $foodPartner->id,
                            'name' => $tpl['title'],
                        ],
                        [
                            'category_label' => $tpl['label'],
                            'description' => $tpl['desc'],
                            'price' => $tpl['price'],
                            'is_free' => true,
                            'badge_text' => 'GRATIS GRATOZ',
                            'image_url' => $tpl['img'],
                            'is_available' => true,
                            'sort_order' => $tIdx + 1,
                        ]
                    );
                }

                // Seed paid menu items for FOOD partner profile
                foreach ($paidMenuTemplates as $pIdx => $pt) {
                    PartnerMenuItem::updateOrCreate(
                        [
                            'partner_id' => $foodPartner->id,
                            'name' => $pt['name'],
                        ],
                        [
                            'category_label' => $pt['category_label'],
                            'description' => $pt['description'],
                            'price' => $pt['price'],
                            'is_free' => false,
                            'badge_text' => $pt['badge_text'],
                            'image_url' => $pt['image_url'],
                            'is_available' => true,
                            'sort_order' => 10 + $pIdx,
                        ]
                    );
                }

                // Seed 3 FREE FUN offers per city (rotated cleanly across all 4 FUN templates)
                for ($f = 0; $f < 3; $f++) {
                    $tpl = $funTemplates[($cIdx + $f) % count($funTemplates)];
                    $quotaTotal = 40 + (($cIdx + $f) % 4) * 10;
                    $claimedNew = 5 + (($cIdx * 2 + $f * 3) % 12);
                    $claimedRet = 1 + (($cIdx + $f) % 4);
                    $quotaRemaining = max(8, $quotaTotal - $claimedNew - $claimedRet);

                    $offer = Offer::updateOrCreate(
                        ['slug' => "gratis-{$tpl['key']}-{$citySlug}"],
                        [
                            'partner_id' => $funPartner->id,
                            'category_id' => $funCat->id,
                            'subcategory' => $tpl['sub'],
                            'title' => "{$tpl['title']} — {$city['name']}",
                            'benefit_type' => 'free_service',
                            'benefit_label' => $tpl['benefit'],
                            'original_price' => $tpl['price'],
                            'badge_text' => 'GRATIS',
                            'requires_purchase' => false,
                            'purchase_requirement_note' => 'Tanpa wajib membeli paket tambahan.',
                            'admin_fee_amount' => 0,
                            'optional_upsell_note' => 'Paket tambahan ruangan & snack tersedia opsional di lokasi.',
                            'min_purchase_label' => 'Min. pembelian: Rp 0',
                            'description' => $tpl['desc'],
                            'terms' => [
                                "Tunjukkan QR / kode voucher aktif ke resepsionis {$funPartnerName}.",
                                'Wajib datang sesuai jam operasional cabang.',
                                '100% gratis tanpa kewajiban pembelian paket lain.',
                                '1 kali klaim per member per periode.',
                            ],
                            'image_url' => $tpl['img'],
                            'quota_total' => $quotaTotal,
                            'quota_remaining' => $quotaRemaining,
                            'quota_new_customer' => (int) round($quotaTotal * 0.7),
                            'quota_returning_customer' => $quotaTotal - (int) round($quotaTotal * 0.7),
                            'claimed_new_count' => $claimedNew,
                            'claimed_returning_count' => $claimedRet,
                            'target_audience' => 'all',
                            'claim_limit_per_member' => 1,
                            'claim_limit_per_partner_period' => 2,
                            'reservation_mode' => 'none',
                            'time_window_label' => $tpl['hours'],
                            'operating_days' => 'Setiap hari',
                            'starts_at' => now()->subDays(4),
                            'ends_at' => now()->addDays(45),
                            'status' => 'active',
                            'is_featured' => $f === 0 && $cIdx < 10,
                        ]
                    );
                    $offer->branches()->sync($funBranchIds);

                    PartnerMenuItem::updateOrCreate(
                        [
                            'partner_id' => $funPartner->id,
                            'name' => $tpl['title'],
                        ],
                        [
                            'category_label' => $tpl['label'],
                            'description' => $tpl['desc'],
                            'price' => $tpl['price'],
                            'is_free' => true,
                            'badge_text' => 'GRATIS GRATOZ',
                            'image_url' => $tpl['img'],
                            'is_available' => true,
                            'sort_order' => $f + 1,
                        ]
                    );
                }

                // Seed paid packages for FUN partner profile
                foreach ($paidFunTemplates as $pfIdx => $pf) {
                    PartnerMenuItem::updateOrCreate(
                        [
                            'partner_id' => $funPartner->id,
                            'name' => $pf['name'],
                        ],
                        [
                            'category_label' => $pf['category_label'],
                            'description' => $pf['description'],
                            'price' => $pf['price'],
                            'is_free' => false,
                            'badge_text' => $pf['badge_text'],
                            'image_url' => $pf['image_url'],
                            'is_available' => true,
                            'sort_order' => 10 + $pfIdx,
                        ]
                    );
                }
            }
        });
    }

    /**
     * Major Indonesian cities across Jabodetabek, Java, Bali, Nusa Tenggara,
     * Sumatra, Kalimantan, Sulawesi, Maluku, and Papua.
     */
    private function cityCatalog(): array
    {
        return [
            // Jabodetabek & Jawa Barat
            ['name' => 'Jakarta Pusat', 'lat' => -6.186486, 'lng' => 106.834091, 'districts' => ['Menteng', 'Tanah Abang']],
            ['name' => 'Jakarta Selatan', 'lat' => -6.261493, 'lng' => 106.810600, 'districts' => ['Kemang', 'Senopati']],
            ['name' => 'Jakarta Barat', 'lat' => -6.168329, 'lng' => 106.758849, 'districts' => ['Tanjung Duren', 'Kebon Jeruk']],
            ['name' => 'Jakarta Timur', 'lat' => -6.225014, 'lng' => 106.900447, 'districts' => ['Rawamangun', 'Cakung']],
            ['name' => 'Jakarta Utara', 'lat' => -6.138414, 'lng' => 106.863956, 'districts' => ['Kelapa Gading', 'Pantai Indah Kapuk']],
            ['name' => 'Bekasi', 'lat' => -6.238270, 'lng' => 106.975573, 'districts' => ['Bekasi Selatan', 'Bekasi Timur']],
            ['name' => 'Cikarang', 'lat' => -6.284928, 'lng' => 107.170560, 'districts' => ['Cikarang Utara', 'Lippo Cikarang']],
            ['name' => 'Bogor', 'lat' => -6.597147, 'lng' => 106.806039, 'districts' => ['Bogor Tengah', 'Pajajaran']],
            ['name' => 'Depok', 'lat' => -6.402484, 'lng' => 106.794241, 'districts' => ['Margonda', 'Beji']],
            ['name' => 'Tangerang', 'lat' => -6.178306, 'lng' => 106.631889, 'districts' => ['Cikokol', 'Karawaci']],
            ['name' => 'Tangerang Selatan', 'lat' => -6.288620, 'lng' => 106.717890, 'districts' => ['BSD City', 'Bintaro']],
            ['name' => 'Bandung', 'lat' => -6.917464, 'lng' => 107.619123, 'districts' => ['Dago', 'Braga']],
            ['name' => 'Cimahi', 'lat' => -6.872222, 'lng' => 107.542500, 'districts' => ['Cimahi Tengah', 'Cimahi Utara']],
            ['name' => 'Karawang', 'lat' => -6.322730, 'lng' => 107.337579, 'districts' => ['Karawang Barat', 'Galuh Mas']],
            ['name' => 'Cirebon', 'lat' => -6.732023, 'lng' => 108.552316, 'districts' => ['Kejaksan', 'Kesambi']],
            ['name' => 'Tasikmalaya', 'lat' => -7.327400, 'lng' => 108.220700, 'districts' => ['Cihideung', 'Tawang']],
            ['name' => 'Sukabumi', 'lat' => -6.927700, 'lng' => 106.930000, 'districts' => ['Cikole', 'Warudoyong']],
            ['name' => 'Serang', 'lat' => -6.110366, 'lng' => 106.163975, 'districts' => ['Serang', 'Cipocok Jaya']],
            // Jawa Tengah & DIY
            ['name' => 'Semarang', 'lat' => -6.966667, 'lng' => 110.416664, 'districts' => ['Simpang Lima', 'Tembalang']],
            ['name' => 'Solo', 'lat' => -7.575489, 'lng' => 110.824327, 'districts' => ['Slamet Riyadi', 'Laweyan']],
            ['name' => 'Yogyakarta', 'lat' => -7.795580, 'lng' => 110.369490, 'districts' => ['Malioboro', 'Gejayan']],
            ['name' => 'Purwokerto', 'lat' => -7.424426, 'lng' => 109.230150, 'districts' => ['Purwokerto Timur', 'Purwokerto Utara']],
            ['name' => 'Magelang', 'lat' => -7.479734, 'lng' => 110.217697, 'districts' => ['Magelang Tengah', 'Mertoyudan']],
            ['name' => 'Tegal', 'lat' => -6.879704, 'lng' => 109.125592, 'districts' => ['Tegal Timur', 'Slawi']],
            // Jawa Timur
            ['name' => 'Surabaya', 'lat' => -7.257472, 'lng' => 112.752088, 'districts' => ['Tunjungan', 'Gubeng']],
            ['name' => 'Malang', 'lat' => -7.966620, 'lng' => 112.632632, 'districts' => ['Ijen', 'Suhat']],
            ['name' => 'Sidoarjo', 'lat' => -7.447800, 'lng' => 112.718300, 'districts' => ['Sidoarjo Kota', 'Waru']],
            ['name' => 'Gresik', 'lat' => -7.156600, 'lng' => 112.655500, 'districts' => ['Gresik Kota', 'Kebomas']],
            ['name' => 'Kediri', 'lat' => -7.848016, 'lng' => 112.017829, 'districts' => ['Kota Kediri', 'Mojoroto']],
            ['name' => 'Jember', 'lat' => -8.172410, 'lng' => 113.700730, 'districts' => ['Sumbersari', 'Kaliwates']],
            ['name' => 'Banyuwangi', 'lat' => -8.219234, 'lng' => 114.369227, 'districts' => ['Banyuwangi Kota', 'Giri']],
            // Bali & Nusa Tenggara
            ['name' => 'Denpasar', 'lat' => -8.670458, 'lng' => 115.212629, 'districts' => ['Renon', 'Sanur']],
            ['name' => 'Ubud', 'lat' => -8.506854, 'lng' => 115.262478, 'districts' => ['Ubud Center', 'Sayan']],
            ['name' => 'Mataram', 'lat' => -8.583333, 'lng' => 116.116667, 'districts' => ['Cakranegara', 'Ampenan']],
            ['name' => 'Kupang', 'lat' => -10.177200, 'lng' => 123.607033, 'districts' => ['Oebobo', 'Kelapa Lima']],
            // Sumatera
            ['name' => 'Medan', 'lat' => 3.595196, 'lng' => 98.672226, 'districts' => ['Medan Petisah', 'Kesawan']],
            ['name' => 'Palembang', 'lat' => -2.976074, 'lng' => 104.775431, 'districts' => ['Ilir Barat', 'Kemuning']],
            ['name' => 'Pekanbaru', 'lat' => 0.507068, 'lng' => 101.447779, 'districts' => ['Sukajadi', 'Marpoyan']],
            ['name' => 'Padang', 'lat' => -0.947083, 'lng' => 100.417181, 'districts' => ['Padang Barat', 'Padang Utara']],
            ['name' => 'Bandar Lampung', 'lat' => -5.397140, 'lng' => 105.266789, 'districts' => ['Tanjung Karang', 'Kedaton']],
            ['name' => 'Batam', 'lat' => 1.045626, 'lng' => 104.030454, 'districts' => ['Nagoya', 'Batam Center']],
            ['name' => 'Jambi', 'lat' => -1.610123, 'lng' => 103.613120, 'districts' => ['Telanaipura', 'Kota Baru']],
            ['name' => 'Bengkulu', 'lat' => -3.792845, 'lng' => 102.260764, 'districts' => ['Ratu Agung', 'Gading Cempaka']],
            ['name' => 'Banda Aceh', 'lat' => 5.548290, 'lng' => 95.323753, 'districts' => ['Baiturrahman', 'Kuta Alam']],
            // Kalimantan
            ['name' => 'Balikpapan', 'lat' => -1.237927, 'lng' => 116.852853, 'districts' => ['Balikpapan Kota', 'MT Haryono']],
            ['name' => 'Samarinda', 'lat' => -0.502106, 'lng' => 117.153709, 'districts' => ['Samarinda Ulu', 'Sungai Kunjang']],
            ['name' => 'Banjarmasin', 'lat' => -3.318607, 'lng' => 114.594378, 'districts' => ['Banjarmasin Tengah', 'Banjar Timur']],
            ['name' => 'Pontianak', 'lat' => -0.026330, 'lng' => 109.342504, 'districts' => ['Pontianak Kota', 'Pontianak Selatan']],
            ['name' => 'Palangkaraya', 'lat' => -2.216105, 'lng' => 113.913977, 'districts' => ['Jekan Raya', 'Pahandut']],
            // Sulawesi
            ['name' => 'Makassar', 'lat' => -5.147665, 'lng' => 119.432732, 'districts' => ['Panakkukang', 'Losari']],
            ['name' => 'Manado', 'lat' => 1.474830, 'lng' => 124.842079, 'districts' => ['Wenang', 'Sario']],
            ['name' => 'Kendari', 'lat' => -3.998460, 'lng' => 122.512974, 'districts' => ['Mandonga', 'Kadia']],
            ['name' => 'Palu', 'lat' => -0.900291, 'lng' => 119.877998, 'districts' => ['Palu Timur', 'Palu Selatan']],
            // Maluku & Papua
            ['name' => 'Ambon', 'lat' => -3.654703, 'lng' => 128.190643, 'districts' => ['Sirimau', 'Baguala']],
            ['name' => 'Jayapura', 'lat' => -2.533710, 'lng' => 140.718130, 'districts' => ['Abepura', 'Jayapura Utara']],
            ['name' => 'Sorong', 'lat' => -0.876163, 'lng' => 131.255828, 'districts' => ['Sorong Manoi', 'Sorong Timur']],
        ];
    }
}
