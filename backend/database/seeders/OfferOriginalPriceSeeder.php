<?php

namespace Database\Seeders;

use App\Models\Offer;
use Illuminate\Database\Seeder;

class OfferOriginalPriceSeeder extends Seeder
{
    public function run(): void
    {
        $offers = Offer::with('category:id,slug')
            ->where(function ($q) {
                $q->where('original_price', 0)->orWhereNull('original_price');
            })
            ->get();

        foreach ($offers as $offer) {
            $price = $this->resolveOriginalPrice($offer);
            if ($price > 0) {
                $offer->update(['original_price' => $price]);
            }
        }
    }

    private function resolveOriginalPrice(Offer $offer): int
    {
        $text = mb_strtolower("{$offer->slug} {$offer->title} {$offer->subcategory} {$offer->benefit_label}");
        $isFun = $offer->category?->slug === 'fun';

        if ($isFun) {
            if (str_contains($text, 'spa') || str_contains($text, 'relaksasi') || str_contains($text, 'pijat')) {
                return 65000;
            }
            if (str_contains($text, 'karaoke')) {
                return 45000;
            }
            if (str_contains($text, 'biliar') || str_contains($text, 'billiard')) {
                return 40000;
            }
            if (str_contains($text, 'wahana') || str_contains($text, 'tiket') || str_contains($text, 'splash') || str_contains($text, 'taman')) {
                return 35000;
            }
            return 45000;
        }

        // FOOD pricing estimates (matches PartnerMenuItemSeeder)
        if (str_contains($text, 'es teh') || str_contains($text, 'teh manis') || str_contains($text, 'teh lemon')) {
            return 10000;
        }
        if (str_contains($text, 'matcha')) {
            return 25000;
        }
        if (str_contains($text, 'kopi')) {
            return str_contains($text, 'beli 1 gratis 1') ? 24000 : 20000;
        }
        if (str_contains($text, 'dimsum')) {
            return 20000;
        }
        if (str_contains($text, 'geprek') || str_contains($text, 'ayam goreng') || str_contains($text, 'nasi ayam')) {
            return 18000;
        }
        if (str_contains($text, 'bakso') || str_contains($text, 'mie ayam') || str_contains($text, 'mie ')) {
            return 20000;
        }
        if (str_contains($text, 'paket')) {
            return 25000;
        }
        if (str_contains($text, 'minum') || str_contains($text, 'jus') || str_contains($text, 'teh')) {
            return 12000;
        }

        return 18000;
    }
}
