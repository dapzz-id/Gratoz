import React, { useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Touch pull-to-refresh wrapper active when window scrollY <= 0.
 * Zero interference with normal scrolling once scrolled down.
 */
export function PullToRefresh({ onRefresh, children, className = '' }: PullToRefreshProps) {
  const [pullY, setPullY] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef<number | null>(null);

  const THRESHOLD = 68;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (refreshing || e.touches.length !== 1) return;
    if (window.scrollY <= 2) {
      startY.current = e.touches[0].clientY;
    } else {
      startY.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startY.current === null || refreshing) return;
    const dy = e.touches[0].clientY - startY.current;
    if (dy > 0 && window.scrollY <= 2) {
      // Elastic damping
      setPullY(Math.min(104, dy * 0.45));
    } else if (dy <= 0) {
      setPullY(0);
    }
  };

  const handleTouchEnd = async () => {
    if (startY.current === null) return;
    startY.current = null;

    if (pullY >= THRESHOLD && !refreshing) {
      setRefreshing(true);
      setPullY(46);
      try {
        await onRefresh();
      } finally {
        setRefreshing(false);
        setPullY(0);
      }
    } else {
      setPullY(0);
    }
  };

  const active = pullY > 4 || refreshing;

  return (
    <div
      className={`relative ${className}`}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={() => {
        void handleTouchEnd();
      }}
      onTouchCancel={() => {
        startY.current = null;
        setPullY(0);
      }}
    >
      {active && (
        <div
          className="flex items-center justify-center overflow-hidden transition-all duration-150"
          style={{ height: `${Math.max(refreshing ? 44 : 0, pullY)}px` }}
          aria-live="polite"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-emerald-200 shadow-xs text-[11px] font-bold text-emerald-700">
            <RefreshCw
              className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}
              style={{
                transform: refreshing ? undefined : `rotate(${Math.round(pullY * 3)}deg)`,
              }}
            />
            <span>
              {refreshing
                ? 'Memperbarui...'
                : pullY >= THRESHOLD
                  ? 'Lepas untuk muat ulang'
                  : 'Tarik ke bawah untuk segarkan'}
            </span>
          </div>
        </div>
      )}
      {children}
    </div>
  );
}
