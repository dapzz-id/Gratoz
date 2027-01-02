<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\AuditLog;
use App\Models\Favorite;
use App\Models\FeatureFlag;
use App\Models\Partner;
use App\Models\PartnerStaff;
use App\Models\RefreshToken;
use App\Models\User;
use App\Models\Voucher;
use App\Models\WalletTopup;
use App\Models\WalletTransaction;
use App\Services\AuditLogger;
use App\Services\FeatureFlagService;
use App\Support\SafeUpload;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminGovernanceController extends Controller
{
    private const ALL_ROLES = [
        'member',
        'partner_owner',
        'partner_staff',
        'marketing',
        'management',
        'admin',
        'superadmin',
    ];

    private const ADMIN_ASSIGNABLE_ROLES = [
        'member',
        'partner_owner',
        'partner_staff',
        'marketing',
        'management',
    ];

    private const FEATURE_CATEGORIES = [
        'core',
        'auth',
        'finance',
        'community',
        'beta',
        'maintenance',
    ];

    // =========================================================================
    // 1. FULL USER MANAGEMENT (ALL ROLES: ADD / EDIT / SUSPEND TIME / BAN / DELETE)
    // =========================================================================

    public function users(Request $request): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        $query = User::query()->withCount(['vouchers', 'ownedPartners']);

        if (! $request->boolean('include_deleted')) {
            $query->whereNull('deleted_at')->where('account_status', '!=', 'deleted');
        }

        if ($role = trim((string) $request->query('role', ''))) {
            if ($role !== 'all') {
                $query->where('role', $role);
            }
        }

        if ($status = trim((string) $request->query('status', ''))) {
            if ($status !== 'all') {
                $query->where('account_status', $status);
            }
        }

        if ($q = trim((string) $request->query('q', ''))) {
            $like = '%'.mb_strtolower($q).'%';
            $query->where(function ($sub) use ($like) {
                $sub->whereRaw('LOWER(name) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(email, \'\')) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(member_number, \'\')) LIKE ?', [$like])
                    ->orWhereRaw('LOWER(COALESCE(city, \'\')) LIKE ?', [$like]);
            });
        }

        $limit = min(500, max(10, (int) $request->query('limit', 200)));
        $users = $query->orderByDesc('created_at')->limit($limit)->get();

        // Auto-lift expired timed suspensions on read so admin table reflects live status
        $users->each(function (User $u): void {
            if ($u->account_status === 'suspended' && $u->suspended_until && $u->suspended_until->isPast()) {
                $u->resolveAccountBlockReason();
            }
        });

        $baseActive = User::query()->whereNull('deleted_at')->where('account_status', '!=', 'deleted');
        $byRole = (clone $baseActive)
            ->selectRaw('role, COUNT(*) as total')
            ->groupBy('role')
            ->pluck('total', 'role')
            ->map(fn ($v) => (int) $v)
            ->all();

        $byStatus = (clone $baseActive)
            ->selectRaw('account_status, COUNT(*) as total')
            ->groupBy('account_status')
            ->pluck('total', 'account_status')
            ->map(fn ($v) => (int) $v)
            ->all();

        return response()->json([
            'users' => $users->map(fn (User $u) => $this->serializeManagedUser($u))->values(),
            'summary' => [
                'total' => array_sum($byRole),
                'active' => (int) ($byStatus['active'] ?? 0),
                'restricted' => (int) ($byStatus['restricted'] ?? 0),
                'suspended' => (int) ($byStatus['suspended'] ?? 0),
                'banned' => (int) ($byStatus['banned'] ?? 0),
                'deleted' => User::whereNotNull('deleted_at')->orWhere('account_status', 'deleted')->count(),
                'by_role' => $byRole,
            ],
            'actor_is_superadmin' => $actor->isSuperAdmin(),
        ]);
    }

    public function storeUser(Request $request): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());
        $allowedRoles = $actor->isSuperAdmin() ? self::ALL_ROLES : self::ADMIN_ASSIGNABLE_ROLES;

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            'role' => ['required', Rule::in($allowedRoles)],
            'city' => ['nullable', 'string', 'max:80'],
            'account_status' => ['nullable', Rule::in(['active', 'restricted'])],
            'risk_note' => ['nullable', 'string', 'max:255'],
        ], [
            'role.in' => 'Peran tersebut hanya dapat ditetapkan oleh Super Admin GRATOZ.',
        ]);

        $email = mb_strtolower(trim($validated['email']));

        $user = DB::transaction(function () use ($validated, $email, $actor) {
            $created = User::create([
                'name' => trim($validated['name']),
                'email' => $email,
                'phone' => ! empty($validated['phone']) ? trim($validated['phone']) : null,
                'password' => Hash::make($validated['password']),
                'role' => $validated['role'],
                'city' => trim((string) ($validated['city'] ?? 'Jakarta')) ?: 'Jakarta',
                'is_verified' => true,
                'email_verified_at' => now(),
                'account_status' => $validated['account_status'] ?? 'active',
                'risk_note' => ! empty($validated['risk_note']) ? trim($validated['risk_note']) : null,
                'privacy_consent_at' => now(),
                'terms_accepted_at' => now(),
                'auth_provider' => 'local',
            ]);

            if ($created->role === 'member' && ! $created->member_number) {
                $created->forceFill([
                    'member_number' => 'GRZ-M-'.str_pad((string) $created->id, 5, '0', STR_PAD_LEFT),
                ])->saveQuietly();
            }

            AuditLogger::log(
                $actor->id,
                'user',
                $created->id,
                'admin_create_user',
                null,
                $created->role,
                "Membuat akun baru {$created->name} ({$created->email}) dengan peran {$created->role}"
            );

            return $created;
        });

        $user->loadCount(['vouchers', 'ownedPartners']);

        return response()->json([
            'message' => "Akun {$user->name} ({$user->role}) berhasil dibuat.",
            'user' => $this->serializeManagedUser($user),
        ], 201);
    }

    public function updateUser(Request $request, User $user): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());
        $this->assertCanManageTarget($actor, $user, 'mengubah');

        $allowedRoles = $actor->isSuperAdmin() ? self::ALL_ROLES : self::ADMIN_ASSIGNABLE_ROLES;
        if ($user->id === $actor->id && ! in_array($user->role, $allowedRoles, true)) {
            $allowedRoles[] = $user->role;
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'email' => ['sometimes', 'required', 'email:rfc', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:30', Rule::unique('users', 'phone')->ignore($user->id)],
            'city' => ['nullable', 'string', 'max:80'],
            'role' => ['sometimes', 'required', Rule::in($allowedRoles)],
            'password' => ['nullable', 'string', 'min:8', 'max:128'],
            'is_verified' => ['sometimes', 'boolean'],
            'risk_note' => ['nullable', 'string', 'max:255'],
        ], [
            'role.in' => 'Peran tersebut hanya dapat ditetapkan oleh Super Admin GRATOZ.',
        ]);

        if (isset($validated['role']) && $user->id === $actor->id && $validated['role'] !== $user->role) {
            abort(422, 'Anda tidak dapat mengubah peran akun Anda sendiri demi mencegah kehilangan akses admin.');
        }

        if (isset($validated['role']) && $user->role === 'superadmin' && $validated['role'] !== 'superadmin') {
            $otherSuperAdmins = User::where('role', 'superadmin')
                ->whereNull('deleted_at')
                ->where('account_status', 'active')
                ->where('id', '!=', $user->id)
                ->count();
            if ($otherSuperAdmins === 0) {
                abort(422, 'Tidak dapat menurunkan peran Super Admin terakhir yang aktif.');
            }
        }

        $oldSummary = "{$user->name} | {$user->role} | {$user->email}";
        $payload = [];

        if (array_key_exists('name', $validated)) {
            $payload['name'] = trim($validated['name']);
        }
        if (array_key_exists('email', $validated)) {
            $payload['email'] = mb_strtolower(trim($validated['email']));
        }
        if (array_key_exists('phone', $validated)) {
            $payload['phone'] = $validated['phone'] !== null && trim($validated['phone']) !== ''
                ? trim($validated['phone'])
                : null;
        }
        if (array_key_exists('city', $validated)) {
            $payload['city'] = trim((string) $validated['city']) ?: $user->city;
        }
        if (array_key_exists('role', $validated)) {
            $payload['role'] = $validated['role'];
            if ($validated['role'] === 'member' && ! $user->member_number) {
                $payload['member_number'] = 'GRZ-M-'.str_pad((string) $user->id, 5, '0', STR_PAD_LEFT);
            }
        }
        if (array_key_exists('is_verified', $validated)) {
            $payload['is_verified'] = (bool) $validated['is_verified'];
            $payload['email_verified_at'] = $validated['is_verified'] ? ($user->email_verified_at ?? now()) : null;
        }
        if (array_key_exists('risk_note', $validated)) {
            $payload['risk_note'] = $validated['risk_note'] !== null && trim($validated['risk_note']) !== ''
                ? trim($validated['risk_note'])
                : null;
        }
        if (! empty($validated['password'])) {
            $payload['password'] = Hash::make($validated['password']);
        }

        DB::transaction(function () use ($user, $payload, $validated, $actor, $oldSummary): void {
            $user->forceFill($payload)->save();

            // Revoke sessions if password or role changed
            if (! empty($validated['password']) || array_key_exists('role', $validated)) {
                if ($user->id !== $actor->id) {
                    $this->revokeAllUserSessions($user);
                }
            }

            $newSummary = "{$user->name} | {$user->role} | {$user->email}";
            AuditLogger::log(
                $actor->id,
                'user',
                $user->id,
                'admin_update_user',
                $oldSummary,
                $newSummary,
                ! empty($validated['password'])
                    ? 'Memperbarui data akun & mereset kata sandi'
                    : 'Memperbarui data/peran akun pengguna'
            );
        });

        $user->refresh()->loadCount(['vouchers', 'ownedPartners']);

        return response()->json([
            'message' => "Data pengguna {$user->name} berhasil diperbarui.",
            'user' => $this->serializeManagedUser($user),
        ]);
    }

    public function moderateUser(Request $request, User $user): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        if ($user->id === $actor->id) {
            abort(422, 'Anda tidak dapat menangguhkan atau memblokir akun Anda sendiri.');
        }

        $this->assertCanManageTarget($actor, $user, 'memoderasi');

        $validated = $request->validate([
            'action' => ['required', Rule::in(['activate', 'restrict', 'suspend', 'ban'])],
            'duration_hours' => ['nullable', 'integer', 'min:1', 'max:8760'],
            'suspended_until' => ['nullable', 'date', 'after:now'],
            'reason' => ['nullable', 'string', 'max:255'],
        ]);

        $oldStatus = (string) ($user->account_status ?? 'active');
        $action = $validated['action'];
        $reason = trim((string) ($validated['reason'] ?? ''));

        DB::transaction(function () use ($user, $action, $validated, $reason, $actor, $oldStatus): void {
            if ($action === 'activate') {
                $user->forceFill([
                    'account_status' => 'active',
                    'suspended_until' => null,
                    'banned_at' => null,
                    'ban_reason' => null,
                    'risk_note' => $reason !== '' ? $reason : $user->risk_note,
                ])->save();
            } elseif ($action === 'restrict') {
                $user->forceFill([
                    'account_status' => 'restricted',
                    'suspended_until' => null,
                    'banned_at' => null,
                    'ban_reason' => null,
                    'risk_note' => $reason !== '' ? $reason : ($user->risk_note ?: 'Akun dalam pengawasan terbatas.'),
                ])->save();
            } elseif ($action === 'suspend') {
                $until = null;
                if (! empty($validated['suspended_until'])) {
                    $until = Carbon::parse($validated['suspended_until']);
                } elseif (! empty($validated['duration_hours'])) {
                    $until = now()->addHours((int) $validated['duration_hours']);
                }

                $user->forceFill([
                    'account_status' => 'suspended',
                    'suspended_until' => $until,
                    'banned_at' => null,
                    'ban_reason' => null,
                    'risk_note' => $reason !== '' ? $reason : ($until ? 'Ditangguhkan sementara hingga '.$until->timezone('Asia/Jakarta')->format('d M Y H:i').' WIB' : 'Ditangguhkan oleh Admin'),
                ])->save();

                $this->revokeAllUserSessions($user);
            } elseif ($action === 'ban') {
                $user->forceFill([
                    'account_status' => 'banned',
                    'suspended_until' => null,
                    'banned_at' => now(),
                    'ban_reason' => $reason !== '' ? $reason : 'Pelanggaran kebijakan GRATOZ.',
                    'risk_note' => $reason !== '' ? $reason : 'Diblokir permanen oleh Admin.',
                ])->save();

                $this->revokeAllUserSessions($user);
            }

            $noteParts = ["Aksi moderasi: {$action}"];
            if ($user->suspended_until) {
                $noteParts[] = 'Hingga: '.$user->suspended_until->toIso8601String();
            }
            if ($reason !== '') {
                $noteParts[] = "Alasan: {$reason}";
            }

            AuditLogger::log(
                $actor->id,
                'user',
                $user->id,
                "admin_user_{$action}",
                $oldStatus,
                $user->account_status,
                implode(' · ', $noteParts)
            );
        });

        $user->refresh()->loadCount(['vouchers', 'ownedPartners']);

        $message = match ($action) {
            'activate' => "Akun {$user->name} diaktifkan kembali.",
            'restrict' => "Akun {$user->name} ditetapkan ke status pengawasan terbatas.",
            'suspend' => $user->suspended_until
                ? "Akun {$user->name} ditangguhkan hingga ".$user->suspended_until->timezone('Asia/Jakarta')->format('d M Y H:i').' WIB.'
                : "Akun {$user->name} ditangguhkan tanpa batas waktu.",
            'ban' => "Akun {$user->name} telah diblokir permanen (banned).",
        };

        return response()->json([
            'message' => $message,
            'user' => $this->serializeManagedUser($user),
        ]);
    }

    public function destroyUser(Request $request, User $user): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        if ($user->id === $actor->id) {
            abort(422, 'Anda tidak dapat menghapus akun Anda sendiri.');
        }

        $this->assertCanManageTarget($actor, $user, 'menghapus');

        if ($user->role === 'admin' && ! $actor->isSuperAdmin()) {
            abort(403, 'Hanya Super Admin yang dapat menghapus akun Admin.');
        }

        if ($user->role === 'superadmin') {
            $otherSuperAdmins = User::where('role', 'superadmin')
                ->whereNull('deleted_at')
                ->where('account_status', 'active')
                ->where('id', '!=', $user->id)
                ->count();
            if ($otherSuperAdmins === 0) {
                abort(422, 'Tidak dapat menghapus Super Admin aktif terakhir.');
            }
        }

        $oldAvatarUrl = $user->avatar_url;
        $oldIdentity = "{$user->name} ({$user->email}, {$user->role})";
        $oldStatus = (string) ($user->account_status ?? 'active');
        $reason = trim((string) $request->input('reason', 'Dihapus oleh Admin GRATOZ'));

        // Safe bank-ledger deletion: anonymize PII & mark deleted_at while keeping immutable wallet_transactions & audit_logs intact!
        DB::transaction(function () use ($user, $actor, $oldIdentity, $oldStatus, $reason): void {
            $this->revokeAllUserSessions($user);
            Favorite::where('user_id', $user->id)->delete();
            AppNotification::where('user_id', $user->id)->delete();
            PartnerStaff::where('user_id', $user->id)->update(['is_active' => false]);

            $user->forceFill([
                'name' => 'Pengguna Dihapus #'.$user->id,
                'email' => null,
                'phone' => null,
                'firebase_uid' => null,
                'google_uid' => null,
                'google_email' => null,
                'facebook_uid' => null,
                'facebook_email' => null,
                'microsoft_uid' => null,
                'microsoft_email' => null,
                'github_uid' => null,
                'github_email' => null,
                'password' => null,
                'avatar_url' => null,
                'address' => null,
                'latitude' => null,
                'longitude' => null,
                'is_verified' => false,
                'account_status' => 'deleted',
                'suspended_until' => null,
                'banned_at' => now(),
                'ban_reason' => mb_substr($reason, 0, 255),
                'deleted_at' => now(),
                'remember_token' => null,
            ])->save();

            AuditLogger::log(
                $actor->id,
                'user',
                $user->id,
                'admin_delete_user',
                $oldStatus,
                'deleted',
                "Menghapus & menganonimkan akun {$oldIdentity}. Alasan: {$reason}"
            );
        });

        SafeUpload::deleteIfLocal($oldAvatarUrl, 'avatars');

        return response()->json([
            'message' => 'Akun pengguna berhasil dihapus dan dianonimkan secara aman (riwayat ledger keuangan tetap terjaga).',
        ]);
    }

    // =========================================================================
    // 2. FEATURE PERMISSION / FEATURE FLAG MANAGEMENT
    // =========================================================================

    public function featureFlags(Request $request, FeatureFlagService $service): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        $flags = FeatureFlag::with('updatedBy:id,name,email,role')
            ->orderBy('category')
            ->orderBy('name')
            ->get();

        $allReferencedIds = $flags
            ->flatMap(fn (FeatureFlag $f) => is_array($f->allowed_user_ids) ? $f->allowed_user_ids : [])
            ->map(fn ($v) => (int) $v)
            ->filter()
            ->unique()
            ->values();

        $testerUsers = $allReferencedIds->isEmpty()
            ? collect()
            : User::whereIn('id', $allReferencedIds)
                ->get(['id', 'name', 'email', 'role', 'account_status'])
                ->keyBy('id');

        return response()->json([
            'feature_flags' => $flags->map(function (FeatureFlag $flag) use ($testerUsers, $service, $actor) {
                $ids = array_values(array_unique(array_map('intval', is_array($flag->allowed_user_ids) ? $flag->allowed_user_ids : [])));

                return [
                    'id' => $flag->id,
                    'key' => $flag->key,
                    'name' => $flag->name,
                    'description' => $flag->description,
                    'category' => $flag->category,
                    'access_mode' => $flag->access_mode,
                    'allowed_roles' => array_values(is_array($flag->allowed_roles) ? $flag->allowed_roles : []),
                    'allowed_user_ids' => $ids,
                    'allowed_users' => collect($ids)
                        ->map(fn (int $id) => $testerUsers->get($id))
                        ->filter()
                        ->map(fn (User $u) => [
                            'id' => $u->id,
                            'name' => $u->name,
                            'email' => $u->email,
                            'role' => $u->role,
                        ])
                        ->values(),
                    'allowed_emails' => array_values(is_array($flag->allowed_emails) ? $flag->allowed_emails : []),
                    'maintenance_message' => $flag->maintenance_message,
                    'effective_for_me' => $service->isEnabled($flag->key, $actor),
                    'updated_by' => $flag->updatedBy ? [
                        'id' => $flag->updatedBy->id,
                        'name' => $flag->updatedBy->name,
                        'role' => $flag->updatedBy->role,
                    ] : null,
                    'updated_at' => $flag->updated_at?->toIso8601String(),
                ];
            })->values(),
            'summary' => [
                'total' => $flags->count(),
                'public' => $flags->where('access_mode', 'public')->count(),
                'allowlist' => $flags->where('access_mode', 'allowlist')->count(),
                'disabled' => $flags->where('access_mode', 'disabled')->count(),
            ],
            'available_roles' => self::ALL_ROLES,
            'available_categories' => self::FEATURE_CATEGORIES,
        ]);
    }

    public function storeFeatureFlag(Request $request, FeatureFlagService $service): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'key' => ['required', 'string', 'max:64', 'regex:/^[a-z0-9_]+$/', 'unique:feature_flags,key'],
            'name' => ['required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['required', Rule::in(self::FEATURE_CATEGORIES)],
            'access_mode' => ['required', Rule::in(['public', 'allowlist', 'disabled'])],
            'allowed_roles' => ['nullable', 'array'],
            'allowed_roles.*' => [Rule::in(self::ALL_ROLES)],
            'allowed_user_ids' => ['nullable', 'array'],
            'allowed_user_ids.*' => ['integer', 'exists:users,id'],
            'allowed_emails' => ['nullable', 'array'],
            'allowed_emails.*' => ['email:rfc', 'max:150'],
            'maintenance_message' => ['nullable', 'string', 'max:255'],
        ], [
            'key.regex' => 'Key fitur hanya boleh huruf kecil, angka, dan underscore (contoh: promo_flash_sale).',
        ]);

        $flag = FeatureFlag::create([
            'key' => trim($validated['key']),
            'name' => trim($validated['name']),
            'description' => isset($validated['description']) ? trim((string) $validated['description']) : null,
            'category' => $validated['category'],
            'access_mode' => $validated['access_mode'],
            'allowed_roles' => array_values(array_unique($validated['allowed_roles'] ?? ['superadmin', 'admin'])),
            'allowed_user_ids' => array_values(array_unique(array_map('intval', $validated['allowed_user_ids'] ?? []))),
            'allowed_emails' => array_values(array_unique(array_map(fn ($e) => mb_strtolower(trim((string) $e)), $validated['allowed_emails'] ?? []))),
            'maintenance_message' => ! empty($validated['maintenance_message']) ? trim($validated['maintenance_message']) : null,
            'updated_by_user_id' => $actor->id,
        ]);

        $service->flushCache();

        AuditLogger::log(
            $actor->id,
            'feature_flag',
            $flag->id,
            'admin_create_feature_flag',
            null,
            "{$flag->key}:{$flag->access_mode}",
            "Menambahkan kontrol fitur {$flag->name} ({$flag->key}) dengan mode {$flag->access_mode}"
        );

        return response()->json([
            'message' => "Izin fitur {$flag->name} berhasil ditambahkan.",
            'feature_flag' => $flag,
        ], 201);
    }

    public function updateFeatureFlag(Request $request, FeatureFlag $featureFlag, FeatureFlagService $service): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120'],
            'description' => ['nullable', 'string', 'max:500'],
            'category' => ['sometimes', 'required', Rule::in(self::FEATURE_CATEGORIES)],
            'access_mode' => ['sometimes', 'required', Rule::in(['public', 'allowlist', 'disabled'])],
            'allowed_roles' => ['nullable', 'array'],
            'allowed_roles.*' => [Rule::in(self::ALL_ROLES)],
            'allowed_user_ids' => ['nullable', 'array'],
            'allowed_user_ids.*' => ['integer', 'exists:users,id'],
            'allowed_emails' => ['nullable', 'array'],
            'allowed_emails.*' => ['email:rfc', 'max:150'],
            'maintenance_message' => ['nullable', 'string', 'max:255'],
        ]);

        $oldMode = $featureFlag->access_mode;

        $payload = ['updated_by_user_id' => $actor->id];
        if (array_key_exists('name', $validated)) {
            $payload['name'] = trim($validated['name']);
        }
        if (array_key_exists('description', $validated)) {
            $payload['description'] = $validated['description'] !== null ? trim((string) $validated['description']) : null;
        }
        if (array_key_exists('category', $validated)) {
            $payload['category'] = $validated['category'];
        }
        if (array_key_exists('access_mode', $validated)) {
            $payload['access_mode'] = $validated['access_mode'];
        }
        if (array_key_exists('allowed_roles', $validated)) {
            $payload['allowed_roles'] = array_values(array_unique($validated['allowed_roles'] ?? []));
        }
        if (array_key_exists('allowed_user_ids', $validated)) {
            $payload['allowed_user_ids'] = array_values(array_unique(array_map('intval', $validated['allowed_user_ids'] ?? [])));
        }
        if (array_key_exists('allowed_emails', $validated)) {
            $payload['allowed_emails'] = array_values(array_unique(array_map(
                fn ($e) => mb_strtolower(trim((string) $e)),
                $validated['allowed_emails'] ?? []
            )));
        }
        if (array_key_exists('maintenance_message', $validated)) {
            $payload['maintenance_message'] = $validated['maintenance_message'] !== null && trim($validated['maintenance_message']) !== ''
                ? trim($validated['maintenance_message'])
                : null;
        }

        $featureFlag->forceFill($payload)->save();
        $service->flushCache();

        AuditLogger::log(
            $actor->id,
            'feature_flag',
            $featureFlag->id,
            'admin_update_feature_flag',
            "{$featureFlag->key}:{$oldMode}",
            "{$featureFlag->key}:{$featureFlag->access_mode}",
            sprintf(
                'Mengubah fitur %s (%s) menjadi %s (roles: %d, tester IDs: %d, tester emails: %d)',
                $featureFlag->name,
                $featureFlag->key,
                $featureFlag->access_mode,
                count($featureFlag->allowed_roles ?? []),
                count($featureFlag->allowed_user_ids ?? []),
                count($featureFlag->allowed_emails ?? [])
            )
        );

        return response()->json([
            'message' => "Pengaturan akses fitur {$featureFlag->name} berhasil disimpan.",
            'feature_flag' => $featureFlag->fresh(),
        ]);
    }

    public function destroyFeatureFlag(Request $request, FeatureFlag $featureFlag, FeatureFlagService $service): JsonResponse
    {
        $actor = $this->ensureAdmin($request->user());
        if (! $actor->isSuperAdmin()) {
            abort(403, 'Hanya Super Admin yang dapat menghapus konfigurasi feature flag.');
        }

        $key = $featureFlag->key;
        $name = $featureFlag->name;
        $id = $featureFlag->id;
        $featureFlag->delete();
        $service->flushCache();

        AuditLogger::log(
            $actor->id,
            'feature_flag',
            $id,
            'admin_delete_feature_flag',
            $key,
            null,
            "Menghapus feature flag {$name} ({$key})"
        );

        return response()->json([
            'message' => "Feature flag {$name} berhasil dihapus.",
        ]);
    }

    // =========================================================================
    // 3. GROWTH & FINANCIAL PROFIT ANALYTICS (MONTHLY / YEARLY)
    // =========================================================================

    public function analytics(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $granularity = $request->query('granularity') === 'yearly' ? 'yearly' : 'monthly';
        $now = now()->timezone('Asia/Jakarta');

        $buckets = [];
        if ($granularity === 'yearly') {
            $yearsCount = min(10, max(3, (int) $request->query('years', 5)));
            $startPeriod = $now->copy()->startOfYear()->subYears($yearsCount - 1);
            for ($i = 0; $i < $yearsCount; $i++) {
                $dt = $startPeriod->copy()->addYears($i);
                $key = $dt->format('Y');
                $buckets[$key] = [
                    'key' => $key,
                    'label' => $key,
                    'new_users' => 0,
                    'cumulative_users' => 0,
                    'voucher_claims' => 0,
                    'voucher_redeemed' => 0,
                    'voucher_revenue_gross' => 0,
                    'voucher_refunds' => 0,
                    'voucher_profit_net' => 0,
                    'topup_gross' => 0,
                    'topup_credited' => 0,
                    'topup_fee' => 0,
                    'topup_net' => 0,
                    'topup_count' => 0,
                ];
            }
        } else {
            $monthsCount = min(24, max(6, (int) $request->query('months', 12)));
            $startPeriod = $now->copy()->startOfMonth()->subMonths($monthsCount - 1);
            $monthShort = [1 => 'Jan', 2 => 'Feb', 3 => 'Mar', 4 => 'Apr', 5 => 'Mei', 6 => 'Jun', 7 => 'Jul', 8 => 'Agu', 9 => 'Sep', 10 => 'Okt', 11 => 'Nov', 12 => 'Des'];
            for ($i = 0; $i < $monthsCount; $i++) {
                $dt = $startPeriod->copy()->addMonths($i);
                $key = $dt->format('Y-m');
                $buckets[$key] = [
                    'key' => $key,
                    'label' => $monthShort[(int) $dt->format('n')].' '.$dt->format('y'),
                    'new_users' => 0,
                    'cumulative_users' => 0,
                    'voucher_claims' => 0,
                    'voucher_redeemed' => 0,
                    'voucher_revenue_gross' => 0,
                    'voucher_refunds' => 0,
                    'voucher_profit_net' => 0,
                    'topup_gross' => 0,
                    'topup_credited' => 0,
                    'topup_fee' => 0,
                    'topup_net' => 0,
                    'topup_count' => 0,
                ];
            }
        }

        $startUtc = $startPeriod->copy()->utc();
        $formatKey = fn (Carbon $dt): string => $granularity === 'yearly'
            ? $dt->copy()->timezone('Asia/Jakarta')->format('Y')
            : $dt->copy()->timezone('Asia/Jakarta')->format('Y-m');

        // 1) Users growth (database-agnostic PHP bucketing — PostgreSQL & SQLite 100% compatible)
        $usersBeforeStart = User::whereNull('deleted_at')
            ->where('account_status', '!=', 'deleted')
            ->where('created_at', '<', $startUtc)
            ->count();

        $usersInRange = User::whereNull('deleted_at')
            ->where('account_status', '!=', 'deleted')
            ->where('created_at', '>=', $startUtc)
            ->get(['id', 'created_at']);

        foreach ($usersInRange as $u) {
            if ($u->created_at) {
                $k = $formatKey($u->created_at);
                if (isset($buckets[$k])) {
                    $buckets[$k]['new_users']++;
                }
            }
        }

        $runningUsers = $usersBeforeStart;
        foreach ($buckets as $k => $row) {
            $runningUsers += $row['new_users'];
            $buckets[$k]['cumulative_users'] = $runningUsers;
        }

        // 2) Voucher claims & redemptions
        $vouchersInRange = Voucher::where('created_at', '>=', $startUtc)
            ->get(['id', 'status', 'created_at', 'redeemed_at']);

        foreach ($vouchersInRange as $v) {
            if ($v->created_at) {
                $k = $formatKey($v->created_at);
                if (isset($buckets[$k])) {
                    $buckets[$k]['voucher_claims']++;
                }
            }
            if ($v->status === 'used') {
                $redeemDt = $v->redeemed_at ?? $v->created_at;
                if ($redeemDt) {
                    $rk = $formatKey($redeemDt);
                    if (isset($buckets[$rk])) {
                        $buckets[$rk]['voucher_redeemed']++;
                    }
                }
            }
        }

        // 3) Voucher purchase / claim profit from immutable wallet_transactions (debit - refund)
        $txInRange = WalletTransaction::where('created_at', '>=', $startUtc)
            ->whereIn('type', ['debit', 'refund'])
            ->get(['type', 'amount', 'created_at']);

        foreach ($txInRange as $tx) {
            if (! $tx->created_at) {
                continue;
            }
            $k = $formatKey($tx->created_at);
            if (! isset($buckets[$k])) {
                continue;
            }
            if ($tx->type === 'debit') {
                $buckets[$k]['voucher_revenue_gross'] += abs((int) $tx->amount);
            } elseif ($tx->type === 'refund') {
                $buckets[$k]['voucher_refunds'] += abs((int) $tx->amount);
            }
        }

        foreach ($buckets as $k => $row) {
            $buckets[$k]['voucher_profit_net'] = max(0, $row['voucher_revenue_gross'] - $row['voucher_refunds']);
        }

        // 4) Top-up saldo net revenue from wallet_topups (paid)
        $paidTopupsInRange = WalletTopup::where('status', 'paid')
            ->whereRaw('COALESCE(paid_at, created_at) >= ?', [$startUtc])
            ->get(['amount', 'fee', 'total_payment', 'net_amount', 'paid_at', 'created_at']);

        foreach ($paidTopupsInRange as $tp) {
            $dt = $tp->paid_at ?? $tp->created_at;
            if (! $dt) {
                continue;
            }
            $k = $formatKey($dt);
            if (! isset($buckets[$k])) {
                continue;
            }
            $gross = (int) ($tp->total_payment > 0 ? $tp->total_payment : $tp->amount);
            $fee = max(0, (int) $tp->fee);
            $net = (int) ($tp->net_amount > 0 ? $tp->net_amount : max(0, $gross - $fee));

            $buckets[$k]['topup_gross'] += $gross;
            $buckets[$k]['topup_credited'] += (int) $tp->amount;
            $buckets[$k]['topup_fee'] += $fee;
            $buckets[$k]['topup_net'] += $net;
            $buckets[$k]['topup_count']++;
        }

        // All-time KPIs
        $nonDeletedUsers = User::whereNull('deleted_at')->where('account_status', '!=', 'deleted');
        $totalUsers = (clone $nonDeletedUsers)->count();
        $activeUsers = (clone $nonDeletedUsers)->where('account_status', 'active')->count();
        $suspendedUsers = (clone $nonDeletedUsers)->where('account_status', 'suspended')->count();
        $bannedUsers = (clone $nonDeletedUsers)->where('account_status', 'banned')->count();
        $totalWalletBalance = (int) (clone $nonDeletedUsers)->sum('wallet_balance');

        $thisMonthStart = $now->copy()->startOfMonth()->utc();
        $lastMonthStart = $now->copy()->subMonth()->startOfMonth()->utc();
        $thisYearStart = $now->copy()->startOfYear()->utc();
        $lastYearStart = $now->copy()->subYear()->startOfYear()->utc();

        $newUsersThisMonth = (clone $nonDeletedUsers)->where('created_at', '>=', $thisMonthStart)->count();
        $newUsersLastMonth = (clone $nonDeletedUsers)
            ->where('created_at', '>=', $lastMonthStart)
            ->where('created_at', '<', $thisMonthStart)
            ->count();
        $momGrowthPct = $newUsersLastMonth > 0
            ? round((($newUsersThisMonth - $newUsersLastMonth) / $newUsersLastMonth) * 100, 1)
            : ($newUsersThisMonth > 0 ? 100.0 : 0.0);

        $newUsersThisYear = (clone $nonDeletedUsers)->where('created_at', '>=', $thisYearStart)->count();
        $newUsersLastYear = (clone $nonDeletedUsers)
            ->where('created_at', '>=', $lastYearStart)
            ->where('created_at', '<', $thisYearStart)
            ->count();
        $yoyGrowthPct = $newUsersLastYear > 0
            ? round((($newUsersThisYear - $newUsersLastYear) / $newUsersLastYear) * 100, 1)
            : ($newUsersThisYear > 0 ? 100.0 : 0.0);

        // Voucher profit all-time
        $voucherRevenueGross = (int) WalletTransaction::where('type', 'debit')
            ->get(['amount'])
            ->sum(fn ($t) => abs((int) $t->amount));
        $voucherRefunds = (int) WalletTransaction::where('type', 'refund')
            ->get(['amount'])
            ->sum(fn ($t) => abs((int) $t->amount));
        $voucherProfitNet = max(0, $voucherRevenueGross - $voucherRefunds);

        // Top-up net all-time
        $allPaidTopups = WalletTopup::where('status', 'paid')->get(['amount', 'fee', 'total_payment', 'net_amount']);
        $topupGrossTotal = 0;
        $topupCreditedTotal = 0;
        $topupFeeTotal = 0;
        $topupNetTotal = 0;
        foreach ($allPaidTopups as $tp) {
            $gross = (int) ($tp->total_payment > 0 ? $tp->total_payment : $tp->amount);
            $fee = max(0, (int) $tp->fee);
            $net = (int) ($tp->net_amount > 0 ? $tp->net_amount : max(0, $gross - $fee));
            $topupGrossTotal += $gross;
            $topupCreditedTotal += (int) $tp->amount;
            $topupFeeTotal += $fee;
            $topupNetTotal += $net;
        }
        $topupPaidCount = $allPaidTopups->count();
        $topupPendingCount = WalletTopup::where('status', 'pending')->count();

        $roleBreakdown = (clone $nonDeletedUsers)
            ->selectRaw('role, COUNT(*) as total')
            ->groupBy('role')
            ->pluck('total', 'role')
            ->map(fn ($v) => (int) $v)
            ->all();

        $securityBlocks30d = AuditLog::where('entity_type', 'security')
            ->where('created_at', '>=', now()->subDays(30))
            ->count();

        $activeSessionsCount = RefreshToken::whereNull('revoked_at')
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->count();

        $disabledFeaturesCount = FeatureFlag::where('access_mode', 'disabled')->count();
        $allowlistFeaturesCount = FeatureFlag::where('access_mode', 'allowlist')->count();

        $systemLogsStats = $this->readSanitizedSystemLogs('ERROR', '', 20);

        return response()->json([
            'granularity' => $granularity,
            'kpi' => [
                'total_users' => $totalUsers,
                'active_users' => $activeUsers,
                'suspended_users' => $suspendedUsers,
                'banned_users' => $bannedUsers,
                'new_users_this_month' => $newUsersThisMonth,
                'new_users_last_month' => $newUsersLastMonth,
                'user_growth_mom_pct' => $momGrowthPct,
                'new_users_this_year' => $newUsersThisYear,
                'new_users_last_year' => $newUsersLastYear,
                'user_growth_yoy_pct' => $yoyGrowthPct,
                'voucher_claims_total' => Voucher::count(),
                'voucher_redeemed_total' => Voucher::where('status', 'used')->count(),
                'voucher_revenue_gross' => $voucherRevenueGross,
                'voucher_refunds' => $voucherRefunds,
                'voucher_profit_net' => $voucherProfitNet,
                'topup_gross_total' => $topupGrossTotal,
                'topup_credited_total' => $topupCreditedTotal,
                'topup_gateway_fee_total' => $topupFeeTotal,
                'topup_net_total' => $topupNetTotal,
                'topup_paid_count' => $topupPaidCount,
                'topup_pending_count' => $topupPendingCount,
                'total_user_wallet_balance' => $totalWalletBalance,
                'payout_enabled' => false,
                'payout_policy_note' => 'Saldo member GRATOZ bersifat closed-loop (non-payout / tidak menerima penarikan ke rekening atau e-wallet user), khusus digunakan untuk klaim voucher di ekosistem GRATOZ.',
                'total_partners' => Partner::count(),
                'active_partners' => Partner::where('status', 'active')->count(),
            ],
            'developer_telemetry' => [
                'security_blocks_30d' => $securityBlocks30d,
                'active_sessions_count' => $activeSessionsCount,
                'disabled_features_count' => $disabledFeaturesCount,
                'allowlist_features_count' => $allowlistFeaturesCount,
                'recent_error_logs_count' => $systemLogsStats['error_count'],
                'db_driver' => (string) config('database.default'),
                'app_env' => (string) config('app.env'),
                'php_version' => PHP_VERSION,
                'laravel_version' => app()->version(),
            ],
            'role_breakdown' => $roleBreakdown,
            'series' => array_values($buckets),
        ]);
    }

    // =========================================================================
    // 4. SANITIZED SYSTEM / DEVELOPER LOG MONITOR (READ-ONLY)
    // =========================================================================

    public function systemLogs(Request $request): JsonResponse
    {
        $this->ensureAdmin($request->user());

        $level = strtoupper(trim((string) $request->query('level', 'ALL')));
        if (! in_array($level, ['ALL', 'EMERGENCY', 'ALERT', 'CRITICAL', 'ERROR', 'WARNING', 'NOTICE', 'INFO', 'DEBUG'], true)) {
            $level = 'ALL';
        }
        $q = trim((string) $request->query('q', ''));
        $limit = min(200, max(10, (int) $request->query('limit', 80)));

        $result = $this->readSanitizedSystemLogs($level, $q, $limit);

        return response()->json($result);
    }

    /**
     * Tail & redact the last 200 KB of storage/logs/laravel.log safely for Admin/Dev inspection.
     *
     * @return array<string, mixed>
     */
    private function readSanitizedSystemLogs(string $levelFilter, string $search, int $limit): array
    {
        $logPath = storage_path('logs/laravel.log');
        if (! File::exists($logPath) || ! File::isReadable($logPath)) {
            return [
                'entries' => [],
                'file_size_bytes' => 0,
                'error_count' => 0,
                'warning_count' => 0,
                'info_count' => 0,
            ];
        }

        $fileSize = (int) File::size($logPath);
        $maxBytes = 200 * 1024;
        $fh = @fopen($logPath, 'rb');
        if (! $fh) {
            return [
                'entries' => [],
                'file_size_bytes' => $fileSize,
                'error_count' => 0,
                'warning_count' => 0,
                'info_count' => 0,
            ];
        }

        if ($fileSize > $maxBytes) {
            fseek($fh, -$maxBytes, SEEK_END);
        }
        $raw = (string) fread($fh, $maxBytes);
        fclose($fh);

        $lines = preg_split("/\r\n|\n|\r/", $raw) ?: [];
        $parsed = [];
        $current = null;

        foreach ($lines as $line) {
            if (preg_match('/^\[(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\]\s+([a-zA-Z0-9_-]+)\.([A-Z]+):\s*(.*)$/', $line, $m)) {
                if ($current !== null) {
                    $parsed[] = $current;
                }
                $current = [
                    'timestamp' => $m[1],
                    'environment' => $m[2],
                    'level' => strtoupper($m[3]),
                    'message' => $this->redactSecrets($m[4]),
                ];
            } elseif ($current !== null && strlen($current['message']) < 600) {
                $trimmed = trim($line);
                if ($trimmed !== '' && ! str_starts_with($trimmed, '#')) {
                    $current['message'] = mb_substr($current['message'].' '.$this->redactSecrets($trimmed), 0, 600);
                }
            }
        }
        if ($current !== null) {
            $parsed[] = $current;
        }

        $parsed = array_reverse($parsed);

        $errorCount = 0;
        $warningCount = 0;
        $infoCount = 0;
        foreach ($parsed as $entry) {
            if (in_array($entry['level'], ['EMERGENCY', 'ALERT', 'CRITICAL', 'ERROR'], true)) {
                $errorCount++;
            } elseif ($entry['level'] === 'WARNING') {
                $warningCount++;
            } else {
                $infoCount++;
            }
        }

        $filtered = array_values(array_filter($parsed, function (array $entry) use ($levelFilter, $search): bool {
            if ($levelFilter !== 'ALL') {
                if ($levelFilter === 'ERROR') {
                    if (! in_array($entry['level'], ['EMERGENCY', 'ALERT', 'CRITICAL', 'ERROR'], true)) {
                        return false;
                    }
                } elseif ($entry['level'] !== $levelFilter) {
                    return false;
                }
            }
            if ($search !== '') {
                $needle = mb_strtolower($search);
                if (! str_contains(mb_strtolower($entry['message']), $needle) && ! str_contains(mb_strtolower($entry['timestamp']), $needle)) {
                    return false;
                }
            }

            return true;
        }));

        return [
            'entries' => array_slice($filtered, 0, $limit),
            'file_size_bytes' => $fileSize,
            'error_count' => $errorCount,
            'warning_count' => $warningCount,
            'info_count' => $infoCount,
        ];
    }

    private function redactSecrets(string $text): string
    {
        $patterns = [
            '/Bearer\s+[A-Za-z0-9\-_.|+=\/]+/i' => 'Bearer [REDACTED]',
            '/grz_rt_[A-Za-z0-9]+/i' => 'grz_rt_[REDACTED]',
            '/(password|secret|token|api_key|authorization|cookie)["\']?\s*[:=]\s*["\']?[^"\'\s,}]+/i' => '$1=[REDACTED]',
        ];

        $redacted = preg_replace(array_keys($patterns), array_values($patterns), $text);

        return is_string($redacted) ? mb_substr($redacted, 0, 500) : '';
    }

    // =========================================================================
    // HELPERS
    // =========================================================================

    private function ensureAdmin(User $user): User
    {
        if (! $user->isAdmin()) {
            abort(403, 'Akses ditolak. Hanya Admin atau Super Admin GRATOZ yang dapat mengakses modul ini.');
        }

        return $user;
    }

    private function assertCanManageTarget(User $actor, User $target, string $verb): void
    {
        if ($target->isSuperAdmin() && ! $actor->isSuperAdmin()) {
            abort(403, "Hanya Super Admin yang dapat {$verb} akun Super Admin.");
        }
    }

    private function revokeAllUserSessions(User $user): void
    {
        $user->tokens()->delete();
        RefreshToken::where('user_id', $user->id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);
    }

    /**
     * @return array<string, mixed>
     */
    private function serializeManagedUser(User $u): array
    {
        return [
            'id' => $u->id,
            'uid' => $u->uid,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'member_number' => $u->member_number,
            'city' => $u->city,
            'is_verified' => (bool) $u->is_verified,
            'email_verified' => $u->email_verified_at !== null,
            'account_status' => $u->account_status ?? 'active',
            'suspended_until' => $u->suspended_until?->toIso8601String(),
            'banned_at' => $u->banned_at?->toIso8601String(),
            'ban_reason' => $u->ban_reason,
            'risk_note' => $u->risk_note,
            'wallet_balance' => (int) ($u->wallet_balance ?? 0),
            'vouchers_count' => (int) ($u->vouchers_count ?? 0),
            'owned_partners_count' => (int) ($u->owned_partners_count ?? 0),
            'auth_provider' => $u->auth_provider ?? 'local',
            'created_at' => $u->created_at?->toIso8601String(),
            'deleted_at' => $u->deleted_at?->toIso8601String(),
        ];
    }
}
