export function SkeletonBox({ className = '' }: { className?: string }) {
  return <div className={`gratoz-skeleton rounded-xl ${className}`} aria-hidden="true" />;
}

export function HeroBannerSkeleton({ className = '' }: { className?: string }) {
  return (
    <div
      className={`rounded-3xl bg-white border border-slate-100 p-5 sm:p-7 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-3 flex-1 w-full">
          <SkeletonBox className="h-5 w-28 rounded-full" />
          <SkeletonBox className="h-7 w-3/4 max-w-sm" />
          <SkeletonBox className="h-4 w-2/3 max-w-xs" />
          <SkeletonBox className="h-10 w-36 rounded-2xl mt-2" />
        </div>
        <SkeletonBox className="w-full sm:w-56 h-32 sm:h-36 rounded-2xl shrink-0" />
      </div>
    </div>
  );
}

export function OfferCardSkeleton() {
  return (
    <div
      className="rounded-2xl bg-white border border-slate-100 overflow-hidden shadow-xs"
      aria-hidden="true"
    >
      <SkeletonBox className="w-full h-36 rounded-none" />
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center gap-2">
          <SkeletonBox className="h-5 w-16 rounded-full" />
          <SkeletonBox className="h-4 w-20 rounded-full" />
        </div>
        <SkeletonBox className="h-4 w-4/5" />
        <SkeletonBox className="h-3.5 w-3/5" />
        <div className="pt-1 flex items-center justify-between">
          <SkeletonBox className="h-3 w-24" />
          <SkeletonBox className="h-7 w-16 rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function ListRowSkeleton() {
  return (
    <div
      className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-white border border-slate-100"
      aria-hidden="true"
    >
      <SkeletonBox className="w-16 h-16 rounded-2xl shrink-0" />
      <div className="flex-1 min-w-0 space-y-2">
        <SkeletonBox className="h-4 w-3/4" />
        <SkeletonBox className="h-3 w-1/2" />
        <div className="flex items-center gap-2 pt-0.5">
          <SkeletonBox className="h-4 w-14 rounded-full" />
          <SkeletonBox className="h-3 w-20" />
        </div>
      </div>
    </div>
  );
}
