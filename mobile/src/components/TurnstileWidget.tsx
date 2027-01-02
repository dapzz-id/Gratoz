import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { apiRequest, WEB_ORIGIN } from '../api/client';
import { isAllowedHttpsWebViewUrl } from '../utils/safeUrl';

const TurnstileWebView = WebView as unknown as React.ComponentType<any>;

export interface TurnstilePublicConfig {
  enabled: boolean;
  site_key: string | null;
}

let cachedConfig: TurnstilePublicConfig | null = null;
let configPromise: Promise<TurnstilePublicConfig> | null = null;

export function fetchMobileTurnstileConfig(): Promise<TurnstilePublicConfig> {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  const envSiteKey = process.env.EXPO_PUBLIC_TURNSTILE_SITE_KEY;

  if (!configPromise) {
    configPromise = apiRequest<{ turnstile?: TurnstilePublicConfig }>('/security/config')
      .then((res) => {
        const cfg: TurnstilePublicConfig = {
          enabled: Boolean(res.turnstile?.enabled),
          site_key: res.turnstile?.site_key || envSiteKey || null,
        };
        cachedConfig = cfg;
        return cfg;
      })
      .catch(() => ({
        enabled: Boolean(envSiteKey),
        site_key: envSiteKey || null,
      }));
  }
  return configPromise;
}

export function useMobileTurnstileConfig(): TurnstilePublicConfig {
  const [config, setConfig] = useState<TurnstilePublicConfig>(
    () => cachedConfig || { enabled: false, site_key: null }
  );

  useEffect(() => {
    let active = true;
    fetchMobileTurnstileConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  return config;
}

function deriveFrontendOrigin(): string {
  return WEB_ORIGIN
    .replace('://api-dev.', '://dev.')
    .replace('://api.', '://');
}

interface TurnstileWidgetProps {
  onToken: (token: string | null) => void;
  resetKey?: number;
}

export function TurnstileWidget({ onToken, resetKey = 0 }: TurnstileWidgetProps) {
  const config = useMobileTurnstileConfig();
  const baseUrl = useMemo(() => deriveFrontendOrigin(), []);

  const html = useMemo(() => {
    if (!config.enabled || !config.site_key) return '';
    const safeSiteKey = config.site_key.replace(/[^a-zA-Z0-9_-]/g, '');
    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
  <script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>
  <style>
    body { margin: 0; padding: 4px 0; display: flex; justify-content: center; align-items: center; background: transparent; }
  </style>
</head>
<body>
  <div id="cf-turnstile"></div>
  <script>
    function renderWidget() {
      if (!window.turnstile) {
        setTimeout(renderWidget, 150);
        return;
      }
      window.turnstile.render('#cf-turnstile', {
        sitekey: '${safeSiteKey}',
        theme: 'light',
        callback: function(token) {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'token', token: token }));
        },
        'expired-callback': function() {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear' }));
        },
        'error-callback': function() {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'clear' }));
        }
      });
    }
    renderWidget();
  </script>
</body>
</html>`;
  }, [config.enabled, config.site_key]);

  if (!config.enabled || !config.site_key) {
    return null;
  }

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const payload = JSON.parse(event.nativeEvent.data) as { type?: string; token?: string };
      if (payload.type === 'token' && payload.token) {
        onToken(payload.token);
      } else {
        onToken(null);
      }
    } catch {
      onToken(null);
    }
  };

  return (
    <View style={styles.wrap}>
      <TurnstileWebView
        key={`ts-${resetKey}`}
        source={{ html, baseUrl }}
        originWhitelist={['about:blank', 'https://*']}
        allowFileAccess={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        onShouldStartLoadWithRequest={(req: { url: string }) => {
          if (!req.url || req.url === 'about:blank' || req.url.startsWith(baseUrl)) {
            return true;
          }
          return isAllowedHttpsWebViewUrl(req.url, ['challenges.cloudflare.com', '*.cloudflare.com']);
        }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    height: 76,
    width: '100%',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  webview: {
    width: 310,
    height: 74,
    backgroundColor: 'transparent',
  },
});
