<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([
            GratozSeeder::class,
            OfferOriginalPriceSeeder::class,
            PartnerMenuItemSeeder::class,
            PartnerApplicationsDemoSeeder::class,
            NationalCitiesOffersSeeder::class,
        ]);
    }
}
