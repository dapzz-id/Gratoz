import { useNavigate } from 'react-router-dom';
import { CategoryIcon } from '../components/CategoryIcon';
import { GratozLogo } from '../components/GratozLogo';
import { useAuth } from '../context/AuthContext';

export function WelcomePage() {
  const { enterApp } = useAuth();
  const navigate = useNavigate();

  const handleStart = () => {
    enterApp();
    navigate('/');
  };

  const handleLogin = () => {
    enterApp();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF6F0] via-[#F5FAF7] to-white text-slate-900 flex items-center justify-center p-0 lg:p-10">
      {/* Desktop 2-Column Welcome Card & Mobile Full-Bleed Edge-to-Edge Splash */}
      <div className="gratoz-pop w-full max-w-5xl bg-slate-950 lg:bg-white lg:rounded-[36px] lg:shadow-2xl lg:border lg:border-emerald-100/80 overflow-hidden grid grid-cols-1 lg:grid-cols-2 min-h-screen lg:min-h-[620px]">
        {/* Mobile Portrait Full-Bleed View + Desktop Right Visual Showcase */}
        <div className="relative min-h-screen lg:min-h-full lg:order-2 overflow-hidden flex flex-col justify-between bg-slate-950 lg:bg-[#EBF6F1]">
          <img
            src="/images/splash-food.jpg"
            alt="Pengguna GRATOZ menikmati manfaat gratis"
            className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />

          {/* Mobile dark top & bottom vignettes (smooth seamless blend instead of boxy white slabs) */}
          <div className="absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-slate-950/90 via-slate-950/60 to-transparent lg:hidden" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-slate-950/95 via-slate-950/80 to-transparent lg:hidden" />

          {/* Desktop subtle vignette */}
          <div className="hidden lg:block absolute inset-0 bg-gradient-to-t from-slate-950/25 via-transparent to-white/25" />

          {/* Mobile Top Branding */}
          <div className="relative z-10 px-6 pt-12 text-center flex flex-col items-center lg:hidden">
            <GratozLogo dark hero />
            <p className="mt-3 text-[16px] font-medium text-white/95 leading-snug max-w-[270px] drop-shadow-xs">
              Manfaat Nyata untuk Anda dan Peluang untuk Mitra
            </p>
          </div>

          {/* Mobile Bottom Separated Pill CTAs */}
          <div className="relative z-10 px-5 pb-8 pt-6 flex flex-col gap-3 lg:hidden">
            <button
              type="button"
              onClick={handleStart}
              className="gratoz-press w-full py-3.5 px-6 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-[15px] shadow-lg shadow-emerald-950/40 cursor-pointer transition"
            >
              Mulai
            </button>
            <button
              type="button"
              onClick={handleLogin}
              className="gratoz-press w-full py-3.5 px-6 rounded-full bg-slate-950/55 hover:bg-slate-950/75 backdrop-blur-md border border-white/45 text-white text-sm font-medium cursor-pointer transition"
            >
              Sudah punya akun?{' '}
              <span className="text-[#34D399] font-bold underline underline-offset-2">
                Masuk
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Left Welcome Panel */}
        <div className="hidden lg:flex lg:order-1 p-10 xl:p-12 flex-col justify-between bg-gradient-to-b from-white via-[#F9FCFA] to-[#F2F9F5]">
          <div className="space-y-6">
            <GratozLogo subtitle="Platform Manfaat & Peluang Mitra" />

            <div className="space-y-3 pt-2">
              <h1 className="text-3xl xl:text-4xl font-extrabold text-slate-900 leading-tight">
                Manfaat Nyata untuk Anda dan Peluang untuk Mitra
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Satu akun member gratis untuk menikmati beragam penawaran makanan & minuman serta tempat hiburan pilihan dari jaringan mitra GRATOZ.
              </p>
            </div>

            <div className="space-y-3 pt-1">
              <div className="gratoz-press flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-emerald-100 shadow-xs hover:shadow-md">
                <CategoryIcon slug="food" size={42} />
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">GRATOZ FOOD</h2>
                  <p className="text-xs text-slate-500">
                    Porsi makanan & minuman gratis tanpa syarat pembelian tersembunyi.
                  </p>
                </div>
              </div>

              <div className="gratoz-press flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-violet-100 shadow-xs hover:shadow-md">
                <CategoryIcon slug="fun" size={42} />
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">GRATOZ FUN</h2>
                  <p className="text-xs text-slate-500">
                    Gratis karaoke, biliar, wahana, dan relaksasi dengan reservasi slot jelas.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-8 space-y-3">
            <button
              type="button"
              onClick={handleStart}
              className="gratoz-press w-full py-3.5 px-6 rounded-full bg-[#008E4B] hover:bg-[#00743D] text-white font-bold text-base shadow-lg shadow-emerald-900/15 cursor-pointer transition"
            >
              Mulai
            </button>
            <p className="text-center text-xs text-slate-600 pt-1">
              Sudah punya akun?{' '}
              <button
                type="button"
                onClick={handleLogin}
                className="text-[#0B7A4B] font-extrabold hover:underline cursor-pointer"
              >
                Masuk
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
