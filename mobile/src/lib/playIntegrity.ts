import { NativeModules, Platform } from 'react-native';
import { apiRequest } from '../api/client';

export interface PlayIntegrityPayload {
  client_platform: 'android';
  play_integrity_token: string;
  play_integrity_nonce: string;
}

interface ChallengeResponse {
  enabled: boolean;
  cloud_project_number: string;
  package_name: string;
  nonce: string;
  expires_in: number;
}

interface NativePlayIntegrityModule {
  requestIntegrityToken: (cloudProjectNumber: string, nonce: string) => Promise<string>;
}

const nativeIntegrity = NativeModules.GratozPlayIntegrity as NativePlayIntegrityModule | undefined;

export async function getPlayIntegrityPayload(
  purpose: 'auth' | 'wallet_topup' | 'voucher_claim' = 'auth'
): Promise<PlayIntegrityPayload | { client_platform?: 'android' }> {
  if (Platform.OS !== 'android') {
    return {};
  }

  // Only attempt native Play Integrity when compiled in the native Android APK/AAB
  if (!nativeIntegrity || typeof nativeIntegrity.requestIntegrityToken !== 'function') {
    return {};
  }

  try {
    const challenge = await apiRequest<ChallengeResponse>('/security/play-integrity/challenge', {
      method: 'POST',
      body: JSON.stringify({ purpose }),
    });

    if (!challenge.enabled || !challenge.cloud_project_number || !challenge.nonce) {
      return {};
    }

    const token = await nativeIntegrity.requestIntegrityToken(
      String(challenge.cloud_project_number),
      challenge.nonce
    );

    if (!token) {
      return {};
    }

    return {
      client_platform: 'android',
      play_integrity_token: token,
      play_integrity_nonce: challenge.nonce,
    };
  } catch {
    // Allow fallback to Turnstile on dev/Expo Go builds unless backend enforces Play Integrity
    return {};
  }
}
