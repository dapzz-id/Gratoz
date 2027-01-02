import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView, type WebViewNavigation } from 'react-native-webview';
import { isAllowedHttpsWebViewUrl } from '../utils/safeUrl';
import { X } from 'lucide-react-native';
import { MicrosoftIconSvg } from './CategoryIcon';
import {
  completeMicrosoftFirebaseSignIn,
  MicrosoftSignInCancelledError,
} from '../lib/firebase';
import { COLORS, SHADOWS } from '../theme';

const OAuthWebView = WebView as unknown as React.ComponentType<any>;
const MICROSOFT_REDIRECT_URI = 'https://gratoz.com/__/auth/handler';

function randomToken(length: number): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

/**
 * Pure TypeScript SHA-256 -> lowercase hex (RFC 6234) so Firebase OIDC rawNonce
 * verification works on every Android/iOS JS runtime without native crypto plugins.
 */
function sha256Hex(ascii: string): string {
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const rotr = (n: number, x: number) => (x >>> n) | (x << (32 - n));

  const utf8 = unescape(encodeURIComponent(ascii));
  const words: number[] = [];
  for (let i = 0; i < utf8.length; i++) {
    words[i >>> 2] |= utf8.charCodeAt(i) << (24 - (i % 4) * 8);
  }
  const bitLen = utf8.length * 8;
  words[bitLen >>> 5] |= 0x80 << (24 - (bitLen % 32));
  words[((bitLen + 64) >>> 9 << 4) + 15] = bitLen;

  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
  ];

  const w = new Array<number>(64);
  for (let i = 0; i < words.length; i += 16) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let t = 0; t < 64; t++) {
      if (t < 16) {
        w[t] = words[i + t] | 0;
      } else {
        const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
        const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
      const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g;
      g = f;
      f = e;
      e = (d + temp1) | 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0;
    H[1] = (H[1] + b) | 0;
    H[2] = (H[2] + c) | 0;
    H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0;
    H[5] = (H[5] + f) | 0;
    H[6] = (H[6] + g) | 0;
    H[7] = (H[7] + h) | 0;
  }

  return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

function parseUrlParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parts = url.split(/[?#]/).slice(1);
  for (const part of parts) {
    if (!part) continue;
    for (const pair of part.split('&')) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const key = decodeURIComponent(pair.slice(0, idx));
      const val = decodeURIComponent((pair.slice(idx + 1) || '').replace(/\+/g, ' '));
      out[key] = val;
    }
  }
  return out;
}

export interface MicrosoftPopupResult {
  idToken: string;
  oauthAccessToken: string | null;
  email: string | null;
  name: string | null;
}

interface MicrosoftLoginModalProps {
  visible: boolean;
  clientId: string;
  tenantId?: string;
  onCancel: () => void;
  onSuccess: (res: MicrosoftPopupResult) => void;
  onError: (err: Error) => void;
}

export function MicrosoftLoginModal({
  visible,
  clientId,
  tenantId = 'common',
  onCancel,
  onSuccess,
  onError,
}: MicrosoftLoginModalProps) {
  const [exchanging, setExchanging] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const handledRef = useRef(false);

  const sessionNonce = useMemo(() => {
    if (!visible) return { rawNonce: '', state: '', authUrl: '' };
    const rawNonce = randomToken(32);
    const state = randomToken(24);
    const hashedNonce = sha256Hex(rawNonce);
    const safeTenant = (tenantId || 'common').trim() || 'common';
    const query =
      `client_id=${encodeURIComponent(clientId)}` +
      `&response_type=id_token` +
      `&redirect_uri=${encodeURIComponent(MICROSOFT_REDIRECT_URI)}` +
      `&response_mode=fragment` +
      `&scope=${encodeURIComponent('openid profile email')}` +
      `&state=${encodeURIComponent(state)}` +
      `&nonce=${encodeURIComponent(hashedNonce)}` +
      `&prompt=select_account`;

    return {
      rawNonce,
      state,
      authUrl: `https://login.microsoftonline.com/${encodeURIComponent(safeTenant)}/oauth2/v2.0/authorize?${query}`,
    };
  }, [visible, clientId, tenantId]);

  useEffect(() => {
    if (visible) {
      handledRef.current = false;
      setExchanging(false);
      setPageLoading(true);
    }
  }, [visible]);

  const handleRedirectUrl = async (url: string) => {
    if (handledRef.current) return;
    if (!url.startsWith(MICROSOFT_REDIRECT_URI)) return;
    handledRef.current = true;

    const params = parseUrlParams(url);
    if (params.error) {
      if (params.error === 'access_denied' || params.error === 'user_cancelled') {
        onError(new MicrosoftSignInCancelledError());
        return;
      }
      onError(new Error('Masuk dengan Microsoft gagal diproses. Silakan coba lagi beberapa saat.'));
      return;
    }

    if (!params.id_token || params.state !== sessionNonce.state) {
      onError(new Error('Sesi autentikasi Microsoft tidak valid. Silakan coba lagi.'));
      return;
    }

    setExchanging(true);
    try {
      const fbResult = await completeMicrosoftFirebaseSignIn(
        params.id_token,
        sessionNonce.rawNonce,
        params.access_token || null
      );
      onSuccess(fbResult);
    } catch (err) {
      onError(
        err instanceof Error
          ? err
          : new Error('Masuk dengan Microsoft gagal diproses. Silakan coba lagi.')
      );
    } finally {
      setExchanging(false);
    }
  };

  if (!visible || !clientId) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!exchanging) onCancel();
      }}
    >
      <View style={styles.backdrop}>
        <View style={styles.popupCard}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <MicrosoftIconSvg size={18} />
              <Text style={styles.headerTitle}>Masuk dengan Microsoft</Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                if (!exchanging) onCancel();
              }}
              disabled={exchanging}
              accessibilityLabel="Tutup"
              style={styles.closeBtn}
            >
              <X size={18} color={COLORS.slate700} />
            </TouchableOpacity>
          </View>

          <View style={styles.webContainer}>
            {exchanging ? (
              <View style={styles.centerOverlay}>
                <ActivityIndicator size="large" color={COLORS.forest} />
                <Text style={styles.loadingText}>Menyelesaikan login Microsoft...</Text>
              </View>
            ) : (
              <>
                <OAuthWebView
                  source={{ uri: sessionNonce.authUrl }}
                  originWhitelist={['https://*']}
                  allowFileAccess={false}
                  allowUniversalAccessFromFileURLs={false}
                  mixedContentMode="never"
                  incognito
                  onLoadStart={() => setPageLoading(true)}
                  onLoadEnd={() => setPageLoading(false)}
                  onShouldStartLoadWithRequest={(req: { url: string }) => {
                    if (req.url && req.url.startsWith(MICROSOFT_REDIRECT_URI)) {
                      void handleRedirectUrl(req.url);
                      return false;
                    }
                    return isAllowedHttpsWebViewUrl(req.url, [
                      'login.microsoftonline.com',
                      'login.live.com',
                      'account.live.com',
                      'login.microsoft.com',
                      '*.microsoftonline.com',
                      '*.live.com',
                      '*.msauth.net',
                      '*.msftauth.net',
                    ]);
                  }}
                  onNavigationStateChange={(navState: WebViewNavigation) => {
                    if (navState.url && navState.url.startsWith(MICROSOFT_REDIRECT_URI)) {
                      void handleRedirectUrl(navState.url);
                    }
                  }}
                  javaScriptEnabled
                  domStorageEnabled
                  thirdPartyCookiesEnabled
                  sharedCookiesEnabled
                  style={{ flex: 1, backgroundColor: '#FFFFFF' }}
                />
                {pageLoading && (
                  <View style={styles.topLoadingBar}>
                    <ActivityIndicator size="small" color={COLORS.forest} />
                    <Text style={styles.loadingHint}>Membuka jendela login Microsoft...</Text>
                  </View>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 44, 34, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 28,
  },
  popupCard: {
    width: '100%',
    maxWidth: 430,
    height: '82%',
    maxHeight: 680,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    overflow: 'hidden',
    ...SHADOWS.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: '#F8FAFC',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate200,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.slate900,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.slate200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  webContainer: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#FFFFFF',
  },
  centerOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.forest,
  },
  topLoadingBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 8,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.slate100,
  },
  loadingHint: {
    fontSize: 11.5,
    fontWeight: '600',
    color: COLORS.slate600,
  },
});
