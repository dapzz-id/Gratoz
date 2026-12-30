import React, { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';

interface SwipeToDismissRowProps {
  children: React.ReactNode;
  onDismiss: () => void | Promise<void>;
  dismissLabel?: string;
  disabled?: boolean;
  className?: string;
}

/**
 * Horizontal swipe-to-dismiss wrapper with an accessible fallback action button.
 * Supports touch drag (swipe left >= 84px to trigger) without blocking vertical scrolling.
 */
export function SwipeToDismissRow({
  children,
  onDismiss,
  dismissLabel = 'Hapus',
  disabled = false,
  className = '',
}: SwipeToDismissRowProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [dismissing, setDismissing] = useState(false);
  const startPos = useRef<{ x: number; y: number } | null>(null);
  const lockDirection = useRef<'horizontal' | 'vertical' | null>(null);

  const THRESHOLD = 84;

  const triggerDismiss = async () => {
    if (disabled || dismissing) return;
    setDismissing(true);
    setOffsetX(-320);
    window.setTimeout(async () => {
      try {
        await onDismiss();
      } finally {
        setDismissing(false);
        setOffsetX(0);
      }
    }, 180);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (disabled || dismissing || e.touches.length !== 1) return;
    startPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    lockDirection.current = null;
    setDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!startPos.current || disabled || dismissing) return;
    const dx = e.touches[0].clientX - startPos.current.x;
    const dy = e.touches[0].clientY - startPos.current.y;

    if (!lockDirection.current) {
      if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
        lockDirection.current = Math.abs(dx) > Math.abs(dy) ? 'horizontal' : 'vertical';
      }
    }

    if (lockDirection.current === 'horizontal') {
      // Allow swiping left cleanly, slight resistance on right
      const next = dx < 0 ? Math.max(dx, -160) : Math.min(dx * 0.2, 24);
      setOffsetX(next);
    }
  };

  const handleTouchEnd = () => {
    if (!startPos.current) return;
    setDragging(false);
    if (lockDirection.current === 'horizontal' && offsetX <= -THRESHOLD) {
      void triggerDismiss();
    } else {
      setOffsetX(0);
    }
    startPos.current = null;
    lockDirection.current = null;
  };

  const revealRatio = Math.min(1, Math.max(0, Math.abs(offsetX) / THRESHOLD));

  return (
    <div
      className={`relative overflow-hidden rounded-2xl transition-all duration-200 ${
        dismissing ? 'opacity-0 max-h-0 my-0 scale-95' : 'opacity-100'
      } ${className}`}
    >
      {/* Red Trash Reveal Backdrop */}
      <div
        className="absolute inset-0 bg-gradient-to-l from-rose-600 to-rose-500 flex items-center justify-end px-5 text-white rounded-2xl pointer-events-none"
        style={{ opacity: offsetX < -4 ? Math.max(0.25, revealRatio) : 0 }}
        aria-hidden="true"
      >
        <div className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide">
          <Trash2 className="w-4 h-4" />
          <span>{dismissLabel}</span>
        </div>
      </div>

      {/* Foreground Content + Hover Dismiss Trigger for Desktop */}
      <div
        className="relative group"
        style={{
          transform: `translateX(${offsetX}px)`,
          transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        {children}

        {!disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              void triggerDismiss();
            }}
            title={dismissLabel}
            aria-label={dismissLabel}
            className="hidden sm:inline-flex opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full bg-white/95 hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 shadow-xs items-center justify-center cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
