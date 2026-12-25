<?php

namespace Database\Seeders;

use App\Models\Partner;
use App\Models\PartnerMenuItem;
use Illuminate\Database\Seeder;

class PartnerMenuItemSeeder extends Seeder
{
    public function run(): void
    {
        $partners = Partner::with('offers')->get();

        foreach ($partners as $partner) {
            if (PartnerMenuItem::where('partner_id', $partner->id)->exists()) {
                continue;
            }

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
                    'name' => 'Paket Ayam Geprek Keju',
                    'category_label' => 'Paket',
                    'description' => 'Ayam geprek renyah disiram keju mozzarella leleh, lengkap nasi dan es teh.',
                    'price' => 28000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/ayam-geprek.jpg',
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
                    'name' => 'Dimsum Ayam Udang (4 pcs)',
                    'category_label' => 'Snack',
                    'description' => 'Dimsum kukus lembut isi ayam dan udang dengan saus sambal manis.',
                    'price' => 16000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
                [
                    'name' => 'Es Kopi Susu Gula Aren',
                    'category_label' => 'Minuman',
                    'description' => 'Espresso arabika lembut berpadu susu segar dan gula aren asli.',
                    'price' => 18000,
                    'is_free' => false,
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Tahu & Tempe Crispy',
                    'category_label' => 'Snack',
                    'description' => 'Porsi camilan tahu dan tempe goreng renyah disajikan dengan sambal kecap.',
                    'price' => 10000,
                    'is_free' => false,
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

        $type = strtolower((string) $partner->business_type);

        if (str_contains($type, 'kafe')) {
            return [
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
                    'image_url' => '/images/kopi-susu.jpg',
                ],
                [
                    'name' => 'Platter Dimsum Hangat',
                    'category_label' => 'Snack',
                    'description' => 'Sajian 6 potong dimsum kukus hangat untuk teman ngopi.',
                    'price' => 24000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
            ];
        }

        if (str_contains($type, 'minuman')) {
            return [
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
                    'name' => 'Iced Matcha Cream Latte',
                    'category_label' => 'Minuman',
                    'description' => 'Matcha premium dengan lapisan cream lembut di atasnya.',
                    'price' => 24000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/matcha-latte.jpg',
                ],
                [
                    'name' => 'Kopi Susu Signature',
                    'category_label' => 'Minuman',
                    'description' => 'Kopi susu dingin siap dinikmati kapan saja.',
                    'price' => 19000,
                    'is_free' => false,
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
            ];
        }

        if (str_contains($type, 'karaoke')) {
            return [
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
                    'name' => 'Medium Room (1 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Kapasitas hingga 8 orang lengkap audio surround & layar lebar.',
                    'price' => 75000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/karaoke-fun.jpg',
                ],
                [
                    'name' => 'VIP Lounge Room (2 Jam)',
                    'category_label' => 'Room Karaoke',
                    'description' => 'Ruang privat luas kapasitas 15 orang dengan pencahayaan atmosfer.',
                    'price' => 190000,
                    'is_free' => false,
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
            ];
        }

        if (str_contains($type, 'biliar')) {
            return [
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
                    'name' => 'Main Biliar 2 Jam (Paket Santai)',
                    'category_label' => 'Meja Biliar',
                    'description' => 'Paket main biliar 2 jam penuh untuk 2–4 pemain.',
                    'price' => 70000,
                    'is_free' => false,
                    'badge_text' => 'Favorit',
                    'image_url' => '/images/biliar-fun.jpg',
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
                    'name' => 'Dimsum Mix 4 pcs',
                    'category_label' => 'Snack',
                    'description' => 'Camilan praktis teman bermain bersama teman.',
                    'price' => 18000,
                    'is_free' => false,
                    'image_url' => '/images/dimsum-sore.jpg',
                ],
            ];
        }

        if (str_contains($type, 'wahana')) {
            return [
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
                    'name' => 'Tiket All-Access Wahana',
                    'category_label' => 'Tiket Masuk',
                    'description' => 'Akses tak terbatas ke seluruh wahana sepanjang hari.',
                    'price' => 85000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/wahana-fun.jpg',
                ],
                [
                    'name' => 'Paket Keluarga (4 Orang)',
                    'category_label' => 'Paket',
                    'description' => 'Tiket masuk hemat untuk 4 anggota keluarga.',
                    'price' => 290000,
                    'is_free' => false,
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
            ];
        }

        if (str_contains($type, 'spa') || str_contains($type, 'relaksasi')) {
            return [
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
                    'name' => 'Full Body Aromatherapy Massage (60 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Perawatan pijat tubuh menyeluruh dengan minyak esensial alami.',
                    'price' => 165000,
                    'is_free' => false,
                    'badge_text' => 'Terlaris',
                    'image_url' => '/images/spa-lounge.jpg',
                ],
                [
                    'name' => 'Foot Reflexology (45 Menit)',
                    'category_label' => 'Layanan Spa',
                    'description' => 'Refleksi telapak kaki untuk melancarkan peredaran darah.',
                    'price' => 95000,
                    'is_free' => false,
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
            ];
        }

        // Default Restoran / kuliner
        return [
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
                'name' => 'Nasi Ayam Geprek Sambal Bawang',
                'category_label' => 'Makanan',
                'description' => 'Ayam goreng tepung gurih digeprek sambal bawang pedas segar.',
                'price' => 22000,
                'is_free' => false,
                'badge_text' => 'Terlaris',
                'image_url' => '/images/ayam-geprek.jpg',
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
                'name' => 'Es Kopi Susu Gula Aren',
                'category_label' => 'Minuman',
                'description' => 'Kopi susu dingin creamy racikan gerai.',
                'price' => 19000,
                'is_free' => false,
                'image_url' => '/images/kopi-susu.jpg',
            ],
        ];
    }
}
