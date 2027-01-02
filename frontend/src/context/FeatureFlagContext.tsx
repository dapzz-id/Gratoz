import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import type { ResolvedFeatureFlag } from '../types/gratoz';
import { useAuth } from './AuthContext';

interface FeatureFlagContextValue {
  features: Record<string, ResolvedFeatureFlag>;
  loading: boolean;
  walletPayoutEnabled: boolean;
  walletPolicyNote: string;
  isFeatureEnabled: (key: string) => boolean;
  getFeatureNotice: (key: string) => string | null;
  isBetaFeatureAccess: (key: string) => boolean;
  refreshFeatures: () => Promise<void>;
}

const FeatureFlagContext = createContext<FeatureFlagContextValue | null>(null);

export function FeatureFlagProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [features, setFeatures] = useState<Record<string, ResolvedFeatureFlag>>({});
  const [loading, setLoading] = useState(true);
  const [walletPayoutEnabled, setWalletPayoutEnabled] = useState(false);
  const [walletPolicyNote, setWalletPolicyNote] = useState(
    'Saldo member GRATOZ tidak dapat dicairkan (non-payout) dan hanya berlaku untuk klaim voucher.'
  );

  const refreshFeatures = useCallback(async () => {
    try {
      const res = await apiRequest<{
        features: Record<string, ResolvedFeatureFlag>;
        wallet_policy?: { payout_enabled: boolean; note: string };
      }>('/features');
      setFeatures(res.features || {});
      if (res.wallet_policy) {
        setWalletPayoutEnabled(Boolean(res.wallet_policy.payout_enabled));
        if (res.wallet_policy.note) {
          setWalletPolicyNote(res.wallet_policy.note);
        }
      }
    } catch {
      // Fail-open on transient network error; backend still enforces server-side.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshFeatures();
  }, [refreshFeatures, user?.id, user?.role]);

  const isFeatureEnabled = useCallback(
    (key: string): boolean => {
      const flag = features[key];
      return flag ? flag.enabled : true;
    },
    [features]
  );

  const getFeatureNotice = useCallback(
    (key: string): string | null => {
      const flag = features[key];
      if (!flag || flag.enabled) return null;
      return flag.maintenance_message || 'Fitur ini sedang dinonaktifkan sementara untuk pemeliharaan.';
    },
    [features]
  );

  const isBetaFeatureAccess = useCallback(
    (key: string): boolean => {
      const flag = features[key];
      return Boolean(flag && flag.enabled && flag.is_beta_access);
    },
    [features]
  );

  return (
    <FeatureFlagContext.Provider
      value={{
        features,
        loading,
        walletPayoutEnabled,
        walletPolicyNote,
        isFeatureEnabled,
        getFeatureNotice,
        isBetaFeatureAccess,
        refreshFeatures,
      }}
    >
      {children}
    </FeatureFlagContext.Provider>
  );
}

export function useFeatureFlags(): FeatureFlagContextValue {
  const ctx = useContext(FeatureFlagContext);
  if (!ctx) {
    throw new Error('useFeatureFlags must be used within FeatureFlagProvider');
  }
  return ctx;
}
