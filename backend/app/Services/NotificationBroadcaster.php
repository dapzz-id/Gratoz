<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Offer;
use App\Models\User;

class NotificationBroadcaster
{
    /**
     * Broadcast a real notification to active members when a free offer goes live.
     */
    public static function notifyNewFreeOffer(Offer $offer): int
    {
        if ($offer->status !== 'active') {
            return 0;
        }

        $offer->loadMissing(['partner:id,name', 'category:id,slug,name']);

        $isFree = ! $offer->requires_purchase || in_array($offer->benefit_type, ['free_product', 'free_service'], true);
        if (! $isFree) {
            return 0;
        }

        $catSlug = strtolower((string) ($offer->category?->slug ?? ''));
        $isFood = $catSlug === 'food';
        $prefix = $isFood ? 'Menu Gratis Baru' : 'Promo Gratis Baru';
        $partnerName = $offer->partner?->name ?? 'Mitra GRATOZ';
        $benefitLabel = trim((string) ($offer->benefit_label ?: 'Manfaat gratis'));
        $quota = (int) $offer->quota_remaining;

        $title = "{$prefix}: {$offer->title}";
        $body = "Gratis! {$benefitLabel} di {$partnerName}"
            . ($quota > 0 ? " (sisa {$quota} kuota)." : '.')
            . ' Klaim voucher sekarang sebelum kehabisan!';

        $payload = [
            'kind' => 'new_free_offer',
            'offer_id' => $offer->id,
            'offer_slug' => $offer->slug,
            'category_slug' => $catSlug,
            'partner_name' => $partnerName,
            'benefit_label' => $benefitLabel,
            'quota_remaining' => $quota,
        ];

        $memberIds = User::where('role', 'member')
            ->where('account_status', 'active')
            ->pluck('id');

        if ($memberIds->isEmpty()) {
            return 0;
        }

        $alreadyNotifiedIds = AppNotification::where('type', 'promo')
            ->whereIn('user_id', $memberIds)
            ->whereJsonContains('data->kind', 'new_free_offer')
            ->whereJsonContains('data->offer_id', $offer->id)
            ->pluck('user_id')
            ->all();

        $now = now();
        $rows = [];
        foreach ($memberIds as $uid) {
            if (in_array($uid, $alreadyNotifiedIds, true)) {
                continue;
            }
            $rows[] = [
                'user_id' => $uid,
                'type' => 'promo',
                'title' => $title,
                'body' => $body,
                'data' => json_encode($payload, JSON_UNESCAPED_UNICODE),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if ($rows !== []) {
            AppNotification::insert($rows);
        }

        return count($rows);
    }

    /**
     * Broadcast an app update announcement (with changelog highlights) to active users.
     *
     * @param  array<int, string>  $highlights
     */
    public static function notifyAppUpdate(
        string $version,
        string $title,
        string $summary,
        array $highlights,
        ?string $actionLabel = null,
        ?string $actionPath = null,
        bool $allActiveUsers = true
    ): int {
        $query = User::where('account_status', 'active');
        if (! $allActiveUsers) {
            $query->where('role', 'member');
        }
        $userIds = $query->pluck('id');

        if ($userIds->isEmpty()) {
            return 0;
        }

        $alreadyNotifiedIds = AppNotification::where('type', 'system')
            ->whereIn('user_id', $userIds)
            ->whereJsonContains('data->kind', 'app_update')
            ->whereJsonContains('data->version', $version)
            ->pluck('user_id')
            ->all();

        $payload = [
            'kind' => 'app_update',
            'version' => $version,
            'released_at' => now()->toDateString(),
            'highlights' => array_values(array_filter(array_map('trim', $highlights))),
            'action_label' => $actionLabel,
            'action_path' => $actionPath,
        ];

        $now = now();
        $rows = [];
        foreach ($userIds as $uid) {
            if (in_array($uid, $alreadyNotifiedIds, true)) {
                continue;
            }
            $rows[] = [
                'user_id' => $uid,
                'type' => 'system',
                'title' => $title,
                'body' => $summary,
                'data' => json_encode($payload, JSON_UNESCAPED_UNICODE),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if ($rows !== []) {
            AppNotification::insert($rows);
        }

        return count($rows);
    }
}
