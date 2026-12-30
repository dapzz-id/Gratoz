<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Offer;
use App\Models\Partner;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class SeoController extends Controller
{
    public function sitemap(): Response
    {
        $frontendBase = rtrim((string) config('app.frontend_url', 'https://gratoz.com'), '/');
        if ($frontendBase === '') {
            $frontendBase = 'https://gratoz.com';
        }

        $cacheKey = 'seo:sitemap:xml:'.md5($frontendBase);
        $xml = Cache::remember($cacheKey, now()->addMinutes(30), function () use ($frontendBase) {
            return $this->buildSitemapXml($frontendBase);
        });

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=1800',
        ]);
    }

    private function buildSitemapXml(string $baseUrl): string
    {
        $today = now()->toAtomString();
        $urls = [
            ['loc' => $baseUrl.'/', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '1.0'],
            ['loc' => $baseUrl.'/categories', 'lastmod' => $today, 'changefreq' => 'daily', 'priority' => '0.9'],
            ['loc' => $baseUrl.'/help', 'lastmod' => $today, 'changefreq' => 'weekly', 'priority' => '0.6'],
            ['loc' => $baseUrl.'/terms', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.4'],
            ['loc' => $baseUrl.'/privacy', 'lastmod' => $today, 'changefreq' => 'monthly', 'priority' => '0.4'],
        ];

        $categories = Category::query()
            ->where('status', 'active')
            ->orderBy('sort_order')
            ->get(['slug', 'updated_at']);

        foreach ($categories as $category) {
            $urls[] = [
                'loc' => $baseUrl.'/category/'.rawurlencode((string) $category->slug),
                'lastmod' => $this->formatDate($category->updated_at, $today),
                'changefreq' => 'daily',
                'priority' => '0.9',
            ];
        }

        $offers = Offer::query()
            ->where('status', 'active')
            ->whereHas('category', fn ($q) => $q->where('status', 'active'))
            ->orderByDesc('updated_at')
            ->get(['slug', 'updated_at']);

        foreach ($offers as $offer) {
            if (! $offer->slug) {
                continue;
            }
            $urls[] = [
                'loc' => $baseUrl.'/offers/'.rawurlencode((string) $offer->slug),
                'lastmod' => $this->formatDate($offer->updated_at, $today),
                'changefreq' => 'daily',
                'priority' => '0.8',
            ];
        }

        $partners = Partner::query()
            ->where('status', 'active')
            ->orderByDesc('updated_at')
            ->get(['slug', 'updated_at']);

        foreach ($partners as $partner) {
            if (! $partner->slug) {
                continue;
            }
            $urls[] = [
                'loc' => $baseUrl.'/mitra/'.rawurlencode((string) $partner->slug),
                'lastmod' => $this->formatDate($partner->updated_at, $today),
                'changefreq' => 'weekly',
                'priority' => '0.7',
            ];
        }

        $lines = [
            '<?xml version="1.0" encoding="UTF-8"?>',
            '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ];

        foreach ($urls as $item) {
            $loc = htmlspecialchars($item['loc'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $lastmod = htmlspecialchars($item['lastmod'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $changefreq = htmlspecialchars($item['changefreq'], ENT_XML1 | ENT_QUOTES, 'UTF-8');
            $priority = htmlspecialchars($item['priority'], ENT_XML1 | ENT_QUOTES, 'UTF-8');

            $lines[] = '  <url>';
            $lines[] = "    <loc>{$loc}</loc>";
            $lines[] = "    <lastmod>{$lastmod}</lastmod>";
            $lines[] = "    <changefreq>{$changefreq}</changefreq>";
            $lines[] = "    <priority>{$priority}</priority>";
            $lines[] = '  </url>';
        }

        $lines[] = '</urlset>';

        return implode("\n", $lines)."\n";
    }

    private function formatDate(mixed $value, string $fallback): string
    {
        if ($value instanceof Carbon) {
            return $value->toAtomString();
        }
        if (is_string($value) && $value !== '') {
            try {
                return Carbon::parse($value)->toAtomString();
            } catch (\Throwable) {
                return $fallback;
            }
        }

        return $fallback;
    }
}
