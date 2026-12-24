import { useEffect, useState } from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { CategoryIcon } from '../components/CategoryIcon';
import { ComingSoonModal } from '../components/ComingSoonModal';
import { useAuth } from '../context/AuthContext';
import type { Category } from '../types/gratoz';

export function CategoriesPage() {
  const { isMobileView } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [filter, setFilter] = useState<'all' | 'active' | 'coming_soon'>('all');
  const [selectedComingSoon, setSelectedComingSoon] = useState<Category | null>(null);

  useEffect(() => {
    apiRequest<{ categories: Category[] }>('/categories').then((res) => {
      setCategories(res.categories);
    });
  }, []);

  const filtered = categories.filter((c) => (filter === 'all' ? true : c.status === filter));

  return (
    <div className={`max-w-4xl mx-auto w-full ${isMobileView ? 'px-4 py-4 space-y-4' : 'px-6 py-6 space-y-5'}`}>
      <div>
        <h1 className={`${isMobileView ? 'text-xl' : 'text-2xl'} font-extrabold text-slate-900`}>Kategori</h1>
        <p className={`${isMobileView ? 'text-xs' : 'text-sm'} text-slate-500 mt-1`}>
          Saat ini kategori <strong>FOOD</strong> dan <strong>FUN</strong> aktif untuk pilot utama. Kategori lain berstatus Segera Hadir.
        </p>
      </div>

      {/* Filter Tabs matching Image 1 Screen 3 */}
      <div className={`bg-white p-1 rounded-2xl border border-slate-200 gap-1 ${isMobileView ? 'grid grid-cols-3 w-full' : 'inline-flex p-1.5'}`}>
        {[
          { id: 'all', label: 'Semua' },
          { id: 'active', label: 'Aktif (2)' },
          { id: 'coming_soon', label: 'Segera Hadir (5)' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id as 'all' | 'active' | 'coming_soon')}
            className={`${isMobileView ? 'px-2 py-2 text-[11px] whitespace-nowrap truncate' : 'px-3.5 py-2 text-xs'} rounded-xl font-bold transition cursor-pointer ${
              filter === t.id ? 'bg-[#0B7A4B] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div key={filter} className={`gratoz-page-enter grid gap-3 ${isMobileView ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {filtered.map((cat) => {
          const isActive = cat.status === 'active';
          const isFun = cat.slug === 'fun';

          if (isActive) {
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="gratoz-press bg-white rounded-2xl p-4 border border-slate-200 hover:border-[#0B7A4B] shadow-xs hover:shadow-md transition flex items-center justify-between gap-3.5"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <CategoryIcon slug={cat.slug} variant="circle" size={48} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-extrabold text-slate-900 text-base">{cat.name}</h2>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                          isFun ? 'bg-violet-100 text-violet-700' : 'bg-emerald-100 text-[#0B7A4B]'
                        }`}
                      >
                        Aktif
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{cat.tagline}</p>
                    <p className="text-[11px] font-semibold text-slate-700 mt-1">
                      {cat.active_offers_count ?? 0} penawaran tersedia
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </Link>
            );
          }

          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedComingSoon(cat)}
              className="bg-slate-50/90 rounded-2xl p-4 border border-slate-200/80 hover:bg-white transition flex items-center justify-between gap-3.5 text-left opacity-85 hover:opacity-100 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <CategoryIcon slug={cat.slug} variant="circle" size={48} />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-slate-700 text-base">{cat.name}</h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-200/80 text-slate-600 text-[10px] font-bold">
                      <Lock className="w-2.5 h-2.5" />
                      Segera hadir
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">{cat.tagline}</p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-300 shrink-0" />
            </button>
          );
        })}
      </div>

      <ComingSoonModal
        category={selectedComingSoon}
        onClose={() => setSelectedComingSoon(null)}
      />
    </div>
  );
}
