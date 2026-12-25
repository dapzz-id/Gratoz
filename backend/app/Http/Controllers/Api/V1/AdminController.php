<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppFeedback;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Category;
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
        $newFeedbacksCount = AppFeedback::where('status', 'new')->count();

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
                'new_feedbacks_count' => $newFeedbacksCount,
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

    public function categories(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $categories = Category::withCount([
            'offers',
            'offers as active_offers_count' => fn ($q) => $q->where('status', 'active'),
        ])->orderBy('sort_order')->get();

        return response()->json(['categories' => $categories]);
    }

    public function updateCategoryStatus(Request $request, Category $category): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:active,coming_soon'],
            'activation_note' => ['nullable', 'string', 'max:255'],
        ]);

        $oldStatus = $category->status;
        $category->update([
            'status' => $validated['status'],
            'activation_note' => $validated['activation_note'] ?? $category->activation_note,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'category',
            $category->id,
            'category_activation_changed',
            $oldStatus,
            $validated['status'],
            $validated['activation_note'] ?? "Pengaturan status kategori {$category->name} dari Admin Center"
        );

        return response()->json([
            'message' => $validated['status'] === 'active'
                ? "Kategori {$category->name} sekarang AKTIF di aplikasi GRATOZ."
                : "Kategori {$category->name} diubah ke status Segera Hadir.",
            'category' => $category->fresh(),
        ]);
    }

    public function members(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = User::where('role', 'member')
            ->withCount([
                'vouchers',
                'vouchers as redeemed_vouchers_count' => fn ($q) => $q->where('status', 'used'),
                'vouchers as no_show_count' => fn ($q) => $q->where('status', 'no_show'),
            ]);

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('account_status', $status);
            }
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $query->where(function ($sub) use ($q) {
                $sub->where('name', 'like', "%{$q}%")
                    ->orWhere('email', 'like', "%{$q}%")
                    ->orWhere('phone', 'like', "%{$q}%")
                    ->orWhere('member_number', 'like', "%{$q}%")
                    ->orWhere('city', 'like', "%{$q}%");
            });
        }

        return response()->json([
            'members' => $query->latest('id')->get()->map(function (User $u) {
                if (! $u->member_number) {
                    $u->forceFill([
                        'member_number' => 'GRZ-M-' . str_pad((string) $u->id, 5, '0', STR_PAD_LEFT),
                    ])->saveQuietly();
                }

                return [
                    'id' => $u->id,
                    'member_number' => $u->member_number,
                    'name' => $u->name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'city' => $u->city,
                    'account_status' => $u->account_status ?? 'active',
                    'risk_note' => $u->risk_note,
                    'vouchers_count' => (int) $u->vouchers_count,
                    'redeemed_vouchers_count' => (int) $u->redeemed_vouchers_count,
                    'no_show_count' => (int) $u->no_show_count,
                    'created_at' => $u->created_at,
                ];
            }),
        ]);
    }

    public function updateMemberStatus(Request $request, User $user): JsonResponse
    {
        $this->ensureAdmin($request->user());

        if ($user->role !== 'member') {
            abort(422, 'Hanya akun member yang dapat dikelola melalui modul ini.');
        }

        $validated = $request->validate([
            'account_status' => ['required', 'in:active,restricted,suspended'],
            'risk_note' => ['nullable', 'string', 'max:255'],
        ]);

        $oldStatus = $user->account_status ?? 'active';
        $user->update([
            'account_status' => $validated['account_status'],
            'risk_note' => $validated['risk_note'] ?? null,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'user',
            $user->id,
            'member_status_updated',
            $oldStatus,
            $validated['account_status'],
            $validated['risk_note'] ?? 'Moderasi kepatuhan member GRATOZ'
        );

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'system',
            'title' => 'Pembaruan Status Akun GRATOZ',
            'body' => match ($validated['account_status']) {
                'suspended' => 'Akun Anda ditangguhkan sementara oleh Admin GRATOZ.',
                'restricted' => 'Klaim voucher dibatasi sementara: ' . ($validated['risk_note'] ?: 'Mohon perhatikan kebijakan reservasi.'),
                default => 'Status akun member Anda kembali aktif normal.',
            },
            'data' => ['account_status' => $validated['account_status']],
        ]);

        return response()->json([
            'message' => 'Status member diperbarui.',
            'member' => $user->fresh(),
        ]);
    }

    public function vouchersMonitoring(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = Voucher::with(['offer:id,title,benefit_label', 'partner:id,name', 'branch:id,name', 'user:id,name,member_number']);

        if ($filter = $request->query('filter')) {
            if ($filter === 'flagged') {
                $query->where('is_flagged', true);
            } elseif ($filter !== 'all') {
                $query->where('status', $filter);
            }
        }

        return response()->json([
            'vouchers' => $query->latest('id')->limit(60)->get(),
        ]);
    }

    public function flagVoucher(Request $request, Voucher $voucher): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'is_flagged' => ['required', 'boolean'],
            'flag_reason' => ['nullable', 'string', 'max:255'],
        ]);

        $voucher->update([
            'is_flagged' => $validated['is_flagged'],
            'flag_reason' => $validated['is_flagged'] ? ($validated['flag_reason'] ?: 'Ditandai untuk audit kewajaran klaim') : null,
        ]);

        AuditLogger::log(
            $request->user()->id,
            'voucher',
            $voucher->id,
            $validated['is_flagged'] ? 'voucher_flagged' : 'voucher_unflagged',
            null,
            $validated['is_flagged'] ? 'flagged' : 'normal',
            $validated['flag_reason'] ?? null
        );

        return response()->json([
            'message' => $validated['is_flagged'] ? 'Voucher ditandai untuk peninjauan.' : 'Tanda audit voucher dilepas.',
            'voucher' => $voucher->fresh(['offer:id,title', 'partner:id,name', 'user:id,name']),
        ]);
    }

    public function permissionsMatrix(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        return response()->json([
            'matrix' => [
                [
                    'role' => 'member',
                    'label' => 'End User / Member',
                    'scope' => 'Konsumsi Manfaat & Voucher',
                    'capabilities' => ['Jelajah penawaran FOOD & FUN', 'Klaim voucher GRATIS & QR dinamis', 'Ulasan, Favorit & Tiket Bantuan'],
                ],
                [
                    'role' => 'partner_owner',
                    'label' => 'Pemilik Mitra (GRATOZ Business)',
                    'scope' => 'Bisnis & Cabang Miliknya',
                    'capabilities' => ['Buat penawaran & simpan draft', 'Kelola kuota, cabang & petugas kasir', 'Verifikasi QR & analitik klaim mitra'],
                ],
                [
                    'role' => 'partner_staff',
                    'label' => 'Petugas / Kasir Gerai',
                    'scope' => 'Cabang Tempat Bertugas',
                    'capabilities' => ['Scan QR & konfirmasi tebus voucher', 'Approve/Reject/No-Show reservasi FUN', 'Catat bukti serah terima & upsell sukarela'],
                ],
                [
                    'role' => 'marketing',
                    'label' => 'GRATOZ Operations (Marketing)',
                    'scope' => 'Akuisisi Mitra & Kampanye',
                    'capabilities' => ['Pipeline prospek mitra FOOD & FUN', 'Relasi mitra aktif & keseimbangan kota', 'Kelola kampanye promosi lintas kategori'],
                ],
                [
                    'role' => 'management',
                    'label' => 'GRATOZ Management',
                    'scope' => 'Eksekutif & Strategi (Read-Only Data)',
                    'capabilities' => ['KPI eksekutif & performa FOOD vs FUN', 'Pertumbuhan kota & dampak program', 'Catat keputusan strategis & ekspansi'],
                ],
                [
                    'role' => 'admin',
                    'label' => 'Admin Operasional GRATOZ',
                    'scope' => 'Tata Kelola Terpusat Sistem',
                    'capabilities' => ['Aktivasi kategori terpusat (FOOD/FUN/dll)', 'Moderasi penawaran, mitra & akun member', 'Monitoring voucher, pengaduan & Audit Log'],
                ],
            ],
        ]);
    }

    public function feedbacks(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $query = AppFeedback::with([
            'user:id,name,role,email',
            'reviewer:id,name',
        ])->latest('id');

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        return response()->json([
            'feedbacks' => $query->limit(200)->get(),
        ]);
    }

    public function updateFeedbackStatus(Request $request, AppFeedback $feedback): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'status' => ['required', 'in:new,reviewed,planned,done'],
            'admin_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $oldStatus = $feedback->status;
        $feedback->update([
            'status' => $validated['status'],
            'admin_note' => array_key_exists('admin_note', $validated)
                ? (trim((string) $validated['admin_note']) ?: null)
                : $feedback->admin_note,
            'reviewed_by_user_id' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        if ($feedback->user_id) {
            $statusLabelMap = [
                'new' => 'Baru',
                'reviewed' => 'Sedang Ditinjau',
                'planned' => 'Masuk Roadmap Pengembangan',
                'done' => 'Selesai Diterapkan',
            ];
            AppNotification::create([
                'user_id' => $feedback->user_id,
                'type' => 'system',
                'title' => 'Pembaruan Masukan & Saran Anda',
                'body' => 'Status: ' . ($statusLabelMap[$validated['status']] ?? $validated['status'])
                    . ($feedback->admin_note ? " — {$feedback->admin_note}" : ''),
                'data' => ['feedback_id' => $feedback->id],
            ]);
        }

        AuditLogger::log(
            $request->user()->id,
            'feedback',
            $feedback->id,
            'admin_update_feedback',
            $oldStatus,
            $validated['status'],
            $feedback->admin_note ?? 'Tindak lanjut masukan pengguna'
        );

        return response()->json([
            'message' => 'Status masukan berhasil diperbarui.',
            'feedback' => $feedback->fresh(['user:id,name,role,email', 'reviewer:id,name']),
        ]);
    }

    private function ensureAdmin(User $user): void
    {
        if ($user->role !== 'admin') {
            abort(403, 'Akses ditolak. Hanya Admin GRATOZ yang dapat mengakses modul ini.');
        }
    }
}
