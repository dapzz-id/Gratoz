<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\OtpCode;
use App\Models\Partner;
use App\Models\PartnerBranch;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function requestOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:150'],
            'name' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:80'],
        ]);

        $identifier = trim($validated['identifier']);
        $channel = str_contains($identifier, '@') ? 'email' : 'phone';
        $code = (string) random_int(100000, 999999);

        OtpCode::where('identifier', $identifier)
            ->whereNull('consumed_at')
            ->delete();

        OtpCode::create([
            'identifier' => $identifier,
            'channel' => $channel,
            'code' => $code,
            'expires_at' => now()->addMinutes(10),
        ]);

        return response()->json([
            'message' => 'Kode OTP berhasil dikirim. Tidak memerlukan unggah KTP.',
            'channel' => $channel,
            'identifier' => $identifier,
            'expires_in_seconds' => 600,
            // Provided in local/demo mode so OTP flow can be tested interactively without external SMS gateway
            'demo_otp' => $code,
        ]);
    }

    public function verifyOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:150'],
            'code' => ['required', 'string', 'size:6'],
            'name' => ['nullable', 'string', 'max:120'],
            'city' => ['nullable', 'string', 'max:80'],
        ]);

        $identifier = trim($validated['identifier']);

        $otp = OtpCode::where('identifier', $identifier)
            ->where('code', $validated['code'])
            ->whereNull('consumed_at')
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (! $otp) {
            throw ValidationException::withMessages([
                'code' => ['Kode OTP tidak valid atau sudah kedaluwarsa.'],
            ]);
        }

        $otp->update(['consumed_at' => now()]);

        $isEmail = str_contains($identifier, '@');
        $user = User::where($isEmail ? 'email' : 'phone', $identifier)->first();

        if (! $user) {
            $user = User::create([
                'name' => ($validated['name'] ?? null) ?: 'Member GRATOZ',
                'email' => $isEmail ? $identifier : null,
                'phone' => $isEmail ? null : $identifier,
                'role' => 'member',
                'city' => ($validated['city'] ?? null) ?: 'Bekasi',
                'is_verified' => true,
                'privacy_consent_at' => now(),
            ]);

            AppNotification::create([
                'user_id' => $user->id,
                'type' => 'system',
                'title' => 'Selamat datang di GRATOZ!',
                'body' => 'Akun member Anda aktif secara instan tanpa KTP. Mulai jelajahi penawaran FOOD & FUN gratis.',
                'data' => [],
            ]);
        }

        if ($user->account_status === 'suspended') {
            throw ValidationException::withMessages([
                'identifier' => ['Akun Anda sedang ditangguhkan oleh Admin GRATOZ. Hubungi Pusat Bantuan.'],
            ]);
        }

        $token = $user->createToken('gratoz-spa')->plainTextToken;

        return response()->json([
            'message' => 'Login OTP berhasil.',
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = trim($validated['identifier']);
        $user = User::where('email', $identifier)
            ->orWhere('phone', $identifier)
            ->first();

        if (! $user || ! $user->password || ! Hash::check($validated['password'], $user->password)) {
            throw ValidationException::withMessages([
                'identifier' => ['Email/nomor HP atau kata sandi tidak sesuai.'],
            ]);
        }

        if ($user->account_status === 'suspended') {
            throw ValidationException::withMessages([
                'identifier' => ['Akun Anda sedang ditangguhkan oleh Admin GRATOZ.'],
            ]);
        }

        $token = $user->createToken('gratoz-spa')->plainTextToken;

        return response()->json([
            'message' => 'Berhasil masuk ke GRATOZ.',
            'token' => $token,
            'user' => $this->formatUser($user),
        ]);
    }

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email', 'max:150', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:30', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:6'],
            'city' => ['nullable', 'string', 'max:80'],
            'account_type' => ['nullable', 'in:member,partner'],
            'business_name' => ['required_if:account_type,partner', 'nullable', 'string', 'max:150'],
            'business_type' => ['nullable', 'string', 'max:80'],
            'category_focus' => ['nullable', 'in:food,fun,both'],
            'branch_address' => ['nullable', 'string', 'max:255'],
        ]);

        if (empty($validated['email']) && empty($validated['phone'])) {
            throw ValidationException::withMessages([
                'email' => ['Masukkan minimal email atau nomor HP aktif.'],
            ]);
        }

        $isPartner = ($validated['account_type'] ?? 'member') === 'partner';

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'] ?? null,
            'phone' => $validated['phone'] ?? null,
            'password' => Hash::make($validated['password']),
            'role' => $isPartner ? 'partner_owner' : 'member',
            'city' => $validated['city'] ?? 'Bekasi',
            'is_verified' => true,
            'privacy_consent_at' => now(),
        ]);

        if ($isPartner) {
            $slug = Str::slug($validated['business_name']) . '-' . Str::lower(Str::random(4));
            $partner = Partner::create([
                'owner_id' => $user->id,
                'name' => $validated['business_name'],
                'slug' => $slug,
                'category_focus' => $validated['category_focus'] ?? 'food',
                'business_type' => $validated['business_type'] ?? 'Restoran',
                'description' => 'Mitra usaha baru di ekosistem GRATOZ.',
                'phone' => $validated['phone'] ?? null,
                'status' => 'active',
            ]);

            PartnerBranch::create([
                'partner_id' => $partner->id,
                'name' => $validated['business_name'] . ' — Cabang Utama',
                'branch_code' => 'GRZ-' . random_int(10000, 99999),
                'address' => ($validated['branch_address'] ?? null) ?: 'Jl. Utama Kota ' . ($validated['city'] ?? 'Bekasi'),
                'city' => $validated['city'] ?? 'Bekasi',
                'operating_hours' => '10:00 - 22:00',
                'latitude' => -6.2416,
                'longitude' => 106.9924,
                'distance_km' => 1.0,
                'is_active' => true,
            ]);

            AuditLogger::log($user->id, 'partner', $partner->id, 'partner_registered', null, 'active', 'Pendaftaran mitra mandiri');
        }

        AppNotification::create([
            'user_id' => $user->id,
            'type' => 'system',
            'title' => $isPartner ? 'Akun GRATOZ Business aktif!' : 'Selamat datang di GRATOZ!',
            'body' => $isPartner
                ? 'Anda kini dapat membuat penawaran gratis dan memverifikasi voucher member.'
                : 'Akun member aktif tanpa perlu unggah KTP. Nikmati manfaat FOOD & FUN lintas gerai.',
            'data' => [],
        ]);

        $token = $user->createToken('gratoz-spa')->plainTextToken;

        return response()->json([
            'message' => 'Pendaftaran berhasil.',
            'token' => $token,
            'user' => $this->formatUser($user),
        ], 201);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json([
            'user' => $this->formatUser($request->user()),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'city' => ['sometimes', 'string', 'max:80'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:30', 'unique:users,phone,' . $user->id],
        ]);

        $user->update($validated);

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:4096'],
        ]);

        $user = $request->user();
        $file = $request->file('avatar');
        $dir = public_path('uploads/avatars');
        File::ensureDirectoryExists($dir);

        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $filename = 'avatar-' . $user->id . '-' . time() . '-' . Str::lower(Str::random(6)) . '.' . $ext;
        $file->move($dir, $filename);

        if ($user->avatar_url && str_contains($user->avatar_url, '/uploads/avatars/')) {
            $oldName = basename(parse_url($user->avatar_url, PHP_URL_PATH) ?: '');
            if ($oldName && File::exists($dir . DIRECTORY_SEPARATOR . $oldName)) {
                File::delete($dir . DIRECTORY_SEPARATOR . $oldName);
            }
        }

        $publicUrl = $request->getSchemeAndHttpHost() . '/uploads/avatars/' . $filename;
        $user->update(['avatar_url' => $publicUrl]);

        return response()->json([
            'message' => 'Foto profil berhasil diperbarui.',
            'avatar_url' => $publicUrl,
            'user' => $this->formatUser($user->fresh()),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Berhasil keluar dari akun.',
        ]);
    }

    private function formatUser(User $user): array
    {
        if ($user->role === 'member' && ! $user->member_number) {
            $user->forceFill([
                'member_number' => 'GRZ-M-' . str_pad((string) $user->id, 5, '0', STR_PAD_LEFT),
            ])->saveQuietly();
        }

        $user->loadMissing([
            'ownedPartners:id,owner_id,name,slug,business_type,logo_url,cover_url,status',
            'staffAssignment.partner:id,name,logo_url,cover_url',
            'staffAssignment.branch:id,name,branch_code',
        ]);

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'phone' => $user->phone,
            'role' => $user->role,
            'member_number' => $user->member_number,
            'city' => $user->city,
            'avatar_url' => $user->avatar_url,
            'is_verified' => $user->is_verified,
            'account_status' => $user->account_status ?? 'active',
            'privacy_consent_at' => $user->privacy_consent_at,
            'owned_partners' => $user->ownedPartners,
            'staff_assignment' => $user->staffAssignment,
        ];
    }
}
