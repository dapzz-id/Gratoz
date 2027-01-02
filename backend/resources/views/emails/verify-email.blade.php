<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Verifikasi Email GRATOZ</title>
</head>
<body style="margin:0;padding:0;background-color:#F4F8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1E293B;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F4F8F5;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#FFFFFF;border-radius:20px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background:linear-gradient(135deg,#044B2F,#087A4D);padding:24px 28px;color:#FFFFFF;">
              <h1 style="margin:0;font-size:20px;font-weight:800;letter-spacing:-0.01em;">GRATOZ</h1>
              <p style="margin:4px 0 0;font-size:12px;color:#D1FAE5;">Konfirmasi Alamat Email Akun Anda</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <p style="margin:0 0 12px;font-size:15px;font-weight:700;color:#0F172A;">
                Halo {{ $user->name }},
              </p>
              <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#475569;">
                Terima kasih telah mendaftar di GRATOZ. Untuk mengaktifkan akun Anda dan mulai menggunakan fitur GRATOZ, silakan verifikasi alamat email Anda dengan mengklik tombol di bawah ini:
              </p>
              <table role="presentation" cellspacing="0" cellpadding="0" style="margin:24px 0;">
                <tr>
                  <td align="center" bgcolor="#0B7A4B" style="border-radius:999px;">
                    <a href="{{ $verificationUrl }}"
                       style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:800;color:#FFFFFF;text-decoration:none;border-radius:999px;">
                      Verifikasi Email Sekarang
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:#64748B;">
                Tautan verifikasi ini berlaku selama <strong>24 jam</strong>. Jika tombol tidak berfungsi, salin dan buka tautan berikut di browser Anda:
              </p>
              <p style="margin:0 0 18px;font-size:12px;line-height:1.5;word-break:break-all;color:#0B7A4B;">
                <a href="{{ $verificationUrl }}" style="color:#0B7A4B;">{{ $verificationUrl }}</a>
              </p>
              <hr style="border:none;border-top:1px solid #E2E8F0;margin:20px 0;" />
              <p style="margin:0;font-size:11px;line-height:1.5;color:#94A3B8;">
                Jika Anda tidak merasa mendaftar di GRATOZ, Anda dapat mengabaikan email ini dengan aman.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
