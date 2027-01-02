import { useEffect } from 'react';
import { ArrowLeft, Home, SearchX } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export function NotFoundView() {
  const navigate = useNavigate();

  useEffect(() => {
    document.title = '404 — Halaman Tidak Ditemukan | GRATOZ';
  }, []);

  return (
    <div className="flex-1 min-h-[70vh] flex items-center justify-center bg-[#F7FAF8] px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-sm p-8 text-center space-y-5">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
          <SearchX className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold tracking-widest uppercase text-slate-400">
            Error 404
          </p>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">
            Halaman Tidak Ditemukan
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed">
            Maaf, halaman yang Anda cari tidak tersedia, sudah dipindahkan, atau tautannya tidak valid.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2">
          <Link
            to="/"
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#044B2F] hover:bg-[#033A24] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition"
          >
            <Home className="w-4 h-4" />
            Kembali ke Beranda
          </Link>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Halaman Sebelumnya
          </button>
        </div>
      </div>
    </div>
  );
}
