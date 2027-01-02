<?php

namespace App\Support;

final class AntiFraud
{
    /**
     * Common disposable / temporary throwaway email providers used for promo/voucher farming.
     *
     * @var array<int, string>
     */
    private const DISPOSABLE_DOMAINS = [
        '10minutemail.com',
        '10minutemail.net',
        '1secmail.com',
        '1secmail.net',
        '1secmail.org',
        '20minutemail.com',
        '33mail.com',
        'burnermail.io',
        'byom.de',
        'crazymailing.com',
        'discard.email',
        'dispostable.com',
        'dropmail.me',
        'emailfake.com',
        'emailondeck.com',
        'emailtemp.org',
        'fakemail.net',
        'generator.email',
        'getairmail.com',
        'getnada.com',
        'grr.la',
        'guerrillamail.biz',
        'guerrillamail.com',
        'guerrillamail.de',
        'guerrillamail.info',
        'guerrillamail.net',
        'guerrillamail.org',
        'guerrillamailblock.com',
        'harakirimail.com',
        'inboxbear.com',
        'inboxkitten.com',
        'jetable.org',
        'luxusmail.org',
        'mail-temporaire.fr',
        'mailcatch.com',
        'maildrop.cc',
        'mailinator.com',
        'mailnesia.com',
        'mailnull.com',
        'mailsac.com',
        'mintemail.com',
        'minuteinbox.com',
        'moakt.com',
        'mohmal.com',
        'mytemp.email',
        'nospam.ze.tc',
        'pokemail.net',
        'sharklasers.com',
        'smailpro.com',
        'spam4.me',
        'spamgourmet.com',
        'temp-mail.io',
        'temp-mail.org',
        'tempail.com',
        'tempmail.com',
        'tempmail.net',
        'tempmailo.com',
        'tempr.email',
        'throwawaymail.com',
        'tmailor.com',
        'tmpbox.net',
        'tmpmail.net',
        'tmpmail.org',
        'trashmail.com',
        'trashmail.net',
        'yopmail.com',
        'yopmail.fr',
        'yopmail.net',
    ];

    /**
     * Providers where "+tag" aliases resolve to the exact same mailbox.
     *
     * @var array<int, string>
     */
    private const PLUS_ALIAS_DOMAINS = [
        'gmail.com',
        'googlemail.com',
        'outlook.com',
        'hotmail.com',
        'live.com',
        'yahoo.com',
        'icloud.com',
        'me.com',
        'proton.me',
        'protonmail.com',
    ];

    public static function canonicalEmail(?string $email): ?string
    {
        if (! is_string($email)) {
            return null;
        }
        $clean = mb_strtolower(trim($email));
        if ($clean === '' || ! str_contains($clean, '@')) {
            return null;
        }

        [$local, $domain] = explode('@', $clean, 2);
        $local = trim($local);
        $domain = trim($domain);
        if ($local === '' || $domain === '') {
            return null;
        }

        if ($domain === 'googlemail.com') {
            $domain = 'gmail.com';
        }

        if (in_array($domain, self::PLUS_ALIAS_DOMAINS, true)) {
            $plusPos = strpos($local, '+');
            if ($plusPos !== false) {
                $local = substr($local, 0, $plusPos);
            }
        }

        if ($domain === 'gmail.com') {
            $local = str_replace('.', '', $local);
        }

        return $local !== '' ? "{$local}@{$domain}" : $clean;
    }

    public static function isDisposableEmail(?string $email): bool
    {
        if (! is_string($email) || ! str_contains($email, '@')) {
            return false;
        }
        $domain = mb_strtolower(trim((string) substr(strrchr($email, '@') ?: '', 1)));
        if ($domain === '') {
            return false;
        }

        foreach (self::DISPOSABLE_DOMAINS as $blocked) {
            if ($domain === $blocked || str_ends_with($domain, '.'.$blocked)) {
                return true;
            }
        }

        return false;
    }

    public static function hashDeviceId(?string $rawDeviceId): ?string
    {
        if (! is_string($rawDeviceId)) {
            return null;
        }
        $clean = trim($rawDeviceId);
        if (strlen($clean) < 16 || strlen($clean) > 128) {
            return null;
        }

        return hash_hmac('sha256', $clean, (string) config('app.key'));
    }
}
