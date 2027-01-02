<?php

namespace App\Models;

use App\Models\Concerns\HasUuidV7;
use App\Support\AntiFraud;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, HasUuidV7, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'canonical_email',
        'email_verified_at',
        'phone',
        'password',
        'role',
        'member_number',
        'city',
        'address',
        'latitude',
        'longitude',
        'avatar_url',
        'is_verified',
        'account_status',
        'privacy_consent_at',
        'terms_accepted_at',
        'privacy_consent_version',
        'terms_version',
        'privacy_consent_ip',
        'risk_note',
        'firebase_uid',
        'google_uid',
        'google_email',
        'facebook_uid',
        'facebook_email',
        'microsoft_uid',
        'microsoft_email',
        'github_uid',
        'github_email',
        'auth_provider',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'canonical_email',
        'privacy_consent_ip',
        'firebase_uid',
        'google_uid',
        'facebook_uid',
        'microsoft_uid',
        'github_uid',
    ];

    protected static function booted(): void
    {
        static::saving(function (User $user): void {
            $user->canonical_email = AntiFraud::canonicalEmail($user->email);
        });
    }

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'privacy_consent_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'is_verified' => 'boolean',
            'wallet_balance' => 'integer',
            'latitude' => 'float',
            'longitude' => 'float',
            'password' => 'hashed',
        ];
    }

    public function ownedPartners(): HasMany
    {
        return $this->hasMany(Partner::class, 'owner_id');
    }

    public function staffAssignment(): HasOne
    {
        return $this->hasOne(PartnerStaff::class, 'user_id')->where('is_active', true);
    }

    public function vouchers(): HasMany
    {
        return $this->hasMany(Voucher::class);
    }

    public function favorites(): HasMany
    {
        return $this->hasMany(Favorite::class);
    }

    public function appNotifications(): HasMany
    {
        return $this->hasMany(AppNotification::class, 'user_id');
    }

    public function supportTickets(): HasMany
    {
        return $this->hasMany(SupportTicket::class);
    }

    public function walletTopups(): HasMany
    {
        return $this->hasMany(WalletTopup::class);
    }

    public function walletTransactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class);
    }
}
