import type { RefObject } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

function getVisiblePageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis')[] = [1];
  if (current > 3) pages.push('ellipsis');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let p = start; p <= end; p++) pages.push(p);
  if (current < total - 2) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const startIdx = (safePage - 1) * pageSize;
  const slice = items.slice(startIdx, startIdx + pageSize);
  const rangeStart = totalItems === 0 ? 0 : startIdx + 1;
  const rangeEnd = Math.min(startIdx + pageSize, totalItems);
  return { slice, totalItems, totalPages, safePage, startIdx, rangeStart, rangeEnd };
}

export function AdminPagination({
  page,
  totalItems,
  pageSize,
  itemLabel = 'data',
  compact = false,
  scrollTargetRef,
  onPageChange,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  compact?: boolean;
  scrollTargetRef?: RefObject<HTMLDivElement | null>;
  onPageChange: (nextPage: number) => void;
}) {
  if (totalItems === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));
  const startIdx = (safePage - 1) * pageSize;
  const rangeStart = startIdx + 1;
  const rangeEnd = Math.min(startIdx + pageSize, totalItems);
  const visiblePages = getVisiblePageNumbers(safePage, totalPages);

  const goTo = (next: number) => {
    const clamped = Math.max(1, Math.min(next, totalPages));
    if (clamped === safePage) return;
    onPageChange(clamped);
    scrollTargetRef?.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (totalPages <= 1) {
    return (
      <p className="text-center text-[11px] font-medium text-slate-500 pt-1">
        Menampilkan {rangeStart}–{rangeEnd} dari {totalItems.toLocaleString('id-ID')} {itemLabel} • Hal 1/1
      </p>
    );
  }

  if (compact) {
    return (
      <div className="pt-1 space-y-1.5">
        <div className="bg-white rounded-2xl border border-slate-200/90 p-2 shadow-2xs flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={() => goTo(safePage - 1)}
            disabled={safePage <= 1}
            aria-label="Halaman sebelumnya"
            className="gratoz-press h-8 px-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {visiblePages.map((item, idx) =>
              item === 'ellipsis' ? (
                <span key={`m-el-${idx}`} className="px-1 text-xs font-bold text-slate-400">
                  …
                </span>
              ) : (
                <button
                  key={`m-pg-${item}`}
                  type="button"
                  onClick={() => goTo(item)}
                  className={`gratoz-press w-8 h-8 rounded-xl text-xs font-extrabold cursor-pointer shrink-0 transition ${
                    item === safePage
                      ? 'bg-[#0B7A4B] text-white shadow-xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {item}
                </button>
              )
            )}
          </div>

          <button
            type="button"
            onClick={() => goTo(safePage + 1)}
            disabled={safePage >= totalPages}
            className={`gratoz-press h-8 px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 transition ${
              safePage >= totalPages
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : 'bg-[#0B7A4B] hover:bg-[#065F3B] text-white shadow-xs cursor-pointer'
            }`}
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <p className="text-center text-[11px] font-medium text-slate-500">
          Menampilkan {rangeStart}–{rangeEnd} dari {totalItems.toLocaleString('id-ID')} {itemLabel} • Hal {safePage}/{totalPages}
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 px-4 py-3 shadow-2xs flex items-center justify-between gap-4">
      <p className="text-xs font-medium text-slate-500">
        Menampilkan <span className="font-bold text-slate-800">{rangeStart}–{rangeEnd}</span> dari{' '}
        <span className="font-bold text-slate-800">{totalItems.toLocaleString('id-ID')}</span> {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => goTo(safePage - 1)}
          disabled={safePage <= 1}
          className="gratoz-press h-9 px-3 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Sebelumnya</span>
        </button>

        {visiblePages.map((item, idx) =>
          item === 'ellipsis' ? (
            <span key={`d-el-${idx}`} className="px-1.5 text-xs font-bold text-slate-400">
              …
            </span>
          ) : (
            <button
              key={`d-pg-${item}`}
              type="button"
              onClick={() => goTo(item)}
              className={`gratoz-press w-9 h-9 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                item === safePage
                  ? 'bg-[#0B7A4B] text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100 border border-transparent'
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          onClick={() => goTo(safePage + 1)}
          disabled={safePage >= totalPages}
          className={`gratoz-press h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 transition ${
            safePage >= totalPages
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'bg-[#0B7A4B] hover:bg-[#065F3B] text-white shadow-xs cursor-pointer'
          }`}
        >
          <span>Selanjutnya</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
