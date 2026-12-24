import { Lock, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Category } from '../types/gratoz';
import { FoodGlyph, FunTicketsGlyph } from './CategoryIcon';

export function ComingSoonModal({
  category,
  onClose,
}: {
  category: Category | null;
  onClose: () => void;
}) {
  if (!category) return null;

  return (
    <div
      onClick={onClose}
      className="gratoz-backdrop fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="gratoz-pop bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mb-4">
          <Lock className="w-7 h-7" />
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-bold mb-2">
          Segera Hadir (Coming Soon)
        </div>

        <h3 className="text-xl font-extrabold text-slate-900">
          GRATOZ {category.name}
        </h3>
        <p className="text-sm font-semibold text-slate-500 mt-0.5">{category.tagline}</p>
        <p className="text-sm text-slate-600 mt-3 leading-relaxed">
          {category.description}
        </p>

        <div className="mt-4 p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-100 text-xs text-slate-700 leading-relaxed">
          Sesuai <strong>Roadmap GRATOZ</strong>, saat ini kategori yang sudah aktif penuh adalah{' '}
          <strong className="text-[#0B7A4B]">GRATOZ FOOD</strong> dan{' '}
          <strong className="text-violet-700">GRATOZ FUN</strong>. Kategori lainnya akan dibuka bertahap sesuai kesiapan mitra.
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5">
          <Link
            to="/category/food"
            onClick={onClose}
            className="gratoz-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-[#0B7A4B] hover:bg-[#065F3B] text-white text-xs font-bold"
          >
            <FoodGlyph className="w-4 h-4" />
            Jelajahi FOOD
          </Link>
          <Link
            to="/category/fun"
            onClick={onClose}
            className="gratoz-press flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold"
          >
            <FunTicketsGlyph className="w-4 h-4" cutoutColor="#7C3AED" />
            Jelajahi FUN
          </Link>
        </div>
      </div>
    </div>
  );
}
