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
import { apiRequest } from '../api/client';
import { GithubIconSvg } from './CategoryIcon';
import {
  completeGithubFirebaseSignIn,
  GithubSignInCancelledError,
} from '../lib/firebase';
import { COLORS, SHADOWS } from '../theme';

const OAuthWebView = WebView as unknown as React.ComponentType<any>;

function randomState(length = 24): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  for (let i = 0; i < length; i++) {
    out += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return out;
}

function parseQueryParams(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const queryStart = url.indexOf('?');
  if (queryStart === -1) return out;
  const hashStart = url.indexOf('#', queryStart);
  const rawQuery =
    hashStart === -1 ? url.slice(queryStart + 1) : url.slice(queryStart + 1, hashStart);
  for (const pair of rawQuery.split('&')) {
    if (!pair) continue;
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = decodeURIComponent(pair.slice(0, idx));
    const val = decodeURIComponent((pair.slice(idx + 1) || '').replace(/\+/g, ' '));
    out[key] = val;
  }
  return out;
}

export interface GithubPopupResult {
  idToken: string;
  oauthAccessToken: string | null;
  email: string | null;
  name: string | null;
}

interface GithubLoginModalProps {
  visible: boolean;
  clientId: string;
  redirectUri: string;
  onCancel: () => void;
  onSuccess: (res: GithubPopupResult) => void;
  onError: (err: Error) => void;
}

export function GithubLoginModal({
  visible,
  clientId,
  redirectUri,
  onCancel,
  onSuccess,
  onError,
}: GithubLoginModalProps) {
  const [exchanging, setExchanging] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const handledRef = useRef(false);

  const authSession = useMemo(() => {
    if (!visible || !clientId || !redirectUri) {
      return { state: '', authUrl: '' };
    }
    const state = randomState(28);
    const authUrl =
      `https://github.com/login/oauth/authorize` +
      `?client_id=${encodeURIComponent(clientId)}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent('read:user user:email')}` +
      `&state=${encodeURIComponent(state)}`;

    return { state, authUrl };
  }, [visible, clientId, redirectUri]);

  useEffect(() => {
    if (visible) {
      handledRef.current = false;
      setExchanging(false);
      setPageLoading(true);
    }
  }, [visible]);

  const handleCallbackUrl = async (url: string) => {
    if (handledRef.current) return;
    if (!url.startsWith(redirectUri)) return;
    handledRef.current = true;

    const params = parseQueryParams(url);
    if (params.error) {
      if (params.error === 'access_denied') {
        onError(new GithubSignInCancelledError());
        return;
      }
      onError(new Error('Masuk dengan GitHub gagal diproses. Silakan coba lagi beberapa saat.'));
      return;
    }

    if (!params.code || params.state !== authSession.state) {
      onError(new Error('Sesi autentikasi GitHub tidak valid. Silakan coba lagi.'));
      return;
    }

    setExchanging(true);
    try {
      const exchanged = await apiRequest<{ access_token: string }>('/auth/github/exchange', {
        method: 'POST',
        body: JSON.stringify({
          code: params.code,
          redirect_uri: redirectUri,
        }),
      });
      if (!exchanged.access_token) {
        throw new Error('Gagal mendapatkan token akses GitHub.');
      }
      const fbResult = await completeGithubFirebaseSignIn(exchanged.access_token);
      onSuccess(fbResult);
    } catch (err) {
      onError(
        err instanceof Error
          ? err
          : new Error('Masuk dengan GitHub gagal diproses. Silakan coba lagi.')
      );
    } finally {
      setExchanging(false);
    }
  };

  if (!visible || !clientId || !redirectUri) {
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
              <GithubIconSvg size={18} />
              <Text style={styles.headerTitle}>Masuk dengan GitHub</Text>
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
                <Text style={styles.loadingText}>Menyelesaikan login GitHub...</Text>
              </View>
            ) : (
              <>
                <OAuthWebView
                  source={{ uri: authSession.authUrl }}
                  originWhitelist={['https://*']}
                  allowFileAccess={false}
                  allowUniversalAccessFromFileURLs={false}
                  mixedContentMode="never"
                  incognito
                  onLoadStart={() => setPageLoading(true)}
                  onLoadEnd={() => setPageLoading(false)}
                  onShouldStartLoadWithRequest={(req: { url: string }) => {
                    if (req.url && req.url.startsWith(redirectUri)) {
                      void handleCallbackUrl(req.url);
                      return false;
                    }
                    return isAllowedHttpsWebViewUrl(req.url, [
                      'github.com',
                      '*.github.com',
                      '*.githubusercontent.com',
                    ]);
                  }}
                  onNavigationStateChange={(navState: WebViewNavigation) => {
                    if (navState.url && navState.url.startsWith(redirectUri)) {
                      void handleCallbackUrl(navState.url);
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
                    <Text style={styles.loadingHint}>Membuka jendela login GitHub...</Text>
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
