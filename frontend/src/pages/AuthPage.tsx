import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Percent,
  Phone,
  RotateCw,
  ShieldCheck,
  Smartphone,
  User as UserIcon,
  UserPlus,
  Utensils,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CustomSelect } from '../components/CustomSelect';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

function GratozSmileWordmark({
  compact = false,
  hideTagline = false,
}: {
  compact?: boolean;
  hideTagline?: boolean;
}) {
  return (
    <div className={`inline-flex flex-col select-none leading-none ${hideTagline ? 'items-center' : 'items-start'}`}>
      <div className="flex flex-col items-center">
        <span
          className={`font-black tracking-tight text-[#044B2F] ${
            compact ? 'text-[26px]' : 'text-[34px]'
          }`}
        >
          GRATOZ
        </span>
        {/* Signature golden smile curve under wordmark matching reference image */}
        <svg
          width={compact ? 94 : 122}
          height={compact ? 11 : 13}
          viewBox="0 0 110 14"
          fill="none"
          className="-mt-1"
          aria-hidden="true"
        >
          <path
            d="M12 3C34 12.5 76 12.5 98 3"
            stroke="#F5B700"
            strokeWidth="4.8"
            strokeLinecap="round"
          />
        </svg>
      </div>
      {!hideTagline && (
        <span
          className={`font-bold text-slate-800 tracking-tight ${
            compact ? 'text-[10.5px] mt-0.5' : 'text-xs mt-1'
          }`}
        >
          Pengen Gratis, buka Gratoz
        </span>
      )}
    </div>
  );
}

function OtpPhoneIllustration() {
  return (
    <svg
      viewBox="0 0 172 146"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-[152px] h-[128px] shrink-0"
      aria-hidden="true"
    >
      {/* Soft warm glow circle behind phone */}
      <circle cx="88" cy="76" r="50" fill="#FFF4C4" fillOpacity="0.85" />

      {/* Ground shadow */}
      <ellipse cx="94" cy="134" rx="44" ry="5.5" fill="#0B7A4B" fillOpacity="0.16" />

      {/* Decorative green leaves behind left & right */}
      <path d="M56 126C36 122 22 108 18 92C36 96 50 108 56 126Z" fill="#52B768" />
      <path d="M60 128C44 114 36 96 36 80C50 92 58 110 60 128Z" fill="#2F9E4F" />
      <path d="M124 124C144 118 158 102 162 84C144 90 130 104 124 124Z" fill="#52B768" />
      <path d="M120 126C136 112 144 94 142 78C128 92 120 108 120 126Z" fill="#2F9E4F" />

      {/* Tilted green smartphone */}
      <g transform="translate(52, 10) rotate(-11 38 60)">
        <rect x="6" y="4" width="66" height="114" rx="14" fill="#044B2F" />
        <rect x="10" y="8" width="58" height="106" rx="11" fill="#F0FAF5" stroke="#0E9F6E" strokeWidth="1.5" />
        {/* Top notch */}
        <rect x="29" y="12" width="20" height="4" rx="2" fill="#044B2F" />

        {/* Inner light circle */}
        <circle cx="39" cy="62" r="24" fill="#FFFFFF" />

        {/* Envelope back & blue inner flap */}
        <path d="M17 58L39 42L61 58V92C61 95 59 97 56 97H22C19 97 17 95 17 92V58Z" fill="#F5B700" />
        <path d="M19 59L39 46L59 59H19Z" fill="#38BDF8" fillOpacity="0.8" />

        {/* White OTP code card sticking out of envelope */}
        <rect x="20" y="54" width="38" height="18" rx="4" fill="#FFFFFF" stroke="#0B7A4B" strokeWidth="1.4" />
        <rect x="23" y="57" width="32" height="12" rx="2.5" fill="#0B7A4B" />
        <text
          x="39"
          y="66.2"
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="7.5"
          fontWeight="800"
          fontFamily="monospace"
          letterSpacing="0.8"
        >
          123456
        </text>

        {/* Golden envelope front flaps */}
        <path d="M17 61L39 78L61 61V92C61 95 59 97 56 97H22C19 97 17 95 17 92V61Z" fill="#FBBF24" />
        <path d="M17 94L39 76L61 94" stroke="#EAB308" strokeWidth="1.6" />
        <path d="M17 61L39 78L61 61" stroke="#FEF08A" strokeWidth="1.5" />
      </g>

      {/* Golden sparkles left of envelope */}
      <path d="M40 50L46 56" stroke="#F5B700" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M35 61L43 63" stroke="#F5B700" strokeWidth="2.8" strokeLinecap="round" />
      <path d="M48 44L50 51" stroke="#F5B700" strokeWidth="2.6" strokeLinecap="round" />

      {/* Golden OTP speech bubble top-right */}
      <g transform="translate(106, 22)">
        <rect x="0" y="0" width="52" height="27" rx="13.5" fill="#FFD23F" />
        <path d="M18 24L13 33L26 25Z" fill="#FFD23F" />
        <text
          x="26"
          y="18"
          textAnchor="middle"
          fill="#044B2F"
          fontSize="13.5"
          fontWeight="900"
          fontFamily="sans-serif"
          letterSpacing="0.5"
        >
          OTP
        </text>
      </g>
    </svg>
  );
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3c-1.07.72-2.45 1.15-4.05 1.15-3.12 0-5.77-2.11-6.72-4.96H1.28v3.09A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.28A7.21 7.21 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.37l4-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.63l4 3.09c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
    </svg>
  );
}

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithPassword, requestOtp, verifyOtp, registerAccount, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isRegisterRoute = location.pathname === '/register';
  const [authTab, setAuthTab] = useState<'login' | 'register'>(
    isRegisterRoute ? 'register' : 'login'
  );
  const [loginMethod, setLoginMethod] = useState<'password' | 'otp'>('password');

  useEffect(() => {
    if (location.pathname === '/register') {
      setAuthTab('register');
    } else {
      setAuthTab('login');
    }
  }, [location.pathname]);

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);

  // OTP state
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);

  useEffect(() => {
    if (!otpSent || otpCountdown <= 0) return;
    const t = window.setInterval(() => {
      setOtpCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [otpSent, otpCountdown]);

  // Register state
  const [regAccountType, setRegAccountType] = useState<'member' | 'partner'>('member');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCity, setRegCity] = useState('Bekasi');
  const [regBusinessName, setRegBusinessName] = useState('');
  const [regBusinessType, setRegBusinessType] = useState('Restoran');
  const [regCategoryFocus, setRegCategoryFocus] = useState<'food' | 'fun' | 'both'>('food');
  const [regAddress, setRegAddress] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await loginWithPassword(identifier, password);
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      if (loggedUser.role === 'partner_owner' || loggedUser.role === 'partner_staff') {
        navigate('/business');
      } else if (loggedUser.role === 'marketing') {
        navigate('/marketing');
      } else if (loggedUser.role === 'management') {
        navigate('/management');
      } else if (loggedUser.role === 'admin') {
        navigate('/admin');
      } else {
        navigate('/');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Login gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await requestOtp(otpIdentifier, otpName);
      setOtpSent(true);
      setOtpCode('');
      setOtpCountdown(res.expires_in_seconds ?? 300);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim OTP', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!otpIdentifier.trim()) return;
    setSubmitting(true);
    try {
      const res = await requestOtp(otpIdentifier, otpName);
      setOtpCode('');
      setOtpCountdown(res.expires_in_seconds ?? 300);
      showToast('Kode OTP baru telah dikirim.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim ulang OTP', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const formatOtpTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await verifyOtp(otpIdentifier, otpCode, otpName);
      showToast('Selamat datang di GRATOZ!', 'success');
      navigate('/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verifikasi OTP gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const created = await registerAccount({
        name: regName,
        email: regEmail || null,
        phone: regPhone || null,
        password: regPassword,
        city: regCity,
        account_type: regAccountType,
        business_name: regAccountType === 'partner' ? regBusinessName : null,
        business_type: regBusinessType,
        category_focus: regCategoryFocus,
        branch_address: regAddress,
      });
      showToast('Pendaftaran berhasil!', 'success');
      navigate(created.role === 'partner_owner' ? '/business' : '/');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pendaftaran gagal', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSocialPlaceholder = (provider: 'Google' | 'Apple') => {
    showToast(
      `Masuk dengan ${provider} segera hadir. Silakan gunakan Nomor HP/Email atau OTP terlebih dahulu.`,
      'info'
    );
  };

  const authCardContent = (
    <div className="space-y-4">
      {/* Top Segmented Tabs matching reference image */}
      <div className="bg-[#F3F5F7] p-1 rounded-full grid grid-cols-2 gap-1">
        <button
          type="button"
          onClick={() => {
            setAuthTab('login');
            setLoginMethod('password');
          }}
          className={`gratoz-press py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            authTab === 'login'
              ? 'bg-[#044B2F] text-white shadow-sm'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <UserIcon className="w-4 h-4" />
          <span>Masuk (Member)</span>
        </button>
        <button
          type="button"
          onClick={() => setAuthTab('register')}
          className={`gratoz-press py-2.5 px-3 rounded-full text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            authTab === 'register'
              ? 'bg-[#044B2F] text-white shadow-sm'
              : 'text-slate-700 hover:text-slate-900'
          }`}
        >
          <UserPlus className="w-4 h-4" />
          <span>Daftar Baru</span>
        </button>
      </div>

      {/* LOGIN TAB */}
      {authTab === 'login' && loginMethod === 'password' && (
        <form key="login-pwd" onSubmit={handlePasswordLogin} className="gratoz-page-enter space-y-3.5">
          <div>
            <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
              Nomor HP / Email
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Contoh: 0812 3456 7890"
                className="w-full pl-11 pr-4 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan kata sandi"
                className="w-full pl-11 pr-11 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-[#0B7A4B]/15 transition"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer p-1"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs px-1">
            <label className="inline-flex items-center gap-2 text-slate-700 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-[#044B2F]"
              />
              <span>Ingat saya</span>
            </label>
            <button
              type="button"
              onClick={() => {
                setOtpIdentifier(identifier);
                setOtpSent(false);
                setLoginMethod('otp');
              }}
              className="font-bold text-[#044B2F] underline underline-offset-2 hover:text-[#0B7A4B] cursor-pointer"
            >
              Lupa kata sandi?
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-60 text-slate-950 font-extrabold text-[15px] shadow-sm cursor-pointer transition"
          >
            {submitting ? 'Memverifikasi...' : 'Masuk'}
          </button>

          {/* Divider */}
          <div className="flex items-center gap-3 py-0.5">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
              atau masuk dengan
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {/* Social buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleSocialPlaceholder('Google')}
              className="gratoz-press py-2.5 px-4 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <GoogleIcon />
              <span>Google</span>
            </button>
            <button
              type="button"
              onClick={() => handleSocialPlaceholder('Apple')}
              className="gratoz-press py-2.5 px-4 rounded-full bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer transition"
            >
              <AppleIcon />
              <span>Apple</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setOtpIdentifier(identifier);
              setOtpSent(false);
              setLoginMethod('otp');
            }}
            className="w-full py-2 text-[11px] font-bold text-[#0B7A4B] hover:underline inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>Masuk cepat pakai OTP (tanpa kata sandi)</span>
          </button>
        </form>
      )}

      {/* OTP MODE (CU-07 6-Digit Boxes) */}
      {authTab === 'login' && loginMethod === 'otp' && (
        <div key="login-otp" className="gratoz-page-enter space-y-3.5">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-start gap-2 text-[11px] text-[#065F3B] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0B7A4B]" />
            <span>Masuk cepat cukup dengan verifikasi kode OTP tanpa perlu unggah KTP.</span>
          </div>

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-3">
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
                  Nomor HP atau Email
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={otpIdentifier}
                    onChange={(e) => setOtpIdentifier(e.target.value)}
                    placeholder="Contoh: 0812 3456 7890"
                    className="w-full pl-11 pr-4 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-slate-900 mb-1.5">
                  Nama Tampilan (jika member baru)
                </label>
                <input
                  type="text"
                  value={otpName}
                  onChange={(e) => setOtpName(e.target.value)}
                  placeholder="Nama panggilan Anda"
                  className="w-full px-4 py-3 rounded-full border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] text-slate-950 font-extrabold text-sm cursor-pointer transition"
              >
                {submitting ? 'Mengirim OTP...' : 'Kirim Kode OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-extrabold text-slate-900">Masukkan 6 Digit Kode OTP</label>
                  <span className="font-mono font-bold text-[#0B7A4B]">
                    {otpCountdown > 0 ? `00:${String(otpCountdown).padStart(2, '0')}` : 'Siap kirim ulang'}
                  </span>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    required
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    aria-label="Masukkan 6 Digit Kode OTP"
                    className="peer absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
                  />
                  <div className="grid grid-cols-6 gap-2 pointer-events-none">
                    {Array.from({ length: 6 }, (_, i) => {
                      const digit = otpCode[i] || '';
                      const isActiveCell = otpCode.length === i || (i === 5 && otpCode.length === 6);
                      return (
                        <div
                          key={i}
                          className={`h-11 rounded-xl border-2 flex items-center justify-center font-mono text-base font-extrabold transition ${
                            digit
                              ? 'border-[#0B7A4B] bg-emerald-50 text-[#0B7A4B]'
                              : isActiveCell
                              ? 'border-[#F5B700] bg-amber-50/40 text-slate-900'
                              : 'border-slate-200 bg-slate-50 text-slate-400'
                          }`}
                        >
                          {digit || '•'}
                        </div>
                      );
                    })}
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 text-center">
                  Kode dikirim ke <span className="font-bold text-slate-700">{otpIdentifier}</span>
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOtpSent(false)}
                  className="px-4 py-3 rounded-full border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Ubah
                </button>
                <button
                  type="submit"
                  disabled={submitting || otpCode.length < 6}
                  className="gratoz-press flex-1 py-3 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-50 text-slate-950 font-extrabold text-sm cursor-pointer"
                >
                  {submitting ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                </button>
              </div>
            </form>
          )}

          <button
            type="button"
            onClick={() => setLoginMethod('password')}
            className="w-full py-1.5 text-[11px] font-bold text-slate-600 hover:text-[#044B2F] cursor-pointer"
          >
            ← Kembali ke Masuk dengan Kata Sandi
          </button>
        </div>
      )}

      {/* REGISTER TAB */}
      {authTab === 'register' && (
        <form key="register-form" onSubmit={handleRegister} className="gratoz-page-enter space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegAccountType('member')}
              className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                regAccountType === 'member'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#044B2F]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <p className="text-xs font-extrabold">Akun Member</p>
              <p className="text-[10px] opacity-80">Klaim FOOD &amp; FUN gratis</p>
            </button>
            <button
              type="button"
              onClick={() => setRegAccountType('partner')}
              className={`p-2.5 rounded-2xl border text-left transition cursor-pointer ${
                regAccountType === 'partner'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#044B2F]'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              <p className="text-xs font-extrabold flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                Mitra Usaha
              </p>
              <p className="text-[10px] opacity-80">Kelola promo &amp; gerai</p>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Nama lengkap"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <input
              type="text"
              value={regCity}
              onChange={(e) => setRegCity(e.target.value)}
              placeholder="Kota"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="email"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              placeholder="Email (opsional)"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <input
              type="text"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              placeholder="Nomor HP aktif"
              className="w-full px-3.5 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>

          {regAccountType === 'partner' && (
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <p className="text-[10.5px] font-extrabold text-slate-700 uppercase tracking-wide">
                Informasi Usaha / Gerai
              </p>
              <input
                type="text"
                required
                value={regBusinessName}
                onChange={(e) => setRegBusinessName(e.target.value)}
                placeholder="Nama Usaha (mis. Kopi Senja)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <CustomSelect
                  value={regCategoryFocus}
                  onChange={(val) => setRegCategoryFocus(val as 'food' | 'fun' | 'both')}
                  ariaLabel="Kategori Usaha"
                  size="sm"
                  options={[
                    { value: 'food', label: 'FOOD' },
                    { value: 'fun', label: 'FUN' },
                    { value: 'both', label: 'FOOD & FUN' },
                  ]}
                />
                <input
                  type="text"
                  value={regBusinessType}
                  onChange={(e) => setRegBusinessType(e.target.value)}
                  placeholder="Restoran / Kafe"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <input
                type="text"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="Alamat cabang utama"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
          )}

          <div className="relative">
            <Lock className="w-4 h-4 text-[#044B2F] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type={showPassword ? 'text' : 'password'}
              required
              minLength={6}
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Buat kata sandi (min. 6 karakter)"
              className="w-full pl-11 pr-11 py-2.5 rounded-full border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 cursor-pointer p-1"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-60 text-slate-950 font-extrabold text-[15px] shadow-sm cursor-pointer transition"
          >
            {submitting ? 'Mendaftarkan...' : 'Daftar Sekarang'}
          </button>
        </form>
      )}

      {/* Bottom Promo Strip matching reference image */}
      <div className="rounded-2xl bg-[#EEF7F2] border border-emerald-100/90 p-2.5 flex items-center gap-2.5">
        <img
          src="/images/ayam-geprek.jpg"
          alt="Hidangan gratis GRATOZ"
          className="w-12 h-11 rounded-xl object-cover shrink-0 shadow-2xs"
        />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[11px] font-extrabold text-slate-900 truncate">
            {authTab === 'login' ? 'Belum punya akun GRATOZ?' : 'Sudah punya akun GRATOZ?'}
          </p>
          <p className="text-[9.5px] text-slate-600 mt-0.5 truncate">
            {authTab === 'login'
              ? 'Daftar sekarang, gratis dan mudah!'
              : 'Masuk untuk lihat voucher aktifmu.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setAuthTab(authTab === 'login' ? 'register' : 'login');
            setLoginMethod('password');
          }}
          className="gratoz-press px-3 py-1.5 rounded-full bg-white border border-[#0B7A4B]/40 hover:bg-emerald-50 text-[#044B2F] text-[10.5px] font-extrabold inline-flex items-center gap-0.5 shrink-0 cursor-pointer whitespace-nowrap"
        >
          <span>{authTab === 'login' ? 'Daftar Sekarang' : 'Masuk'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );

  // DEDICATED FULL-SCREEN OTP VERIFICATION UI (Exact match to Reference Screenshot)
  if (authTab === 'login' && loginMethod === 'otp' && otpSent) {
    const isEmailOtp = otpIdentifier.includes('@');

    const otpCardBody = (
      <form
        onSubmit={handleVerifyOtp}
        className="gratoz-pop bg-white rounded-[26px] border border-slate-200/85 shadow-[0_14px_34px_-12px_rgba(4,75,47,0.16)] p-4 sm:p-5 space-y-4"
      >
        <label className="block text-sm font-extrabold text-slate-900">Kode OTP</label>

        {/* 6 Individual OTP Digit Boxes */}
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            required
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-label="Masukkan 6 Digit Kode OTP"
            className="peer absolute inset-0 w-full h-full opacity-0 cursor-text z-10"
          />
          <div className="grid grid-cols-6 gap-2 pointer-events-none">
            {Array.from({ length: 6 }, (_, i) => {
              const digit = otpCode[i] || '';
              const isActiveCell = otpCode.length === i || (i === 5 && otpCode.length === 6);
              return (
                <div
                  key={i}
                  className={`h-[52px] rounded-xl border-[1.5px] flex items-center justify-center text-[22px] font-extrabold transition ${
                    digit
                      ? 'border-[#0B7A4B] bg-[#F4FCF7] text-[#044B2F]'
                      : isActiveCell
                      ? 'border-[#0B7A4B] bg-white text-slate-400 ring-2 ring-[#0B7A4B]/15'
                      : 'border-slate-200 bg-white text-slate-300'
                  }`}
                >
                  {digit || ''}
                </div>
              );
            })}
          </div>
        </div>

        {/* Countdown Timer */}
        <div className="flex items-center justify-center gap-1.5 text-xs text-slate-600">
          <Clock className="w-4 h-4 text-[#0B7A4B] shrink-0" />
          <span>Kode berlaku selama</span>
          <span className="font-mono font-extrabold text-[#044B2F]">
            {formatOtpTimer(otpCountdown)}
          </span>
        </div>

        {/* Golden-yellow Verifikasi button */}
        <button
          type="submit"
          disabled={submitting || otpCode.length < 6}
          className="gratoz-press w-full py-3.5 rounded-full bg-[#F5B700] hover:bg-[#D99B00] disabled:opacity-55 text-slate-950 font-extrabold text-[15px] shadow-sm cursor-pointer transition"
        >
          {submitting ? 'Memverifikasi...' : 'Verifikasi'}
        </button>

        {/* Secondary Resend OTP pill */}
        <button
          type="button"
          disabled={submitting}
          onClick={handleResendOtp}
          className="gratoz-press w-full py-3 rounded-full bg-white hover:bg-emerald-50 border border-[#0B7A4B]/45 text-[#044B2F] font-extrabold text-xs inline-flex items-center justify-center gap-2 cursor-pointer transition"
        >
          <RotateCw className={`w-4 h-4 ${submitting ? 'animate-spin' : ''}`} />
          <span>Kirim Ulang Kode OTP</span>
        </button>

        {/* Keamanan Akun Info Strip */}
        <div className="rounded-2xl bg-[#EDF7F2] px-3.5 py-3 flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-[#044B2F] shrink-0 stroke-[2]" />
          <div className="min-w-0 leading-snug">
            <p className="text-xs font-extrabold text-slate-900">Keamanan Akun</p>
            <p className="text-[10.5px] text-slate-600 mt-0.5">
              Kode OTP digunakan untuk memverifikasi {isEmailOtp ? 'email' : 'nomor HP'} Anda dan menjaga keamanan akun GRATOZ.
            </p>
          </div>
        </div>
      </form>
    );

    const otpHeaderAndHero = (
      <>
        <header className="relative z-10 px-3.5 pt-3 pb-2 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setOtpSent(false)}
            aria-label="Kembali"
            className="w-9 h-9 rounded-full hover:bg-white/70 flex items-center justify-center text-[#044B2F] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5 stroke-[2.2]" />
          </button>
          <GratozSmileWordmark compact hideTagline />
          <span className="w-9 shrink-0" />
        </header>

        <div className="relative z-10 px-4 pt-2 pb-4 flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <h1 className="text-[23px] font-extrabold leading-[1.12] tracking-tight text-[#044B2F]">
              Verifikasi
              <br />
              {isEmailOtp ? 'Email Anda' : 'Nomor HP'}
            </h1>
            <p className="text-[11px] text-slate-600 leading-snug max-w-[190px]">
              Masukkan kode OTP yang telah dikirim ke {isEmailOtp ? 'email' : 'nomor'} Anda
            </p>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EBF7F0] border border-emerald-200/70 max-w-full">
              <Phone className="w-3.5 h-3.5 text-[#044B2F] shrink-0" />
              <span className="text-[11px] font-extrabold text-[#044B2F] truncate">
                {otpIdentifier}
              </span>
            </div>
          </div>

          <OtpPhoneIllustration />
        </div>
      </>
    );

    if (isMobileView) {
      return (
        <div className="relative flex-1 min-h-full w-full flex flex-col justify-between bg-[#FAFCFB] overflow-x-clip">
          {/* Soft green top wave backdrop */}
          <svg
            viewBox="0 0 412 180"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-[170px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 0H412V112C330 78 260 156 175 110C95 68 42 108 0 92V0Z" fill="#EAF7F0" />
            <path d="M0 32C65 18 115 68 180 58C265 45 335 12 412 44V0H0V32Z" fill="#0E9F6E" fillOpacity="0.22" />
            <path d="M0 14C78 2 140 42 225 22C295 6 355 0 412 16V0H0V14Z" fill="#0B7A4B" />
          </svg>

          <div className="relative z-10 flex flex-col">
            {otpHeaderAndHero}
            <div className="px-3.5 pb-12">{otpCardBody}</div>
          </div>

          {/* Subtle green-and-gold bottom waves matching reference image */}
          <svg
            viewBox="0 0 412 56"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-[52px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 24C120 2 260 44 412 12V56H0V24Z" fill="#10B981" fillOpacity="0.24" />
            <path d="M165 56C255 42 335 28 412 14V56H165Z" fill="#F5B700" />
            <path d="M0 32C115 16 245 48 412 30V56H0V32Z" fill="#0B7A4B" />
          </svg>
        </div>
      );
    }

    return (
      <div className="min-h-[calc(100vh-4.5rem)] bg-[#F3F8F5] flex items-center justify-center px-6 py-10">
        <div className="relative max-w-md w-full bg-[#FAFCFB] rounded-[32px] border border-slate-200 shadow-2xl overflow-hidden pb-12">
          <svg
            viewBox="0 0 412 160"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 w-full h-[150px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 0H412V104C330 74 260 144 175 102C95 62 42 100 0 84V0Z" fill="#EAF7F0" />
            <path d="M0 22C78 6 140 46 225 26C295 10 355 2 412 20V0H0V22Z" fill="#0B7A4B" />
          </svg>
          <div className="relative z-10">
            {otpHeaderAndHero}
            <div className="px-4">{otpCardBody}</div>
          </div>
          <svg
            viewBox="0 0 412 50"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-[46px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M165 50C255 38 335 24 412 12V50H165Z" fill="#F5B700" />
            <path d="M0 28C115 14 245 42 412 26V50H0V28Z" fill="#0B7A4B" />
          </svg>
        </div>
      </div>
    );
  }

  // MOBILE VIEW — Exact match to Reference Image using generated HD hero photo
  if (isMobileView) {
    return (
      <div className="relative flex-1 min-h-full w-full flex flex-col bg-[#044B2F] overflow-x-clip">
        {/* Bright Full-Bleed Hero Top Section */}
        <div className="relative bg-[#FBF9F2] pt-2.5 pb-12 px-4 min-h-[272px] overflow-hidden shrink-0 flex flex-col justify-between">
          <img
            src="/images/auth-hero-hd.jpg"
            alt="Pengguna GRATOZ menikmati penawaran gratis"
            className="absolute inset-0 w-full h-full object-cover object-[72%_16%] pointer-events-none select-none"
          />
          {/* Subtle left readability fade keeping woman & yellow awning crisp on right */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, #FBF9F2 0%, rgba(251,249,242,0.95) 36%, rgba(251,249,242,0.58) 50%, rgba(251,249,242,0) 64%)',
            }}
          />

          {/* Compact floating Back button */}
          <div className="relative z-10 flex items-center justify-between mb-1">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 backdrop-blur-xs border border-slate-200/90 text-[#044B2F] text-[10.5px] font-bold shadow-2xs cursor-pointer"
            >
              <ArrowLeft className="w-3 h-3" />
              <span>Beranda</span>
            </button>
          </div>

          {/* Left Copy & Bullet Highlights sitting cleanly in negative space */}
          <div className="relative z-10 max-w-[200px] space-y-2">
            <GratozSmileWordmark compact />

            <h1 className="font-extrabold text-[19px] leading-[1.12] tracking-tight text-[#044B2F]">
              Temukan
              <br />
              Berbagai
              <br />
              Penawaran
              <br />
              <span className="inline-block mt-0.5 px-2.5 py-0.5 rounded-lg bg-[#FFD23F] text-[#044B2F] -rotate-2 shadow-2xs">
                Gratis
              </span>
            </h1>

            <ul className="space-y-1.5 pt-0.5 text-[10.5px] font-extrabold text-slate-900">
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Utensils className="w-2.5 h-2.5" />
                </span>
                <span>Makan &amp; Minum Gratis</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Percent className="w-2.5 h-2.5" />
                </span>
                <span>Promo Menarik Mitra</span>
              </li>
              <li className="flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Bell className="w-2.5 h-2.5" />
                </span>
                <span>Info Program Terbaru</span>
              </li>
            </ul>
          </div>

          {/* Curved Yellow-and-Forest-Green bottom wave matching reference image */}
          <svg
            viewBox="0 0 412 52"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-[50px] pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 16C110 42 290 42 412 6V52H0V16Z" fill="#FFD23F" />
            <path d="M0 24C115 48 290 48 412 14V52H0V24Z" fill="#044B2F" />
          </svg>
        </div>

        {/* Elevated White Rounded Auth Card */}
        <div className="relative z-10 flex-1 bg-[#044B2F] px-2 pb-5 -mt-1 flex flex-col">
          <div className="gratoz-pop bg-white rounded-[28px] p-4 shadow-2xl border border-emerald-900/10">
            {authCardContent}
          </div>
        </div>
      </div>
    );
  }

  // DESKTOP WEB VIEW — Matching HD hero showcase + forest-framed white auth card
  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-[#F3F8F5] flex items-center justify-center px-6 py-10">
      <div className="max-w-5xl w-full rounded-[32px] overflow-hidden shadow-2xl border border-emerald-900/10 grid grid-cols-5 bg-white">
        {/* Left Bright Hero Showcase */}
        <div className="col-span-2 relative bg-[#FBF9F2] p-8 flex flex-col justify-between overflow-hidden min-h-[580px]">
          <img
            src="/images/auth-hero-hd.jpg"
            alt="Pengguna GRATOZ menikmati penawaran gratis"
            className="absolute inset-x-0 bottom-0 h-[62%] w-full object-cover object-[78%_14%] pointer-events-none select-none"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, #FBF9F2 0%, rgba(251,249,242,0.98) 42%, rgba(251,249,242,0.22) 64%, rgba(251,249,242,0) 100%)',
            }}
          />

          <div className="relative z-10 space-y-4">
            <GratozSmileWordmark />

            <h1 className="font-extrabold text-[32px] leading-[1.1] tracking-tight text-[#044B2F]">
              Temukan Berbagai
              <br />
              Penawaran{' '}
              <span className="inline-block px-3 py-0.5 rounded-xl bg-[#FFD23F] text-[#044B2F] -rotate-1 shadow-xs">
                Gratis
              </span>
            </h1>

            <ul className="space-y-2 text-xs font-extrabold text-slate-900">
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                  <Utensils className="w-3 h-3" />
                </span>
                <span>Makan &amp; Minum Gratis</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                  <Percent className="w-3 h-3" />
                </span>
                <span>Promo Menarik Mitra</span>
              </li>
              <li className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-[#044B2F] text-white flex items-center justify-center shrink-0">
                  <Bell className="w-3 h-3" />
                </span>
                <span>Info Program Terbaru</span>
              </li>
            </ul>
          </div>

          <svg
            viewBox="0 0 400 40"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 bottom-0 w-full h-9 pointer-events-none"
            aria-hidden="true"
          >
            <path d="M0 18C130 0 270 0 400 22V40H0V18Z" fill="#FFD23F" />
            <path d="M0 26C135 10 270 10 400 30V40H0V26Z" fill="#044B2F" />
          </svg>
        </div>

        {/* Right Forest-Framed White Card */}
        <div className="col-span-3 bg-[#044B2F] p-6 lg:p-8 flex items-center justify-center">
          <div className="w-full bg-white rounded-[28px] p-6 lg:p-7 shadow-xl">
            {authCardContent}
          </div>
        </div>
      </div>
    </div>
  );
}
