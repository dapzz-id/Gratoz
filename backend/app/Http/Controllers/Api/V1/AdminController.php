<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Offer;
use App\Models\Partner;
use App\Models\SupportTicket;
use App\Models\User;
use App\Models\Voucher;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function overview(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $totalMembers = User::where('role', 'member')->count();
        $activePartners = Partner::where('status', 'active')->count();
        $activeOffers = Offer::where('status', 'active')->count();
        $pendingReviewOffers = Offer::where('status', 'review')->count();

        $totalClaims = Voucher::count();
        $redeemedCount = Voucher::where('status', 'used')->count();
        $noShowCount = Voucher::where('status', 'no_show')->count();
        $redemptionRate = $totalClaims > 0 ? round(($redeemedCount / $totalClaims) * 100, 1) : 0;

        $foodClaims = Voucher::whereHas('offer.category', fn ($q) => $q->where('slug', 'food'))->count();
        $funClaims = Voucher::whereHas('offer.category', fn ($q) => $q->where('slug', 'fun'))->count();
        $newSegmentClaims = Voucher::where('customer_segment', 'new_customer')->count();
        $returningSegmentClaims = Voucher::where('customer_segment', 'returning_customer')->count();
        $voluntaryUpsellTotal = (int) Voucher::where('status', 'used')->sum('voluntary_upsell_amount');
        $openTicketsCount = SupportTicket::where('status', 'open')->count();

        return response()->json([
            'kpi' => [
                'total_members' => $totalMembers,
                'active_partners' => $activePartners,
                'active_offers' => $activeOffers,
                'pending_review_offers' => $pendingReviewOffers,
                'total_claims' => $totalClaims,
                'redeemed_count' => $redeemedCount,
                'redemption_rate' => $redemptionRate,
                'no_show_count' => $noShowCount,
                'food_claims' => $foodClaims,
                'fun_claims' => $funClaims,
                'new_segment_claims' => $newSegmentClaims,
                'returning_segment_claims' => $returningSegmentClaims,
                'voluntary_upsell_total' => $voluntaryUpsellTotal,
                'open_tickets_count' => $openTicketsCount,
            ],
        ]);
    }

    public function offers(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = Offer::with(['category:id,slug,name,accent_color', 'partner:id,name,owner_id', 'branches:id,name']);
        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'offers' => $query->latest('id')->get(),
        ]);
    }

    public function moderateOffer(Request $request, Offer $offer): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'action' => ['required', 'in:approve_publish,request_revision,pause,close'],
            'reason' => ['nullable', 'string', 'max:500'],
        ]);

        $statusMap = [
            'approve_publish' => 'active',
            'request_revision' => 'revision',
            'pause' => 'paused',
            'close' => 'closed',
        ];

        $oldStatus = $offer->status;
        $newStatus = $statusMap[$validated['action']];

        $offer->update([
            'status' => $newStatus,
            'review_note' => $validated['reason'] ?? null,
        ]);

        if ($offer->partner?->owner_id) {
            AppNotification::create([
                'user_id' => $offer->partner->owner_id,
                'type' => 'system',
                'title' => $newStatus === 'active'
                    ? "Penawaran '{$offer->title}' disetujui & aktif"
                    : "Pembaruan moderasi '{$offer->title}'",
                'body' => $validated['reason'] ?: "Status penawaran berubah menjadi {$newStatus}.",
                'data' => ['offer_id' => $offer->id],
            ]);
        }

        AuditLogger::log(
            $request->user()->id,
            'offer',
            $offer->id,
            'admin_' . $validated['action'],
            $oldStatus,
            $newStatus,
            $validated['reason'] ?? 'Moderasi oleh Admin GRATOZ'
        );

        return response()->json([
            'message' => 'Keputusan moderasi berhasil disimpan.',
            'offer' => $offer->fresh(['category', 'partner', 'branches']),
        ]);
    }

    public function partners(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $partners = Partner::with(['owner:id,name,email', 'branches'])
            ->withCount(['offers', 'vouchers'])
            ->latest('id')
            ->get();

        return response()->json(['partners' => $partners]);
    }

    public function updatePartnerStatus(Request $request, Partner $partner): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:active,pending,suspended'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $old = $partner->status;
        $partner->update(['status' => $validated['status']]);

        AuditLogger::log(
            $request->user()->id,
            'partner',
            $partner->id,
            'admin_partner_status_updated',
            $old,
            $validated['status'],
            $validated['reason'] ?? null
        );

        return response()->json(['message' => 'Status mitra diperbarui.', 'partner' => $partner]);
    }

    public function auditLogs(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $logs = AuditLog::with('actor:id,name,role')
            ->latest('id')
            ->limit(60)
            ->get();

        return response()->json(['audit_logs' => $logs]);
    }

    public function tickets(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $tickets = SupportTicket::with(['user:id,name,role', 'partner:id,name', 'voucher:id,voucher_code'])
            ->latest('id')
            ->get();

        return response()->json(['tickets' => $tickets]);
    }

    public function resolveTicket(Request $request, SupportTicket $ticket): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:open,in_progress,resolved'],
            'response_note' => ['nullable', 'string', 'max:500'],
        ]);

        $ticket->update($validated);

        AppNotification::create([
            'user_id' => $ticket->user_id,
            'type' => 'system',
            'title' => 'Tanggapan Pusat Bantuan GRATOZ',
            'body' => $validated['response_note'] ?: "Tiket '{$ticket->subject}' diperbarui menjadi {$validated['status']}.",
            'data' => ['ticket_id' => $ticket->id],
        ]);

        return response()->json(['message' => 'Tiket bantuan diperbarui.', 'ticket' => $ticket]);
    }

    private function ensureAdmin(User $user): void
    {
        if ($user->role !== 'admin') {
            abort(403, 'Akses ditolak. Hanya Admin GRATOZ yang dapat mengakses modul ini.');
        }
    }
}
