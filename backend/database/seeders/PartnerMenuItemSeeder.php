<?php

namespace Database\Seeders;

use App\Models\Partner;
use App\Models\PartnerMenuItem;
use Illuminate\Database\Seeder;

class PartnerMenuItemSeeder extends Seeder
{
    public function run(): void
    {
        $partners = Partner::with(['offers' => fn ($q) => $q->where('status', 'active')])->get();

        foreach ($partners as $partner) {
            $items = $this->buildItemsForPartner($partner);

            foreach ($items as $idx => $item) {
                PartnerMenuItem::updateOrCreate(
                    [
                        'partner_id' => $partner->id,
                        'name' => $item['name'],
                    ],
                    [
                        'category_label' => $item['category_label'],
                        'description' => $item['description'],
                        'price' => $item['price'],
                        'is_free' => $item['is_free'],
                        'badge_text' => $item['badge_text'] ?? null,
                        'image_url' => $item['image_url'] ?? null,
                        'is_available' => true,
                        'sort_order' => $idx + 1,
                    ]
                );
            }
        }
    }

    private function buildItemsForPartner(Partner $partner): array
    {
        if ($partner->slug === 'warung-kita') {
            return [
                // --- GRATIS (GRATOZ) ---
                [
                    'name' => 'Nasi Ayam Geprek Spesial',
                    'category_label' => 'Makanan',
                    'description' => 'Ayam crispy geprek sambal bawang pedas gurih dengan nasi hangat dan lalapan segar.',
                    'price' => 18000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Es Teh Manis Segar',
                    'category_label' => 'Minuman',
                    'description' => 'Teh seduh wangi pilihan dengan es batu segar, cocok pendamping makan siang.',
                    'price' => 10000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Dimsum Ayam Udang (2 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Tester dimsum kukus hangat isi ayam dan udang dengan saus sambal manis.',
                    'price' => 10000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Tahu & Tempe Crispy (Promo)',
                    'category_label' => 'Snack',
                    'description' => 'Camilan tahu dan tempe goreng renyah disajikan dengan sambal kecap.',
                    'price' => 10000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/member-promo-food.jpg',
                ],
                // --- BERBAYAR REGULER (HANYA DI PROFIL MITRA) ---
                [
                    'name' => 'Paket Ayam Geprek Keju',
                    'category_label' => 'Paket',
                    'description' => 'Ayam geprek renyah disiram keju mozzarella leleh, lengkap nasi dan es teh.',
                    'price' => 28000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Paket Geprek Jumbo Double',
                    'category_label' => 'Paket',
                    'description' => '2 potong ayam geprek sambal matah/bawang, nasi pulen, lalapan, dan es teh jumbo.',
                    'price' => 38000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Paket Keluarga Warung Kita (4 Porsi)',
                    'category_label' => 'Paket',
                    'description' => '4 ayam geprek pilihan sambal, 4 nasi putih, 1 platter dimsum, dan 4 es teh manis.',
                    'price' => 98000,
                    'is_free' => false,
                    'badge_text' => 'Best Value',
                    'image_url' => '/images/member-promo-food.jpg',
                ],
                [
                    'name' => 'Mie Ayam Jamur Komplit',
                    'category_label' => 'Makanan',
                    'description' => 'Mie kenyal racikan sendiri dengan topping ayam jamur gurih, pangsit goreng, dan sawi.',
                    'price' => 20000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/mie-ayam.jpg',
                ],
                [
                    'name' => 'Mie Ayam Bakso Spesial',
                    'category_label' => 'Makanan',
                    'description' => 'Mie ayam gurih disajikan dengan 3 butir bakso sapi halus dan kuah kaldu hangat.',
                    'price' => 25000,
                    'is_free' => false,
                    'image_url' => '/images/mie-ayam.jpg',
                ],
                [
                    'name' => 'Nasi Ayam Geprek Sambal Matah',
                    'category_label' => 'Makanan',
                    'description' => 'Ayam goreng tepung gurih bertabur sambal matah segar serai dan bawang merah.',
                    'price' => 22000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Nasi Ayam Geprek Sambal Ijo',
                    'category_label' => 'Makanan',
                    'description' => 'Sambal cabe hijau tumis khas Padang berpadu ayam crispy renyah.',
                    'price' => 21000,
                    'is_free' => false,
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Dimsum Ayam Udang (4 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Dimsum kukus lembut isi ayam dan udang dengan saus sambal manis.',
                    'price' => 16000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Dimsum Mix Platter (8 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Kombinasi siomay ayam, udang, nori, dan crabstick lengkap chili oil.',
                    'price' => 30000,
                    'is_free' => false,
                    'badge_text' => 'Sharing',
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Tahu & Tempe Crispy',
                    'category_label' => 'Snack',
                    'description' => 'Porsi camilan tahu dan tempe goreng renyah disajikan dengan sambal kecap.',
                    'price' => 10000,
                    'is_free' => false,
                    'image_url' => '/images/member-promo-food.jpg',
                ],
                [
                    'name' => 'Es Kopi Susu Gula Aren',
                    'category_label' => 'Minuman',
                    'description' => 'Espresso arabika lembut berpadu susu segar dan gula aren asli.',
                    'price' => 18000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Iced Matcha Latte Creamy',
                    'category_label' => 'Minuman',
                    'description' => 'Pure matcha Jepang dipadu susu segar dingin bertekstur lembut.',
                    'price' => 22000,
                    'is_free' => false,
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Es Teh Lemon Segar',
                    'category_label' => 'Minuman',
                    'description' => 'Teh dingin aromatik dengan perasan jeruk lemon segar.',
                    'price' => 12000,
                    'is_free' => false,
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Nasi Putih Hangat',
                    'category_label' => 'Tambahan',
                    'description' => 'Tambahan 1 porsi nasi putih pulen hangat.',
                    'price' => 6000,
                    'is_free' => false,
                ],
                [
                    'name' => 'Ekstra Sambal Bawang / Matah',
                    'category_label' => 'Tambahan',
                    'description' => 'Tambahan cup sambal segar ulek dadakan pilihan level pedas.',
                    'price' => 5000,
                    'is_free' => false,
                ],
            ];
        }

        $type = strtolower((string) $partner->business_type);

        if (str_contains($type, 'kafe')) {
            return [
                // GRATIS
                [
                    'name' => 'Es Kopi Susu Aren (Regular)',
                    'category_label' => 'Minuman',
                    'description' => 'Kopi susu gula aren signature dengan rasa creamy seimbang.',
                    'price' => 22000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Es Teh Lemon Segar',
                    'category_label' => 'Minuman',
                    'description' => 'Perpaduan teh dingin dan perasan lemon segar.',
                    'price' => 12000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Mini Dimsum Tester (2 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Camilan pendamping kopi khusus pengguna voucher aktif GRATOZ.',
                    'price' => 10000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Matcha Latte Dingin',
                    'category_label' => 'Minuman',
                    'description' => 'Pure matcha Jepang dipadukan susu fresh milk dingin.',
                    'price' => 26000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Caramel Macchiato',
                    'category_label' => 'Minuman',
                    'description' => 'Espresso dengan foam susu lembut dan saus karamel.',
                    'price' => 29000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Americano Dingin (Double Shot)',
                    'category_label' => 'Minuman',
                    'description' => 'Espresso arabika single origin yang segar dan bold.',
                    'price' => 20000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Hazelnut Coffee Latte',
                    'category_label' => 'Minuman',
                    'description' => 'Latte creamy hangat atau dingin dengan aroma kacang hazelnut panggang.',
                    'price' => 28000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Iced Lychee Tea',
                    'category_label' => 'Minuman',
                    'description' => 'Teh dingin aromatik dengan sirup dan potongan buah leci segar.',
                    'price' => 18000,
                    'is_free' => false,
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Platter Dimsum Hangat (6 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Sajian 6 potong dimsum kukus hangat untuk teman ngopi.',
                    'price' => 24000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Mie Ayam Cafe Bowl',
                    'category_label' => 'Makanan',
                    'description' => 'Semangkuk mie ayam jamur gurih cocok untuk makan siang di kafe.',
                    'price' => 25000,
                    'is_free' => false,
                    'image_url' => '/images/mie-ayam.jpg',
                ],
                [
                    'name' => 'Rice Bowl Ayam Geprek',
                    'category_label' => 'Makanan',
                    'description' => 'Nasi hangat dengan potongan ayam geprek renyah dan telur mata sapi.',
                    'price' => 28000,
                    'is_free' => false,
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Paket Ngopi Berdua',
                    'category_label' => 'Paket',
                    'description' => '2 Kopi Susu Aren + 1 Platter Dimsum untuk nongkrong santai.',
                    'price' => 58000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Extra Espresso Shot / Syrup',
                    'category_label' => 'Tambahan',
                    'description' => 'Tambahan shot espresso atau varian sirup aren/karamel/vanila.',
                    'price' => 6000,
                    'is_free' => false,
                ],
            ];
        }

        if (str_contains($type, 'minuman')) {
            return [
                // GRATIS
                [
                    'name' => 'Es Teh Manis Original',
                    'category_label' => 'Minuman',
                    'description' => 'Teh melati seduh harum manis segar dalam cup 16 oz.',
                    'price' => 10000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Mini Matcha Shot Sample',
                    'category_label' => 'Minuman',
                    'description' => 'Porsi tester minuman matcha pilihan untuk pengguna voucher GRATOZ.',
                    'price' => 12000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Iced Matcha Cream Latte',
                    'category_label' => 'Minuman',
                    'description' => 'Matcha premium dengan lapisan cream lembut di atasnya.',
                    'price' => 24000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Kopi Susu Signature',
                    'category_label' => 'Minuman',
                    'description' => 'Kopi susu dingin creamy siap dinikmati kapan saja.',
                    'price' => 19000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Es Teh Leci Segar',
                    'category_label' => 'Minuman',
                    'description' => 'Teh manis beraroma buah leci lengkap potongan buah.',
                    'price' => 14000,
                    'is_free' => false,
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Matcha Coconut Cloud',
                    'category_label' => 'Minuman',
                    'description' => 'Air kelapa muda segar dengan foam matcha Uji lembut.',
                    'price' => 27000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Lemon Honey Tea (Large)',
                    'category_label' => 'Minuman',
                    'description' => 'Perasan lemon segar, madu murni, dan teh dingin ukuran 22 oz.',
                    'price' => 16000,
                    'is_free' => false,
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Aren Milk Coffee (Large)',
                    'category_label' => 'Minuman',
                    'description' => 'Ukuran jumbo 22 oz dengan gula aren murni dan susu segar.',
                    'price' => 25000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Paket Hemat 2 Cup Signature',
                    'category_label' => 'Paket',
                    'description' => 'Pilih bebas 2 cup ukuran reguler matcha atau kopi susu.',
                    'price' => 38000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Dimsum Teman Minum (4 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Camilan dimsum hangat pas dinikmati bareng minuman dingin.',
                    'price' => 17000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Topping Cheese Cream / Boba',
                    'category_label' => 'Tambahan',
                    'description' => 'Tambahan topping cream keju gurih atau brown sugar pearl.',
                    'price' => 5000,
                    'is_free' => false,
                ],
            ];
        }

        if (str_contains($type, 'karaoke')) {
            return [
                // GRATIS
                [
                    'name' => 'Small Room (1 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Sesi karaoke 1 jam untuk kapasitas hingga 4 orang pada slot promo.',
                    'price' => 45000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'Es Teh Manis Welcome Drink',
                    'category_label' => 'Minuman',
                    'description' => '1 gelas es teh manis segar penyambut untuk pemegang voucher aktif.',
                    'price' => 12000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Medium Room (1 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Kapasitas hingga 8 orang lengkap audio surround & layar lebar.',
                    'price' => 75000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'Large Room (2 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Ruang nyaman kapasitas hingga 12 orang dengan 3 mikrofon nirkabel.',
                    'price' => 140000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'VIP Lounge Room (2 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Ruang privat luas kapasitas 15 orang dengan pencahayaan atmosfer.',
                    'price' => 190000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'Paket Karaoke Rame-Rame',
                    'category_label' => 'Paket',
                    'description' => 'Medium Room 2 jam + 1 Snack Basket + 4 Es Teh Manis.',
                    'price' => 185000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'Snack Basket & 2 Es Teh',
                    'category_label' => 'Snack & Minuman',
                    'description' => 'Paket camilan dimsum dan dua gelas es teh manis.',
                    'price' => 35000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Platter Dimsum Party (10 pcs)',
                    'category_label' => 'Snack & Minuman',
                    'description' => 'Camilan porsi besar untuk dinikmati bersama teman sekamar.',
                    'price' => 42000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Es Kopi Susu Lounge',
                    'category_label' => 'Minuman',
                    'description' => 'Kopi susu dingin creamy racikan bar karaoke.',
                    'price' => 22000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Nasi Ayam Geprek Room Service',
                    'category_label' => 'Makanan',
                    'description' => 'Makan berat praktis diantar langsung ke dalam ruang karaoke.',
                    'price' => 26000,
                    'is_free' => false,
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Tambahan Waktu (30 Menit)',
                    'category_label' => 'Tambahan',
                    'description' => 'Perpanjangan sesi karaoke setengah jam untuk semua tipe ruangan.',
                    'price' => 25000,
                    'is_free' => false,
                ],
            ];
        }

        if (str_contains($type, 'biliar')) {
            return [
                // GRATIS
                [
                    'name' => 'Main Biliar 1 Jam (Reguler)',
                    'category_label' => 'Meja Biliar',
                    'description' => 'Sesi bermain biliar 1 jam meja standar tournament pada jam promo.',
                    'price' => 40000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/biliar-fun.jpg',
                ],
                [
                    'name' => 'Es Teh Manis Player Drink',
                    'category_label' => 'Minuman',
                    'description' => 'Minuman dingin penyegar gratis untuk member GRATOZ di lokasi.',
                    'price' => 12000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Main Biliar 2 Jam (Paket Santai)',
                    'category_label' => 'Meja Biliar',
                    'description' => 'Paket main biliar 2 jam penuh untuk 2–4 pemain.',
                    'price' => 70000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/biliar-fun.jpg',
                ],
                [
                    'name' => 'VIP Private Table (2 Jam)',
                    'category_label' => 'Meja Biliar',
                    'description' => 'Area meja privat lengkap sofa nyaman dan kain laken turnamen.',
                    'price' => 125000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/biliar-fun.jpg',
                ],
                [
                    'name' => 'Paket Sparring Malam (3 Jam)',
                    'category_label' => 'Paket',
                    'description' => '3 jam meja reguler + 2 Es Kopi Susu + 1 Dimsum Mix.',
                    'price' => 145000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/biliar-fun.jpg',
                ],
                [
                    'name' => 'Sewa Stick Carbon Pro (Per Sesi)',
                    'category_label' => 'Tambahan',
                    'description' => 'Stick biliar presisi tinggi lengkap kapur premium.',
                    'price' => 25000,
                    'is_free' => false,
                ],
                [
                    'name' => 'Es Kopi Susu Arena',
                    'category_label' => 'Minuman',
                    'description' => 'Minuman dingin penyegar saat bermain.',
                    'price' => 20000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Iced Matcha Energy',
                    'category_label' => 'Minuman',
                    'description' => 'Matcha dingin creamy untuk jaga fokus sepanjang pertandingan.',
                    'price' => 24000,
                    'is_free' => false,
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Dimsum Mix 4 pcs',
                    'category_label' => 'Snack',
                    'description' => 'Camilan praktis teman bermain bersama teman.',
                    'price' => 18000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Nasi Ayam Geprek Arena',
                    'category_label' => 'Makanan',
                    'description' => 'Menu makan berat lezat diantar ke lounge biliar.',
                    'price' => 25000,
                    'is_free' => false,
                    'image_url' => '/images/ayam-geprek.jpg',
                ],
                [
                    'name' => 'Mie Ayam Malam',
                    'category_label' => 'Makanan',
                    'description' => 'Semangkuk mie ayam hangat pengganjal lapar.',
                    'price' => 22000,
                    'is_free' => false,
                    'image_url' => '/images/mie-ayam.jpg',
                ],
            ];
        }

        if (str_contains($type, 'wahana')) {
            return [
                // GRATIS
                [
                    'name' => 'Tiket Masuk Reguler (1 Orang)',
                    'category_label' => 'Tiket Masuk',
                    'description' => 'Akses masuk area wahana utama untuk 1 pengunjung.',
                    'price' => 35000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Es Teh Jumbo Segar (Promo)',
                    'category_label' => 'Minuman',
                    'description' => 'Bonus pelepas dahaga gratis untuk pengunjung pemegang voucher.',
                    'price' => 12000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Tiket All-Access Wahana',
                    'category_label' => 'Tiket Masuk',
                    'description' => 'Akses tak terbatas ke seluruh wahana sepanjang hari.',
                    'price' => 85000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Tiket Fast Track Priority',
                    'category_label' => 'Tiket Masuk',
                    'description' => 'Masuk jalur cepat semua wahana unggulan tanpa antre panjang.',
                    'price' => 130000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Paket Berdua (2 Tiket + Snack)',
                    'category_label' => 'Paket',
                    'description' => '2 tiket reguler, 1 dimsum box, dan 2 es teh segar.',
                    'price' => 115000,
                    'is_free' => false,
                    'badge_text' => 'Hemat',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Paket Keluarga (4 Orang)',
                    'category_label' => 'Paket',
                    'description' => 'Tiket masuk hemat untuk 4 anggota keluarga.',
                    'price' => 290000,
                    'is_free' => false,
                    'badge_text' => 'Best Value',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Es Teh Jumbo Segar',
                    'category_label' => 'Minuman',
                    'description' => 'Es teh manis ukuran besar pelepas dahaga.',
                    'price' => 12000,
                    'is_free' => false,
                    'image_url' => '/images/es-teh-manis.jpg',
                ],
                [
                    'name' => 'Es Kopi Susu Park',
                    'category_label' => 'Minuman',
                    'description' => 'Kopi susu dingin creamy penambah semangat berkeliling.',
                    'price' => 20000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Dimsum Box (6 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Camilan praktis hangat di area foodcourt wahana.',
                    'price' => 25000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Sewa Loker Penyimpanan',
                    'category_label' => 'Tambahan',
                    'description' => 'Akses loker aman seharian untuk menyimpan tas dan barang bawaan.',
                    'price' => 15000,
                    'is_free' => false,
                ],
            ];
        }

        if (str_contains($type, 'spa') || str_contains($type, 'relaksasi')) {
            return [
                // GRATIS
                [
                    'name' => 'Sesi Relaksasi Bahu & Leher (20 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Pijat ringan relaksasi area bahu dan leher di lounge tenang.',
                    'price' => 65000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Warm Herbal Welcome Tea',
                    'category_label' => 'Minuman',
                    'description' => 'Minuman teh hangat penyambut gratis untuk member GRATOZ.',
                    'price' => 18000,
                    'is_free' => true,
                    'badge_text' => 'GRATIS GRATOZ',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                // BERBAYAR
                [
                    'name' => 'Full Body Aromatherapy Massage (60 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Perawatan pijat tubuh menyeluruh dengan minyak esensial alami.',
                    'price' => 165000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Hot Stone Deep Relax (90 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Terapi batu hangat untuk meredakan ketegangan otot mendalam.',
                    'price' => 245000,
                    'is_free' => false,
                    'badge_text' => 'Signature',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Foot Reflexology (45 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Refleksi telapak kaki untuk melancarkan peredaran darah.',
                    'price' => 95000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Traditional Body Scrub / Lulur',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Eksfoliasi lembut kulit menggunakan rempah alami pilihan.',
                    'price' => 140000,
                    'is_free' => false,
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Head, Neck & Scalp Therapy (30 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Terapi pijat kepala untuk membantu meredakan stres & migrain.',
                    'price' => 80000,
                    'is_free' => false,
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Paket Couple Serenity (90 Menit)',
                    'category_label' => 'Paket',
                    'description' => 'Ruang privat berdua, pijat aromaterapi, scrub, dan 2 teh herbal.',
                    'price' => 420000,
                    'is_free' => false,
                    'badge_text' => 'Best Value',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Warm Matcha Herbal Tea',
                    'category_label' => 'Minuman',
                    'description' => 'Teh hijau hangat menenangkan setelah sesi relaksasi.',
                    'price' => 22000,
                    'is_free' => false,
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Upgrade Essential Oil Blend',
                    'category_label' => 'Tambahan',
                    'description' => 'Pilihan minyak esensial premium lavender, eucalyptus, atau serai.',
                    'price' => 25000,
                    'is_free' => false,
                ],
            ];
        }

        // Default Restoran / kuliner
        return [
            // GRATIS
            [
                'name' => 'Mie Ayam / Ayam Geprek Spesial',
                'category_label' => 'Makanan',
                'description' => 'Menu andalan porsi lengkap gratis khusus pemegang voucher aktif.',
                'price' => 18000,
                'is_free' => true,
                'badge_text' => 'GRATIS GRATOZ',
                'image_url' => '/images/mie-ayam.jpg',
            ],
            [
                'name' => 'Es Teh Manis Segar',
                'category_label' => 'Minuman',
                'description' => 'Minuman teh manis dingin ukuran reguler.',
                'price' => 10000,
                'is_free' => true,
                'badge_text' => 'GRATIS GRATOZ',
                'image_url' => '/images/es-teh-manis.jpg',
            ],
            [
                'name' => 'Dimsum Tester Hangat (2 pcs)',
                'category_label' => 'Snack',
                'description' => 'Camilan pembuka gratis selama kuota harian GRATOZ masih tersedia.',
                'price' => 10000,
                'is_free' => true,
                'badge_text' => 'GRATIS GRATOZ',
                'image_url' => '/images/dimsum-sore.jpg',
            ],
            // BERBAYAR
            [
                'name' => 'Nasi Ayam Geprek Sambal Bawang',
                'category_label' => 'Makanan',
                'description' => 'Ayam goreng tepung gurih digeprek sambal bawang pedas segar.',
                'price' => 22000,
                'is_free' => false,
                'badge_text' => 'Terlaris',
                'image_url' => '/images/ayam-geprek.jpg',
            ],
            [
                'name' => 'Mie Ayam Jamur Pangsit',
                'category_label' => 'Makanan',
                'description' => 'Mie lembut bertopping ayam jamur gurih lengkap pangsit goreng renyah.',
                'price' => 24000,
                'is_free' => false,
                'badge_text' => 'Favorit',
                'image_url' => '/images/mie-ayam.jpg',
            ],
            [
                'name' => 'Paket Ayam Geprek Keju + Es Teh',
                'category_label' => 'Paket',
                'description' => 'Ayam geprek mozzarella leleh, nasi pulen hangat, dan es teh manis.',
                'price' => 30000,
                'is_free' => false,
                'badge_text' => 'Hemat',
                'image_url' => '/images/ayam-geprek.jpg',
            ],
            [
                'name' => 'Paket Keluarga (4 Porsi Komplit)',
                'category_label' => 'Paket',
                'description' => '4 porsi menu utama, 1 piring dimsum sharing, dan 4 gelas es teh.',
                'price' => 95000,
                'is_free' => false,
                'badge_text' => 'Best Value',
                'image_url' => '/images/member-promo-food.jpg',
            ],
            [
                'name' => 'Dimsum Ayam Kukus (4 pcs)',
                'category_label' => 'Snack',
                'description' => 'Dimsum lembut hangat dengan saus cocol manis pedas.',
                'price' => 17000,
                'is_free' => false,
                'image_url' => '/images/dimsum-sore.jpg',
            ],
            [
                'name' => 'Dimsum Platter Sharing (8 pcs)',
                'category_label' => 'Snack',
                'description' => 'Porsi besar dimsum kukus campur untuk dinikmati beramai-ramai.',
                'price' => 32000,
                'is_free' => false,
                'image_url' => '/images/dimsum-sore.jpg',
            ],
            [
                'name' => 'Es Kopi Susu Gula Aren',
                'category_label' => 'Minuman',
                'description' => 'Kopi susu dingin creamy racikan gerai.',
                'price' => 19000,
                'is_free' => false,
                'image_url' => '/images/kopi-susu.jpg',
            ],
            [
                'name' => 'Iced Matcha Latte',
                'category_label' => 'Minuman',
                'description' => 'Minuman matcha Jepang dingin dengan susu segar lembut.',
                'price' => 23000,
                'is_free' => false,
                'image_url' => '/images/matcha-latte.jpg',
            ],
            [
                'name' => 'Es Teh Lemon Segar',
                'category_label' => 'Minuman',
                'description' => 'Perpaduan teh dingin aromatik dan perasan lemon asli.',
                'price' => 13000,
                'is_free' => false,
                'image_url' => '/images/es-teh-manis.jpg',
            ],
            [
                'name' => 'Nasi Putih Hangat',
                'category_label' => 'Tambahan',
                'description' => 'Tambahan 1 porsi nasi putih pulen hangat.',
                'price' => 6000,
                'is_free' => false,
            ],
        ];
    }
}
