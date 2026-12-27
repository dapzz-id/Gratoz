import { createContext, useContext, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export const AdminHeroSlotContext = createContext<HTMLDivElement | null>(null);

/**
 * Renders the active desktop admin sub-page emerald hero banner into the shared
 * top slot above the 7-tab navigation bar inside AdminPortalPage.
 * Falls back to inline rendering if used outside AdminPortalPage.
 */
export function AdminDesktopHeroPortal({ children }: { children: ReactNode }) {
  const slot = useContext(AdminHeroSlotContext);
  if (slot) {
    return createPortal(children, slot);
  }
  return <>{children}</>;
}
