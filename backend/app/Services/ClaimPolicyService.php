<?php

namespace App\Services;

use App\Models\AppNotification;
use App\Models\Offer;
use App\Models\User;
use App\Models\Voucher;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ClaimPolicyService
{
    public function __construct(private readonly WalletService $walletService)
    {
    }

    public function claimFee(): int
    {
        return max(0, (int) config('services.voucher.claim_fee', 1000));
    }

    /**
     * Determine whether user is a new_customer or returning_customer for a partner.
     */
    public function resolveCustomerSegment(User $user, int $partnerId): string
    {
        $hasRedeemedAtPartner = Voucher::where('user_id', $user->id)
            ->where('partner_id', $partnerId)
            ->where('status', 'used')
            ->exists();

        return $hasRedeemedAtPartner ? 'returning_customer' : 'new_customer';
    }

    /**
     * Evaluate eligibility for displaying on offer detail screen.
     */
    public function evaluateEligibility(?User $user, Offer $offer): array
    {
        $offer->loadMissing(['category', 'partner']);

        if (! $offer->category || $offer->category->status !== 'active') {
            return [
                'eligible' => false,
                'reason' => 'Kategori ini masih Segera Hadir dan belum dapat diklaim.',
                'customer_segment' => 'new_customer',
            ];
        }

        if ($offer->status !== 'active') {
            return [
                'eligible' => false,
                'reason' => 'Penawaran ini sedang tidak aktif atau kuota sudah habis.',
                'customer_segment' => 'new_customer',
            ];
        }

        if ($offer->quota_remaining <= 0) {
            return [
                'eligible' => false,
                'reason' => 'Kuota penawaran ini telah habis.',
                'customer_segment' => 'new_customer',
            ];
        }

        if ($offer->ends_at && $offer->ends_at->isPast()) {
            return [
                'eligible' => false,
                'reason' => 'Masa berlaku penawaran ini telah berakhir.',
                'customer_segment' => 'new_customer',
            ];
        }

        if (! $user) {
            return [
                'eligible' => true,
                'reason' => null,
                'customer_segment' => 'new_customer',
                'requires_login' => true,
            ];
        }

        if (in_array($user->account_status, ['suspended', 'restricted'], true)) {
            return [
                'eligible' => false,
                'reason' => $user->account_status === 'suspended'
                    ? 'Akun Anda sedang ditangguhkan oleh Admin GRATOZ.'
                    : 'Akun Anda sedang dalam pembatasan klaim sementara. Silakan hubungi Pusat Bantuan.',
                'customer_segment' => 'new_customer',
            ];
        }

        $segment = $this->resolveCustomerSegment($user, $offer->partner_id);

        if ($offer->target_audience !== 'all' && $offer->target_audience !== $segment) {
            $label = $offer->target_audience === 'new_customer' ? 'pelanggan baru' : 'pelanggan lama';

            return [
                'eligible' => false,
                'reason' => "Program ini khusus untuk {$label} mitra {$offer->partner->name}.",
                'customer_segment' => $segment,
            ];
        }

        if ($segment === 'new_customer' && $offer->quota_new_customer > 0 && $offer->claimed_new_count >= $offer->quota_new_customer) {
            return [
                'eligible' => false,
                'reason' => 'Kuota alokasi untuk pelanggan baru pada penawaran ini sudah penuh.',
                'customer_segment' => $segment,
            ];
        }

        if ($segment === 'returning_customer' && $offer->quota_returning_customer > 0 && $offer->claimed_returning_count >= $offer->quota_returning_customer) {
            return [
                'eligible' => false,
                'reason' => 'Kuota alokasi untuk pelanggan lama pada penawaran ini sudah penuh.',
                'customer_segment' => $segment,
            ];
        }

        Voucher::expireOverdue(fn ($q) => $q->where('user_id', $user->id));

        $offerClaimsByMember = Voucher::where('user_id', $user->id)
            ->where('offer_id', $offer->id)
            ->whereIn('status', ['pending', 'active', 'used'])
            ->count();

        if ($offerClaimsByMember >= $offer->claim_limit_per_member) {
            return [
                'eligible' => false,
                'reason' => "Anda sudah mencapai batas klaim ({$offer->claim_limit_per_member}x) untuk program ini.",
                'customer_segment' => $segment,
            ];
        }

        $partnerClaimsThisPeriod = Voucher::where('user_id', $user->id)
            ->where('partner_id', $offer->partner_id)
            ->whereIn('status', ['pending', 'active', 'used'])
            ->where('claimed_at', '>=', now()->subDays(30))
            ->count();

        if ($partnerClaimsThisPeriod >= $offer->claim_limit_per_partner_period) {
            return [
                'eligible' => false,
                'reason' => "Anda sudah mencapai batas klaim periode 30 hari di mitra {$offer->partner->name}.",
                'customer_segment' => $segment,
            ];
        }

        return [
            'eligible' => true,
            'reason' => null,
            'customer_segment' => $segment,
            'requires_login' => false,
        ];
    }

    /**
     * Reservations stay valid through the end of the reserved day (WIB); other vouchers for
     * 24 hours after claiming, or until the offer ends if that comes first.
     */
    private function voucherExpiry(Offer $offer, ?string $reservationDate): Carbon
    {
        if ($offer->reservation_mode !== 'none' && $reservationDate) {
            return Carbon::parse($reservationDate, 'Asia/Jakarta')->endOfDay()->utc();
        }

        $expiresAt = now()->addHours(24);

        return $offer->ends_at && $offer->ends_at->lt($expiresAt) ? $offer->ends_at : $expiresAt;
    }

    /**
     * Atomically claim an offer and issue a voucher/reservation without race conditions.
     */
    public function claim(User $user, Offer $offer, array $payload): Voucher
    {
        $claimFee = $this->claimFee();

        // Never charge a client that did not show this exact fee (e.g. app versions from when claims were free).
        if ($claimFee > 0 && (int) ($payload['confirmed_fee'] ?? 0) !== $claimFee) {
            throw ValidationException::withMessages([
                'confirmed_fee' => [sprintf(
                    'Klaim voucher kini dikenai biaya Rp%s dari saldo. Perbarui aplikasi atau muat ulang halaman, lalu coba lagi.',
                    number_format($claimFee, 0, ',', '.')
                )],
            ]);
        }

        return DB::transaction(function () use ($user, $offer, $payload, $claimFee) {
            // Canonical lock order: User (serializes per-member limits/slots) -> Offer (serializes stock)
            /** @var User $lockedUser */
            $lockedUser = User::lockForUpdate()->findOrFail($user->id);

            /** @var Offer $lockedOffer */
            $lockedOffer = Offer::with(['category', 'partner', 'branches'])
                ->lockForUpdate()
                ->findOrFail($offer->id);

            $eligibility = $this->evaluateEligibility($lockedUser, $lockedOffer);
            if (! $eligibility['eligible']) {
                throw ValidationException::withMessages([
                    'offer' => [$eligibility['reason'] ?? 'Penawaran tidak dapat diklaim.'],
                ]);
            }

            $claimedDeviceHash = is_string($payload['claimed_device_hash'] ?? null) && $payload['claimed_device_hash'] !== ''
                ? $payload['claimed_device_hash']
                : null;
            $claimedIp = is_string($payload['claimed_ip'] ?? null) && $payload['claimed_ip'] !== ''
                ? mb_substr($payload['claimed_ip'], 0, 45)
                : null;

            // Bank-grade anti-multi-account farming: enforce per-device claim limits across accounts
            if ($claimedDeviceHash !== null) {
                $deviceOfferClaims = Voucher::where('offer_id', $lockedOffer->id)
                    ->where('claimed_device_hash', $claimedDeviceHash)
                    ->whereIn('status', ['pending', 'active', 'used'])
                    ->count();

                if ($deviceOfferClaims >= $lockedOffer->claim_limit_per_member) {
                    AuditLogger::log(
                        $lockedUser->id,
                        'security',
                        $lockedOffer->id,
                        'device_claim_abuse_blocked',
                        null,
                        'offer_limit',
                        "IP: {$claimedIp}"
                    );
                    throw ValidationException::withMessages([
                        'offer' => ['Perangkat ini sudah mencapai batas klaim untuk penawaran ini.'],
                    ]);
                }

                $devicePartnerClaims = Voucher::where('partner_id', $lockedOffer->partner_id)
                    ->where('claimed_device_hash', $claimedDeviceHash)
                    ->whereIn('status', ['pending', 'active', 'used'])
                    ->where('claimed_at', '>=', now()->subDays(30))
                    ->count();

                if ($devicePartnerClaims >= $lockedOffer->claim_limit_per_partner_period) {
                    AuditLogger::log(
                        $lockedUser->id,
                        'security',
                        $lockedOffer->partner_id,
                        'device_claim_abuse_blocked',
                        null,
                        'partner_period_limit',
                        "IP: {$claimedIp}"
                    );
                    throw ValidationException::withMessages([
                        'offer' => ["Perangkat ini sudah mencapai batas klaim periode 30 hari di mitra {$lockedOffer->partner->name}."],
                    ]);
                }
            }

            $branchId = $payload['branch_id'] ?? null;
            if ($branchId) {
                $branchValid = $lockedOffer->branches()->where('partner_branches.id', $branchId)->exists();
                if (! $branchValid) {
                    throw ValidationException::withMessages([
                        'branch_id' => ['Cabang yang dipilih tidak tersedia untuk penawaran ini.'],
                    ]);
                }
            } else {
                $firstBranch = $lockedOffer->branches()->where('is_active', true)->first();
                if (! $firstBranch) {
                    throw ValidationException::withMessages([
                        'branch_id' => ['Mitra belum memiliki cabang aktif untuk penawaran ini.'],
                    ]);
                }
                $branchId = $firstBranch->id;
            }

            $reservationDate = $payload['reservation_date'] ?? null;
            $reservationSlot = $payload['reservation_slot'] ?? null;
            $partySize = (int) ($payload['party_size'] ?? 1);

            if ($lockedOffer->reservation_mode !== 'none') {
                if (! $reservationDate || ! $reservationSlot) {
                    throw ValidationException::withMessages([
                        'reservation_slot' => ['Penawaran ini memerlukan pemilihan tanggal dan slot waktu kunjungan.'],
                    ]);
                }

                $allowedSlots = $lockedOffer->available_slots ?? [];
                if (! empty($allowedSlots) && ! in_array($reservationSlot, $allowedSlots, true)) {
                    throw ValidationException::withMessages([
                        'reservation_slot' => ['Slot waktu yang dipilih tidak tersedia pada program ini.'],
                    ]);
                }

                // Prevent double-booking conflicting slot by the same member across active/pending reservations
                $hasConflict = Voucher::where('user_id', $lockedUser->id)
                    ->whereDate('reservation_date', $reservationDate)
                    ->where('reservation_slot', $reservationSlot)
                    ->whereIn('status', ['pending', 'active'])
                    ->exists();

                if ($hasConflict) {
                    throw ValidationException::withMessages([
                        'reservation_slot' => ['Anda sudah memiliki reservasi aktif pada tanggal dan slot jam yang sama.'],
                    ]);
                }

                // Check slot capacity inside locked Offer row
                if ($lockedOffer->slot_capacity) {
                    $bookedInSlot = Voucher::where('offer_id', $lockedOffer->id)
                        ->whereDate('reservation_date', $reservationDate)
                        ->where('reservation_slot', $reservationSlot)
                        ->whereIn('status', ['pending', 'active', 'used'])
                        ->count();

                    if ($bookedInSlot >= $lockedOffer->slot_capacity) {
                        throw ValidationException::withMessages([
                            'reservation_slot' => ['Kapasitas slot pada jam tersebut sudah penuh. Silakan pilih slot waktu lain.'],
                        ]);
                    }
                }
            }

            $segment = $eligibility['customer_segment'];
            $segmentCol = $segment === 'new_customer' ? 'claimed_new_count' : 'claimed_returning_count';
            $segmentQuotaCol = $segment === 'new_customer' ? 'quota_new_customer' : 'quota_returning_customer';

            // Atomic compare-and-swap SQL decrement protected simultaneously by row locks and DB trigger
            $decremented = Offer::whereKey($lockedOffer->id)
                ->where('status', 'active')
                ->where('quota_remaining', '>=', 1)
                ->when(
                    $lockedOffer->{$segmentQuotaCol} > 0,
                    fn ($q) => $q->whereColumn($segmentCol, '<', $segmentQuotaCol)
                )
                ->update([
                    'quota_remaining' => DB::raw('quota_remaining - 1'),
                    $segmentCol => DB::raw("{$segmentCol} + 1"),
                    'status' => $lockedOffer->quota_remaining - 1 === 0 ? 'fully_claimed' : $lockedOffer->status,
                    'updated_at' => now(),
                ]);

            if ($decremented === 0) {
                throw ValidationException::withMessages([
                    'offer' => ['Kuota penawaran ini baru saja habis diklaim oleh pengguna lain.'],
                ]);
            }

            $suffix = $lockedOffer->category->slug === 'fun' ? 'FN' : 'FD';
            $voucherCode = 'GRZ-' . random_int(1000, 9999) . '-' . $suffix . Str::upper(Str::random(1));
            while (Voucher::where('voucher_code', $voucherCode)->exists()) {
                $voucherCode = 'GRZ-' . random_int(1000, 9999) . '-' . $suffix . Str::upper(Str::random(1));
            }

            $status = $lockedOffer->reservation_mode === 'approval' ? 'pending' : 'active';
            $expiresAt = $this->voucherExpiry($lockedOffer, $reservationDate);

            $voucher = Voucher::create([
                'offer_id' => $lockedOffer->id,
                'user_id' => $lockedUser->id,
                'partner_id' => $lockedOffer->partner_id,
                'branch_id' => $branchId,
                'voucher_code' => $voucherCode,
                'qr_token' => 'QR-' . strtoupper(bin2hex(random_bytes(16))),
                'qr_expires_at' => $expiresAt,
                'claimed_device_hash' => $claimedDeviceHash,
                'claimed_ip' => $claimedIp,
                'customer_segment' => $segment,
                'status' => $status,
                'reservation_date' => $reservationDate,
                'reservation_slot' => $reservationSlot,
                'party_size' => $partySize,
                'claimed_at' => now(),
                'expires_at' => $expiresAt,
            ]);

            $this->walletService->chargeVoucherClaim($voucher, $claimFee);

            AppNotification::create([
                'user_id' => $lockedUser->id,
                'type' => 'transaction',
                'title' => $status === 'pending' ? 'Permintaan reservasi terkirim' : 'Voucher berhasil diklaim',
                'body' => $status === 'pending'
                    ? "{$lockedOffer->title} ({$voucherCode}) menunggu persetujuan kapasitas dari {$lockedOffer->partner->name}."
                    : "{$lockedOffer->title} ({$voucherCode}) siap digunakan di {$lockedOffer->partner->name}.",
                'data' => [
                    'voucher_id' => $voucher->id,
                    'voucher_uid' => $voucher->uid,
                    'offer_id' => $lockedOffer->id,
                    'voucher_code' => $voucherCode,
                ],
            ]);

            AuditLogger::log(
                $lockedUser->id,
                'voucher',
                $voucher->id,
                'voucher_claimed',
                null,
                $status,
                'Klaim penawaran oleh member',
                [
                    'offer_id' => $lockedOffer->id,
                    'segment' => $segment,
                    'branch_id' => $branchId,
                    'claim_fee' => $claimFee,
                ]
            );

            return $voucher->load(['offer.category', 'partner', 'branch']);
        }, 3);
    }
}
