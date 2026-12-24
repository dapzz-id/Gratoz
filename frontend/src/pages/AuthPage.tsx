import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  KeyRound,
  ShieldCheck,
  Smartphone,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CustomSelect } from '../components/CustomSelect';
import { GratozLogo } from '../components/GratozLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { loginWithPassword, requestOtp, verifyOtp, registerAccount, isMobileView } = useAuth();
  const { showToast } = useToast();

  const isRegisterRoute = location.pathname === '/register';
  const [mobileStep, setMobileStep] = useState<'landing' | 'form'>(
    isRegisterRoute ? 'form' : 'landing'
  );
  const [mode, setMode] = useState<'otp' | 'password' | 'register'>(
    isRegisterRoute ? 'register' : 'otp'
  );
  const [showHelpModal, setShowHelpModal] = useState(false);

  useEffect(() => {
    if (location.pathname === '/register') {
      setMode('register');
      setMobileStep('form');
    }
  }, [location.pathname]);

  // OTP state
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpName, setOtpName] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');

  // Password login state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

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

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await requestOtp(otpIdentifier, otpName);
      setOtpSent(true);
      showToast(res.message, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengirim OTP', 'error');
    } finally {
      setSubmitting(false);
    }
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

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const loggedUser = await loginWithPassword(identifier, password);
      showToast(`Masuk sebagai ${loggedUser.name}`, 'success');
      if (loggedUser.role === 'partner_owner' || loggedUser.role === 'partner_staff') {
        navigate('/business');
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

  const helpModalEl = showHelpModal && (
    <div
      onClick={() => setShowHelpModal(false)}
      className="gratoz-backdrop fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gratoz-pop bg-white text-slate-900 rounded-3xl max-w-sm w-full p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-base">Pusat Bantuan GRATOZ</h3>
          <button
            type="button"
            onClick={() => setShowHelpModal(false)}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
          >
            <XCircle className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-600 leading-relaxed">
          Pendaftaran member GRATOZ tidak memerlukan unggah KTP. Gunakan nomor HP atau email aktif untuk menerima kode OTP atau masuk dengan kata sandi.
        </p>
        <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 text-xs text-slate-700 space-y-1">
          <p><strong>Email Bantuan:</strong> halo@gratoz.id</p>
          <p><strong>Jam Layanan:</strong> Setiap hari, 09:00 - 21:00 WIB</p>
        </div>
        <button
          type="button"
          onClick={() => setShowHelpModal(false)}
          className="w-full py-2.5 rounded-xl bg-[#0B7A4B] text-white text-xs font-bold cursor-pointer"
        >
          Tutup
        </button>
      </div>
    </div>
  );

  const formContent = (
    <div className={`${isMobileView ? 'p-5' : 'p-8 lg:p-10'} space-y-5`}>
      <div className="flex bg-slate-100 p-1 rounded-2xl gap-1">
        {[
          { id: 'otp', label: 'Masuk OTP', icon: Smartphone },
          { id: 'password', label: 'Kata Sandi', icon: KeyRound },
          { id: 'register', label: 'Daftar Baru', icon: UserPlus },
        ].map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id as 'otp' | 'password' | 'register')}
              className={`flex-1 py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition ${
                mode === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {mode === 'otp' && (
        <div key="tab-otp" className="gratoz-page-enter space-y-4">
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-100 flex items-start gap-2.5 text-xs text-[#0B7A4B] font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Masuk atau daftar member cukup dengan verifikasi OTP tanpa perlu unggah KTP.</span>
          </div>

          {!otpSent ? (
            <form onSubmit={handleRequestOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nomor HP atau Email
                </label>
                <input
                  type="text"
                  required
                  value={otpIdentifier}
                  onChange={(e) => setOtpIdentifier(e.target.value)}
                  placeholder="Masukkan nomor HP atau email aktif"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nama Tampilan (untuk member baru)
                </label>
                <input
                  type="text"
                  value={otpName}
                  onChange={(e) => setOtpName(e.target.value)}
                  placeholder="Nama Anda"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer transition"
              >
                {submitting ? 'Mengirim OTP...' : 'Kirim Kode OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Masukkan 6 Digit Kode OTP
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="••••••"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-center font-mono text-lg tracking-widest focus:outline-none focus:border-[#0B7A4B]"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOtpSent(false)}
                  className="px-4 py-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Ubah Kontak
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer"
                >
                  {submitting ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {mode === 'password' && (
        <form key="tab-password" onSubmit={handlePasswordLogin} className="gratoz-page-enter space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Email atau Nomor HP
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="Masukkan email atau nomor HP"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan kata sandi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B7A4B]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer transition"
          >
            {submitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>
      )}

      {mode === 'register' && (
        <form key="tab-register" onSubmit={handleRegister} className="gratoz-page-enter space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRegAccountType('member')}
              className={`p-2.5 rounded-xl border text-xs font-bold cursor-pointer ${
                regAccountType === 'member'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#0B7A4B]'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              Member Konsumen
            </button>
            <button
              type="button"
              onClick={() => setRegAccountType('partner')}
              className={`p-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                regAccountType === 'partner'
                  ? 'border-[#0B7A4B] bg-emerald-50 text-[#0B7A4B]'
                  : 'border-slate-200 text-slate-600'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              Mitra Usaha
            </button>
          </div>

          <div className={`grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                required
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="Nama lengkap Anda"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Kota</label>
              <input
                type="text"
                required
                value={regCity}
                onChange={(e) => setRegCity(e.target.value)}
                placeholder="Ketik kota Anda (mis. Bekasi, Bandung)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#0B7A4B]"
              />
            </div>
          </div>

          <div className={`grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="nama@email.com"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Nomor HP</label>
              <input
                type="text"
                value={regPhone}
                onChange={(e) => setRegPhone(e.target.value)}
                placeholder="08xxxxxxxxxx"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
              />
            </div>
          </div>

          {regAccountType === 'partner' && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <p className="text-xs font-extrabold text-slate-900">Profil Mitra GRATOZ Business</p>
              <input
                type="text"
                required
                value={regBusinessName}
                onChange={(e) => setRegBusinessName(e.target.value)}
                placeholder="Nama Gerai / Usaha"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <CustomSelect
                value={regCategoryFocus}
                onChange={(val) => setRegCategoryFocus(val as 'food' | 'fun' | 'both')}
                ariaLabel="Fokus Kategori"
                size="sm"
                options={[
                  { value: 'food', label: 'Fokus Kategori: FOOD' },
                  { value: 'fun', label: 'Fokus Kategori: FUN' },
                  { value: 'both', label: 'FOOD & FUN' },
                ]}
              />
              <input
                type="text"
                value={regBusinessType}
                onChange={(e) => setRegBusinessType(e.target.value)}
                placeholder="Jenis (Restoran / Karaoke / Biliar)"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
              <input
                type="text"
                value={regAddress}
                onChange={(e) => setRegAddress(e.target.value)}
                placeholder="Alamat Cabang Utama"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi (min. 6 karakter)</label>
            <input
              type="password"
              required
              minLength={6}
              value={regPassword}
              onChange={(e) => setRegPassword(e.target.value)}
              placeholder="Minimal 6 karakter"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white font-bold text-sm cursor-pointer transition"
          >
            {submitting ? 'Mendaftarkan...' : 'Buat Akun Sekarang'}
          </button>
        </form>
      )}
    </div>
  );

  // Mobile View: Clean full-bleed dark-scrim hero matching Image 1 & Image 2 reference
  if (isMobileView) {
    if (mobileStep === 'landing') {
      return (
        <div className="relative flex-1 min-h-full w-full flex flex-col justify-between text-white overflow-hidden bg-slate-950">
          <img
            src="/images/kopi-susu.jpg"
            alt="Suasana gerai mitra GRATOZ"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          {/* Focused top & bottom dark vignettes so middle scene stays vivid while text & buttons pop */}
          <div className="absolute inset-x-0 top-0 h-60 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent" />

          <div className="relative z-20 flex flex-col">
            <div className="px-4 pt-4">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="gratoz-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-950/45 hover:bg-slate-950/65 backdrop-blur-md border border-white/15 text-white text-xs font-semibold cursor-pointer transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </button>
            </div>

            <div className="px-6 pt-5 text-center flex flex-col items-center">
              <GratozLogo dark hero />
              <p className="mt-3 text-[15px] font-medium leading-snug text-white/95 max-w-[260px] drop-shadow-xs">
                Manfaat Nyata,
                <br />
                Peluang untuk Semua
              </p>
            </div>
          </div>

          <div className="relative z-10 px-5 pb-7 pt-6 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                setMode('otp');
                setMobileStep('form');
              }}
              className="gratoz-press w-full py-3.5 px-6 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-[15px] shadow-lg shadow-emerald-950/40 cursor-pointer transition"
            >
              Masuk
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('register');
                setMobileStep('form');
              }}
              className="gratoz-press w-full py-3.5 px-6 rounded-full bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-md border border-white/45 text-white text-sm font-medium cursor-pointer transition"
            >
              Belum punya akun?{' '}
              <span className="text-[#34D399] font-bold underline underline-offset-2">
                Daftar
              </span>
            </button>

            <p className="text-center text-xs text-white/75 pt-0.5">
              Butuh bantuan?{' '}
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="font-semibold text-white underline underline-offset-2 hover:text-emerald-200 cursor-pointer"
              >
                Hubungi kami
              </button>
            </p>
          </div>
          {helpModalEl}
        </div>
      );
    }

    return (
      <div className="flex-1 bg-[#F5F7F6] px-4 py-4 space-y-4">
        <button
          type="button"
          onClick={() => setMobileStep('landing')}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </button>

        <div className="gratoz-pop bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
          {formContent}
        </div>
        {helpModalEl}
      </div>
    );
  }

  // Desktop Web View: Matching dark cafe showcase left panel + clean form right panel
  return (
    <div className="min-h-[calc(100vh-4.5rem)] bg-[#F5F7F6] flex items-center justify-center px-6 py-10">
      <div className="max-w-5xl w-full bg-white rounded-[32px] border border-slate-200 shadow-xl overflow-hidden grid grid-cols-5">
        <div className="col-span-2 relative text-white p-8 flex flex-col justify-between bg-slate-950 overflow-hidden min-h-[540px]">
          <img
            src="/images/kopi-susu.jpg"
            alt="Suasana gerai mitra GRATOZ"
            className="absolute inset-0 w-full h-full object-cover opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-slate-950/95" />

          <div className="relative z-10 space-y-4 pt-2">
            <GratozLogo dark />
            <p className="text-xs font-semibold text-emerald-300 tracking-wide">
              Manfaat Nyata, Peluang untuk Semua
            </p>
            <h1 className="text-2xl font-extrabold leading-snug">
              Satu Akun untuk Semua Gerai FOOD & Hiburan FUN
            </h1>
            <p className="text-xs text-slate-200 leading-relaxed">
              Pendaftaran member GRATOZ tidak mewajibkan unggah KTP. Cukup nomor HP atau email aktif untuk mulai mengklaim manfaat gratis.
            </p>
          </div>

          <div className="relative z-10 pt-6 border-t border-white/15 space-y-3">
            <ul className="space-y-2 text-xs text-emerald-100">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                <span>Manfaat gratis nyata tanpa wajib membeli menu tambahan</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                <span>Bebas klaim FOOD dan reservasi FUN di hari yang sama</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />
                <span>Verifikasi QR dinamis aman di lokasi mitra</span>
              </li>
            </ul>
            <p className="text-xs text-white/80 pt-1">
              Butuh bantuan?{' '}
              <button
                type="button"
                onClick={() => setShowHelpModal(true)}
                className="font-bold underline text-white cursor-pointer"
              >
                Hubungi kami
              </button>
            </p>
          </div>
        </div>

        <div className="col-span-3 flex flex-col justify-center">{formContent}</div>
      </div>
      {helpModalEl}
    </div>
  );
}
