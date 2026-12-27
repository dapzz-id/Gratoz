import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRightCircle,
  Eye,
  EyeOff,
  Info,
  Lock,
  Settings,
  Store,
  User as UserIcon,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function StaffLoginPage() {
  const navigate = useNavigate();
  const { loginWithPassword, isMobileView } = useAuth();
  const { showToast } = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const logged = await loginWithPassword(identifier.trim(), password);
      if (rememberMe) {
        try {
          localStorage.setItem('gratoz_staff_last_email', identifier.trim());
        } catch {
          // ignore storage errors
        }
      }
      showToast(`Selamat bertugas, ${logged.name}!`, 'success');
      navigate('/business');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Email/username atau kata sandi salah.',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const screenContent = (
    <div className="relative flex-1 flex flex-col justify-between overflow-hidden bg-white min-h-full">
      {/* Top Cafe Staff Hero Area */}
      <div className="relative pt-4 pb-0 overflow-hidden">
        {/* Background sunlit cafe image */}
        <img
          src="/images/staff-mitra-hero.jpg"
          alt="Tim Staff Mitra GRATOZ"
          className="absolute inset-0 w-full h-full object-cover object-[50%_22%] pointer-events-none select-none"
        />
        {/* Soft white upper fade so logo + title stay razor sharp */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(255,255,255,0.97) 0%, rgba(255,255,255,0.88) 40%, rgba(255,255,255,0.12) 66%, rgba(255,255,255,0) 100%)',
          }}
        />

        {/* Back Pill */}
        <div className="relative z-20 px-3.5">
          <Link
            to="/business"
            className="gratoz-press inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/85 hover:bg-white border border-slate-200/80 text-[#044B2F] text-[11px] font-bold shadow-2xs backdrop-blur-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </Link>
        </div>

        {/* Centered Brand Logo + Staff Mitra Pill + Headline */}
        <div className="relative z-10 px-5 pt-1 text-center flex flex-col items-center space-y-1.5">
          <div className="flex items-center gap-2 justify-center">
            <div className="inline-flex flex-col items-center leading-none">
              <span className="font-black text-[28px] tracking-tight text-[#044B2F]">GRATOZ</span>
              <svg width="98" height="11" viewBox="0 0 110 14" fill="none" className="-mt-1.5" aria-hidden="true">
                <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
              </svg>
            </div>
            <span className="px-2.5 py-1 rounded-xl bg-[#FFD23F] text-slate-950 text-[13px] font-extrabold shadow-xs -mt-1">
              Business
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-[#0B6B43] text-white text-[11.5px] font-extrabold shadow-sm">
            <Users className="w-3.5 h-3.5" />
            <span>Staff Mitra</span>
          </span>

          <h1 className="text-[19px] font-extrabold text-slate-950 tracking-tight leading-snug pt-0.5">
            Akses Operasional Mitra
          </h1>
          <p className="text-[11px] font-medium text-slate-700 leading-snug max-w-[270px]">
            Validasi voucher, layanan member, dan dukung operasional penawaran.
          </p>
        </div>

        {/* Open Window Framing the Smiling Staff Couple */}
        <div className={isMobileView ? 'h-[195px]' : 'h-[205px]'} aria-hidden="true" />
      </div>

      {/* Elevated Rounded White Login Card */}
      <div className="relative z-20 -mt-5 px-3.5 pb-4 flex-1 flex flex-col justify-between">
        <div className="bg-white rounded-[26px] border border-slate-100 shadow-[0_14px_38px_-12px_rgba(4,75,47,0.22)] p-5 space-y-3.5">
          <div className="text-center space-y-0.5">
            <h2 className="text-[19px] font-extrabold text-[#044B2F] tracking-tight">
              Login Staff Mitra
            </h2>
            <p className="text-[11px] text-slate-600">
              Masuk dengan akun yang diberikan oleh Owner Mitra.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Username / Email Input */}
            <div className="relative">
              <UserIcon className="w-4 h-4 text-[#044B2F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Username / Email Staff"
                className="w-full pl-10 pr-4 py-2.5 rounded-full bg-white border border-slate-300 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
              />
            </div>

            {/* Password Input */}
            <div className="relative">
              <Lock className="w-4 h-4 text-[#044B2F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full pl-10 pr-10 py-2.5 rounded-full bg-white border border-slate-300 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Remember Me + Forgot Password */}
            <div className="flex items-center justify-between text-[11px] px-1">
              <label className="inline-flex items-center gap-1.5 text-slate-700 font-semibold cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-300 accent-[#0B7A4B] w-3.5 h-3.5"
                />
                <span>Ingat saya</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  showToast(
                    'Untuk mengatur ulang kata sandi Staff, silakan hubungi Owner Mitra Anda.',
                    'info'
                  )
                }
                className="font-extrabold text-[#044B2F] hover:underline cursor-pointer"
              >
                Lupa password?
              </button>
            </div>

            {/* Glossy Emerald Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="gratoz-press w-full py-3 rounded-full text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-[0_8px_18px_-6px_rgba(11,122,75,0.65)] cursor-pointer transition disabled:opacity-70"
              style={{
                background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
              }}
            >
              <ArrowRightCircle className="w-4.5 h-4.5 stroke-[2.2]" />
              <span>{loading ? 'Memproses...' : 'Masuk'}</span>
            </button>
          </form>

          {/* Soft Mint Info Box */}
          <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 px-3 py-2.5 flex items-center gap-2.5">
            <Info className="w-4 h-4 text-[#044B2F] shrink-0" />
            <p className="text-[10px] text-slate-700 leading-snug flex-1">
              Akun Staff dibuat dan dikelola oleh <strong>Owner Mitra</strong> melalui menu{' '}
              <strong>Kelola Staf &amp; Akses</strong>.
            </p>
            <div className="relative shrink-0 text-[#0B7A4B]">
              <Users className="w-5 h-5" />
              <Settings className="w-3 h-3 text-[#D97706] fill-[#FFD23F] absolute -bottom-1 -right-1" />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Green + Yellow Decorative Wave */}
      <div className="relative h-12 shrink-0 overflow-hidden pointer-events-none">
        <svg
          viewBox="0 0 412 64"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path d="M0 32C65 18 115 44 175 64H0V32Z" fill="#FFD23F" />
          <path d="M120 64C215 36 300 18 412 2V64H120Z" fill="#0B7A4B" />
          <path d="M190 64C275 44 345 30 412 20V64H190Z" fill="#044B2F" fillOpacity="0.6" />
        </svg>
        <Store className="w-6 h-6 text-white/30 absolute right-5 bottom-2" />
      </div>
    </div>
  );

  if (isMobileView) return screenContent;

  return (
    <div className="relative flex-1 min-h-[calc(100vh-73px)] w-full overflow-hidden bg-[#F4F8F5] flex items-center">
      {/* Full-bleed sunlit cafe staff hero backdrop, shifted so the smiling couple frames cleanly on the left */}
      <img
        src="/images/staff-mitra-hero.jpg"
        alt="Tim Staff Mitra GRATOZ"
        className="absolute inset-y-0 left-[-6%] lg:left-[-10%] h-full w-[112%] lg:w-[96%] max-w-none object-cover object-[42%_30%] pointer-events-none select-none"
      />
      {/* Blurred soft cafe extension on the right edge behind the floating login card */}
      <img
        src="/images/staff-mitra-hero.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-y-0 right-0 w-[44%] h-full object-cover object-right blur-md scale-110 opacity-70 pointer-events-none select-none"
        style={{
          WebkitMaskImage: 'linear-gradient(to right, transparent 0%, black 38%, black 100%)',
          maskImage: 'linear-gradient(to right, transparent 0%, black 38%, black 100%)',
        }}
      />
      {/* Smooth white upper scrim keeping GRATOZ Business headline crisp */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.88) 30%, rgba(255,255,255,0.18) 54%, rgba(255,255,255,0) 74%)',
        }}
      />
      {/* Subtle left-edge readability wash */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 46% 42% at 24% 22%, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0) 100%)',
        }}
      />

      {/* Sweeping Bottom Green + Lime + Golden-Yellow Wave */}
      <div className="absolute inset-x-0 bottom-0 h-[96px] pointer-events-none z-10 overflow-hidden">
        <svg
          viewBox="0 0 1440 120"
          fill="none"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path d="M0 36C125 14 235 46 390 120H0V36Z" fill="#FFD23F" />
          <path d="M0 64C150 38 300 72 520 96C800 126 1120 34 1440 6V120H0V64Z" fill="#0B8A4B" />
          <path d="M620 120C890 88 1170 46 1440 18V120H620Z" fill="#4ADE80" fillOpacity="0.35" />
          <path d="M840 120C1060 94 1260 64 1440 42V120H840Z" fill="#045A38" fillOpacity="0.65" />
        </svg>
        <Store className="w-12 h-12 text-white/30 absolute right-10 bottom-3.5" />
      </div>

      {/* Main 2-Column Content */}
      <div className="relative z-20 max-w-7xl mx-auto w-full px-8 pt-5 pb-16 grid grid-cols-12 gap-8 items-start">
        {/* Left Brand Copy floating above the Smiling Cafe Couple */}
        <div className="col-span-6 lg:col-span-7 flex flex-col items-start">
          <Link
            to="/business"
            className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/80 text-[#044B2F] text-xs font-extrabold shadow-2xs backdrop-blur-xs mb-3"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Portal Mitra</span>
          </Link>

          <div className="text-center max-w-[520px] flex flex-col items-center space-y-2.5 pl-4">
            <div className="flex items-center gap-3 justify-center">
              <div className="inline-flex flex-col items-center leading-none">
                <span className="font-black text-[46px] xl:text-[52px] tracking-tight text-[#045834]">
                  GRATOZ
                </span>
                <svg width="160" height="16" viewBox="0 0 110 14" fill="none" className="-mt-2" aria-hidden="true">
                  <path d="M12 3C34 12.5 76 12.5 98 3" stroke="#F5B700" strokeWidth="5.6" strokeLinecap="round" />
                </svg>
              </div>
              <span className="px-4 py-1.5 rounded-2xl bg-[#FFD23F] text-[#053C26] text-[22px] font-black shadow-xs -mt-2">
                Business
              </span>
            </div>

            <span className="inline-flex items-center gap-2 px-5 py-1.5 rounded-full bg-[#0B6B43] text-white text-[15px] font-extrabold shadow-sm">
              <Users className="w-5 h-5" />
              <span>Staff Mitra</span>
            </span>

            <h1 className="text-[36px] xl:text-[42px] font-black text-[#033A24] tracking-tight leading-[1.08] pt-1">
              Akses Operasional Mitra
            </h1>
            <p className="text-[16px] font-semibold text-slate-800 leading-snug max-w-[440px]">
              Validasi voucher, layanan member, dan dukung operasional penawaran.
            </p>
          </div>

          {/* Open breathing window so the smiling cafe staff couple stays clearly framed */}
          <div className="h-[290px]" aria-hidden="true" />
        </div>

        {/* Right Floating White Login Card */}
        <div className="col-span-6 lg:col-span-5 flex items-center justify-end lg:pt-8">
          <div className="gratoz-pop w-full max-w-[490px] bg-white rounded-[32px] border border-white/90 shadow-[0_24px_60px_-18px_rgba(4,75,47,0.28)] p-9 space-y-5">
            <div className="text-center space-y-1">
              <h2 className="text-[31px] font-black text-[#044B2F] tracking-tight">
                Login Staff Mitra
              </h2>
              <p className="text-[14px] text-slate-700 font-medium">
                Masuk dengan akun yang diberikan oleh Owner Mitra.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="relative">
                <UserIcon className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Username / Email Staff"
                  className="w-full pl-12 pr-5 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/55 text-[15px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                />
              </div>

              <div className="relative">
                <Lock className="w-5 h-5 text-[#0A6A42] absolute left-4.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-12 pr-12 py-3.5 rounded-full bg-white border-[1.5px] border-[#0A6A42]/55 text-[15px] font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0B7A4B] focus:ring-2 focus:ring-emerald-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                  className="absolute right-4.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              <div className="flex items-center justify-between text-[13.5px] px-1 pt-0.5">
                <label className="inline-flex items-center gap-2 text-slate-800 font-semibold cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-400 accent-[#0B7A4B] w-4 h-4"
                  />
                  <span>Ingat saya</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    showToast(
                      'Untuk mengatur ulang kata sandi Staff, silakan hubungi Owner Mitra Anda.',
                      'info'
                    )
                  }
                  className="font-extrabold text-[#044B2F] hover:underline cursor-pointer"
                >
                  Lupa password?
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="gratoz-press w-full py-3.5 rounded-full text-white text-[18px] font-black flex items-center justify-center gap-2.5 shadow-[0_10px_22px_-6px_rgba(11,122,75,0.65)] cursor-pointer transition disabled:opacity-70"
                style={{
                  background: 'linear-gradient(180deg, #16A34A 0%, #0B7A4B 60%, #045A38 100%)',
                }}
              >
                <ArrowRightCircle className="w-6 h-6 stroke-[2.2]" />
                <span>{loading ? 'Memproses...' : 'Masuk'}</span>
              </button>
            </form>

            <div className="rounded-2xl bg-[#EEF8F2] border border-emerald-100 px-4 py-3.5 flex items-center gap-3">
              <Info className="w-5 h-5 text-[#044B2F] shrink-0" />
              <p className="text-[12.5px] text-slate-800 leading-snug flex-1">
                Akun Staff dibuat dan dikelola oleh <strong>Owner Mitra</strong> melalui menu{' '}
                <strong>Kelola Staf &amp; Akses</strong>.
              </p>
              <div className="relative shrink-0 text-[#0A6A42]">
                <Users className="w-7 h-7" />
                <Settings className="w-4 h-4 text-[#D97706] fill-[#FFD23F] absolute -bottom-1 -right-1" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
