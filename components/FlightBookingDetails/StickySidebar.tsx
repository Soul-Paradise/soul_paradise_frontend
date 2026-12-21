'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Gap kept below the sidebar when its end is on screen. */
const GAP = 16;

interface StickySidebarProps {
  children: ReactNode;
  /** Resting offset: must clear whatever stays fixed at the top of the page. */
  topClass?: string;
}

/**
 * Desktop sidebar that stays on screen and scrolls with the page.
 *
 * A sidebar shorter than the screen simply sticks to the top. A taller one
 * moves with the page until its end is visible, then stays there; scrolling
 * back up brings its start back straight away. So everything in it can be
 * reached with the normal page scroll, without a second scrollbar.
 */
export const StickySidebar = ({
  children,
  topClass = 'top-[calc(9rem+var(--staging-h))]',
}: StickySidebarProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Resting offset from topClass (includes the staging banner).
    const maxTop = parseFloat(getComputedStyle(el).top) || GAP;
    let top = maxTop;
    let lastY = window.scrollY;

    const update = () => {
      const y = window.scrollY;
      const minTop = Math.min(maxTop, window.innerHeight - el.offsetHeight - GAP);
      top = Math.min(maxTop, Math.max(minTop, top - (y - lastY)));
      lastY = y;
      el.style.top = `${top}px`;
    };

    update();
    // Opening a panel changes the height, which changes how far it can move.
    const observer = new ResizeObserver(update);
    observer.observe(el);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <aside className="hidden w-80 flex-shrink-0 lg:block">
      <div ref={ref} className={`sticky space-y-6 ${topClass}`}>
        {children}
      </div>
    </aside>
  );
};
