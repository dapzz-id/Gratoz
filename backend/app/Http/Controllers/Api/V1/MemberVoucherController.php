<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\Favorite;
use App\Models\Offer;
use App\Models\Review;
use App\Models\SupportTicket;
use App\Models\Voucher;
use App\Services\AuditLogger;
use App\Services\ClaimPolicyService;
use App\Services\PlayIntegrityService;
use App\Support\AntiFraud;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MemberVoucherController extends Controller
{
    public function __construct(
        private readonly ClaimPolicyService $claimPolicyService,
        private readonly PlayIntegrityService $playIntegrity,
    ) {
    }

    public function claim(Request $request, Offer $offer): JsonResponse
    {
        if ($this->playIntegrity->isEnabled() && ($request->input('client_platform') === 'android' || $request->filled('play_integrity_token'))) {
            $this->playIntegrity->verify(
                $request->input('play_integrity_token'),
                $request->input('play_integrity_nonce'),
                $request->ip(),
                true
            );
        }

        $validated = $request->validate([
            'branch_id' => ['nullable', 'integer', 'exists:partner_branches,id'],
            'reservation_date' => ['nullable', 'date', 'after_or_equal:'.now('Asia/Jakarta')->toDateString()],
            'reservation_slot' => ['nullable', 'string', 'max:60'],
            'party_size' => ['nullable', 'integer', 'min:1', 'max:10'],
            'confirmed_fee' => ['nullable', 'integer', 'min:0'],
        ]);

        $validated['claimed_device_hash'] = AntiFraud::hashDeviceId($request->header('X-Gratoz-Device-Id'));
        $validated['claimed_ip'] = mb_substr((string) ($request->ip() ?? ''), 0, 45) ?: null;

        $voucher = $this->claimPolicyService->claim($request->user(), $offer, $validated);

        return response()->json([
            'message' => $voucher->status === 'pending'
                ? 'Permintaan reservasi berhasil dikirim dan menunggu konfirmasi mitra.'
                : 'Voucher berhasil diklaim! Tunjukkan kode atau QR ke kasir mitra.',
            'voucher' => $voucher,
        ], 201);
    }

    public function index(Request $request): JsonResponse
    {
        Voucher::expireOverdue(fn ($q) => $q->where('user_id', $request->user()->id));

        $tab = $request->query('tab', 'active');
        $query = Voucher::with([
            'offer:id,category_id,partner_id,title,slug,benefit_label,badge_text,image_url,requires_purchase,duration_minutes,terms',
            'offer.category:id,slug,name,accent_color',
            'partner:id,name,slug,business_type,rating,phone',
            'branch:id,partner_id,name,branch_code,address,city,distance_km,operating_hours,latitude,longitude',
            'review:id,voucher_id,rating,comment',
        ])->where('user_id', $request->user()->id);

        if ($tab === 'active') {
            $query->whereIn('status', ['pending', 'active']);
        } elseif ($tab === 'history') {
            $query->whereIn('status', ['used', 'expired', 'cancelled', 'no_show']);
        }

        $vouchers = $query->latest('claimed_at')->get();

        // Single grouped aggregate query instead of 3 separate COUNT(*) scans
        $statusCounts = Voucher::where('user_id', $request->user()->id)
            ->selectRaw('status, COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status');

        $activeCount = (int) ($statusCounts['pending'] ?? 0) + (int) ($statusCounts['active'] ?? 0);
        $usedCount = (int) ($statusCounts['used'] ?? 0);
        $historyCount = $usedCount
            + (int) ($statusCounts['expired'] ?? 0)
            + (int) ($statusCounts['cancelled'] ?? 0)
            + (int) ($statusCounts['no_show'] ?? 0);

        return response()->json([
            'vouchers' => $vouchers,
            'counts' => [
                'active' => $activeCount,
                'used' => $usedCount,
                'history' => $historyCount,
            ],
        ]);
    }

    public function show(Request $request, Voucher $voucher): JsonResponse
    {
        if ($voucher->user_id !== $request->user()->id && $request->user()->role !== 'admin') {
            abort(404, 'Voucher tidak ditemukan.');
        }

        Voucher::expireOverdue(fn ($q) => $q->whereKey($voucher->id));

        return response()->json([
            'voucher' => $voucher->refresh()->load([
                'offer.category',
                'partner',
                'branch',
                'review',
            ]),
        ]);
    }

    /**
     * The QR is static for the voucher's lifetime. Kept for older app versions, whose
     * 5-minute countdown calls this endpoint.
     */
    public function refreshQr(Request $request, Voucher $voucher): JsonResponse
    {
        if ($voucher->user_id !== $request->user()->id) {
            abort(404, 'Voucher tidak ditemukan.');
        }

        Voucher::expireOverdue(fn ($q) => $q->whereKey($voucher->id));
        $voucher->refresh();

        if (! in_array($voucher->status, ['active', 'pending'], true)) {
            throw ValidationException::withMessages([
                'voucher' => ['QR hanya tersedia untuk voucher berstatus aktif atau pending.'],
            ]);
        }

        $voucher->update(['qr_expires_at' => $voucher->expires_at]);

        return response()->json([
            'message' => 'QR berlaku sampai voucher dipakai atau kedaluwarsa.',
            'qr_token' => $voucher->qr_token,
            'qr_expires_at' => $voucher->qr_expires_at,
        ]);
    }

    public function cancel(Request $request, Voucher $voucher): JsonResponse
    {
        if ($voucher->user_id !== $request->user()->id) {
            abort(404, 'Voucher tidak ditemukan.');
        }

        if (! in_array($voucher->status, ['pending', 'active'], true)) {
            throw ValidationException::withMessages([
                'voucher' => ['Hanya voucher aktif atau menunggu konfirmasi yang dapat dibatalkan.'],
            ]);
        }

        $validated = $request->validate([
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        DB::transaction(function () use ($voucher, $validated, $request) {
            // Canonical lock order: Offer -> Voucher (prevents double-refund & deadlocks)
            $offer = Offer::lockForUpdate()->find($voucher->offer_id);
            $lockedVoucher = Voucher::lockForUpdate()->findOrFail($voucher->id);

            if (! in_array($lockedVoucher->status, ['pending', 'active'], true)) {
                throw ValidationException::withMessages([
                    'voucher' => ['Voucher ini sudah tidak dapat dibatalkan karena status telah berubah.'],
                ]);
            }

            $oldStatus = $lockedVoucher->status;
            $lockedVoucher->update([
                'status' => 'cancelled',
                'cancellation_reason' => $validated['reason'] ?? 'Dibatalkan oleh member.',
            ]);

            if ($offer) {
                $offer->quota_remaining = min($offer->quota_total, $offer->quota_remaining + 1);
                if ($lockedVoucher->customer_segment === 'new_customer' && $offer->claimed_new_count > 0) {
                    $offer->claimed_new_count -= 1;
                } elseif ($lockedVoucher->customer_segment === 'returning_customer' && $offer->claimed_returning_count > 0) {
                    $offer->claimed_returning_count -= 1;
                }
                if ($offer->status === 'fully_claimed' && $offer->quota_remaining > 0) {
                    $offer->status = 'active';
                }
                $offer->save();
            }

            AuditLogger::log(
                $request->user()->id,
                'voucher',
                $lockedVoucher->id,
                'voucher_cancelled',
                $oldStatus,
                'cancelled',
                $validated['reason'] ?? 'Pembatalan mandiri oleh member'
            );
        }, 3);

        return response()->json([
            'message' => 'Voucher berhasil dibatalkan. Biaya klaim tidak dikembalikan.',
            'voucher' => $voucher->fresh(['offer.category', 'partner', 'branch']),
        ]);
    }

    public function review(Request $request, Voucher $voucher): JsonResponse
    {
        if ($voucher->user_id !== $request->user()->id) {
            abort(404, 'Voucher tidak ditemukan.');
        }

        if ($voucher->status !== 'used') {
            throw ValidationException::withMessages([
                'voucher' => ['Penilaian hanya dapat diberikan setelah manfaat voucher digunakan.'],
            ]);
        }

        if ($voucher->review()->exists()) {
            throw ValidationException::withMessages([
                'voucher' => ['Anda sudah memberikan penilaian untuk transaksi ini.'],
            ]);
        }

        $validated = $request->validate([
            'rating' => ['required', 'integer', 'min:1', 'max:5'],
            'comment' => ['nullable', 'string', 'max:500'],
        ]);

        $review = DB::transaction(function () use ($voucher, $validated, $request) {
            $lockedVoucher = Voucher::lockForUpdate()->findOrFail($voucher->id);
            if ($lockedVoucher->status !== 'used') {
                throw ValidationException::withMessages([
                    'voucher' => ['Penilaian hanya dapat diberikan setelah manfaat voucher digunakan.'],
                ]);
            }

            if (Review::where('voucher_id', $lockedVoucher->id)->exists()) {
                throw ValidationException::withMessages([
                    'voucher' => ['Anda sudah memberikan penilaian untuk transaksi ini.'],
                ]);
            }

            $created = Review::create([
                'voucher_id' => $lockedVoucher->id,
                'user_id' => $request->user()->id,
                'partner_id' => $lockedVoucher->partner_id,
                'offer_id' => $lockedVoucher->offer_id,
                'rating' => $validated['rating'],
                'comment' => $validated['comment'] ?? null,
            ]);

            $partner = \App\Models\Partner::lockForUpdate()->find($lockedVoucher->partner_id);
            if ($partner) {
                $newCount = $partner->review_count + 1;
                $newAvg = round((($partner->rating * $partner->review_count) + $validated['rating']) / max(1, $newCount), 2);
                $partner->update([
                    'review_count' => $newCount,
                    'rating' => $newAvg,
                ]);
            }

            return $created;
        }, 3);

        return response()->json([
            'message' => 'Terima kasih atas ulasan Anda!',
            'review' => $review,
        ], 201);
    }

    public function favorites(Request $request): JsonResponse
    {
        $offers = Offer::with([
            'category:id,slug,name,accent_color,status',
            'partner:id,name,slug,business_type,rating,review_count,logo_url',
            'branches:id,partner_id,name,city,district,distance_km,address',
        ])
            ->whereIn('id', Favorite::where('user_id', $request->user()->id)->pluck('offer_id'))
            ->get()
            ->map(function (Offer $offer) {
                $arr = $offer->toArray();
                $arr['is_favorited'] = true;
                $arr['primary_branch'] = $offer->branches->first();

                return $arr;
            });

        return response()->json([
            'favorites' => $offers,
        ]);
    }

    public function toggleFavorite(Request $request, Offer $offer): JsonResponse
    {
        $existing = Favorite::where('user_id', $request->user()->id)
            ->where('offer_id', $offer->id)
            ->first();

        if ($existing) {
            $existing->delete();

            return response()->json([
                'is_favorited' => false,
                'message' => 'Dihapus dari favorit.',
            ]);
        }

        Favorite::create([
            'user_id' => $request->user()->id,
            'offer_id' => $offer->id,
        ]);

        return response()->json([
            'is_favorited' => true,
            'message' => 'Ditambahkan ke favorit.',
        ]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $type = $request->query('type');
        $query = AppNotification::where('user_id', $request->user()->id)
            ->orderByDesc('created_at')
            ->orderByDesc('id');
        if ($type && $type !== 'all') {
            $query->where('type', $type);
        }

        $notifications = $query->get();

        // Backfill UUIDv7 voucher_uid on historical notifications that only stored numeric voucher_id
        $missingVoucherIds = $notifications
            ->filter(fn (AppNotification $n) => empty($n->data['voucher_uid']) && ! empty($n->data['voucher_id']))
            ->map(fn (AppNotification $n) => (int) $n->data['voucher_id'])
            ->filter(fn (int $id) => $id > 0)
            ->unique()
            ->values();

        if ($missingVoucherIds->isNotEmpty()) {
            $uidMap = Voucher::whereIn('id', $missingVoucherIds)
                ->where('user_id', $request->user()->id)
                ->pluck('uid', 'id');

            $notifications->transform(function (AppNotification $n) use ($uidMap) {
                $vid = isset($n->data['voucher_id']) ? (int) $n->data['voucher_id'] : 0;
                if ($vid > 0 && empty($n->data['voucher_uid']) && isset($uidMap[$vid])) {
                    $data = $n->data;
                    $data['voucher_uid'] = $uidMap[$vid];
                    $n->data = $data;
                }

                return $n;
            });
        }

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => AppNotification::where('user_id', $request->user()->id)->whereNull('read_at')->count(),
        ]);
    }

    public function markNotificationRead(Request $request, AppNotification $notification): JsonResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            abort(403);
        }

        if (! $notification->read_at) {
            $notification->update(['read_at' => now()]);
        }

        return response()->json(['notification' => $notification]);
    }

    public function markAllNotificationsRead(Request $request): JsonResponse
    {
        AppNotification::where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['message' => 'Semua notifikasi ditandai sudah dibaca.']);
    }

    public function destroyNotification(Request $request, AppNotification $notification): JsonResponse
    {
        if ($notification->user_id !== $request->user()->id) {
            abort(404, 'Notifikasi tidak ditemukan.');
        }

        $notification->delete();

        return response()->json([
            'message' => 'Notifikasi dihapus.',
        ]);
    }

    public function restoreNotification(Request $request, string $notificationKey): JsonResponse
    {
        $notification = AppNotification::withTrashed()
            ->where(\Illuminate\Support\Str::isUuid($notificationKey) ? 'uid' : 'id', $notificationKey)
            ->first();

        if (! $notification || $notification->user_id !== $request->user()->id) {
            abort(404, 'Notifikasi tidak ditemukan.');
        }

        if ($notification->trashed()) {
            $notification->restore();
        }

        return response()->json([
            'message' => 'Notifikasi dipulihkan.',
            'notification' => $notification->fresh(),
        ]);
    }

    public function tickets(Request $request): JsonResponse
    {
        $tickets = SupportTicket::with(['partner:id,name', 'voucher:id,voucher_code'])
            ->where('user_id', $request->user()->id)
            ->latest()
            ->get();

        return response()->json(['tickets' => $tickets]);
    }

    public function createTicket(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'partner_id' => ['nullable', 'integer', 'exists:partners,id'],
            'voucher_id' => ['nullable', 'integer', 'exists:vouchers,id'],
            'category' => ['nullable', 'string', 'max:60'],
            'subject' => ['required', 'string', 'max:150'],
            'message' => ['required', 'string', 'max:1000'],
        ]);

        if (! empty($validated['voucher_id'])) {
            $ownsVoucher = Voucher::where('id', (int) $validated['voucher_id'])
                ->where('user_id', $request->user()->id)
                ->exists();
            if (! $ownsVoucher) {
                abort(403, 'Voucher yang dipilih bukan milik akun Anda.');
            }
        }

        $ticket = SupportTicket::create([
            'user_id' => $request->user()->id,
            'partner_id' => $validated['partner_id'] ?? null,
            'voucher_id' => $validated['voucher_id'] ?? null,
            'category' => $validated['category'] ?? 'general',
            'subject' => $validated['subject'],
            'message' => $validated['message'],
            'status' => 'open',
        ]);

        return response()->json([
            'message' => 'Laporan/pertanyaan Anda telah dikirim ke tim GRATOZ.',
            'ticket' => $ticket,
        ], 201);
    }
}
