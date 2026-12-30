import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/gratoz';

export function getAuthenticatedHomePath(role?: UserRole | string): string {
  switch (role) {
    case 'partner_owner':
    case 'partner_staff':
      return '/business';
    case 'marketing':
      return '/marketing';
    case 'management':
      return '/management';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}

export function GuestOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  const isMobileSocialHandoff = Boolean(params.get('mobile_social') && params.get('mobile_state'));

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-[50vh]">
        <div className="w-8 h-8 rounded-full border-3 border-emerald-200 border-t-[#0B7A4B] animate-spin" />
      </div>
    );
  }

  if (user && !isMobileSocialHandoff) {
    return <Navigate to={getAuthenticatedHomePath(user.role)} replace />;
  }

  return <>{children}</>;
}
