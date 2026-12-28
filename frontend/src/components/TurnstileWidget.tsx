import { useEffect, useRef, useState } from 'react';
import { apiRequest } from '../api/client';

interface TurnstilePublicConfig {
  enabled: boolean;
  site_key: string | null;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          'expired-callback'?: () => void;
          'error-callback'?: () => void;
          theme?: 'light' | 'dark' | 'auto';
          size?: 'normal' | 'compact' | 'flexible';
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

let cachedConfig: TurnstilePublicConfig | null = null;
let configPromise: Promise<TurnstilePublicConfig> | null = null;
let scriptPromise: Promise<void> | null = null;

export function fetchTurnstileConfig(): Promise<TurnstilePublicConfig> {
  if (cachedConfig) return Promise.resolve(cachedConfig);
  const envSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;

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
      .catch(() => {
        const fallback: TurnstilePublicConfig = {
          enabled: Boolean(envSiteKey),
          site_key: envSiteKey || null,
        };
        return fallback;
      });
  }
  return configPromise;
}

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.turnstile) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-gratoz-turnstile="true"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Turnstile script failed')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.dataset.gratozTurnstile = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Gagal memuat Cloudflare Turnstile'));
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function useTurnstileConfig(): TurnstilePublicConfig {
  const [config, setConfig] = useState<TurnstilePublicConfig>(
    () => cachedConfig || { enabled: false, site_key: null }
  );

  useEffect(() => {
    let active = true;
    fetchTurnstileConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  return config;
}

interface TurnstileWidgetProps {
  onToken: (token: string | null) => void;
  resetKey?: number;
}

export function TurnstileWidget({ onToken, resetKey = 0 }: TurnstileWidgetProps) {
  const config = useTurnstileConfig();
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  onTokenRef.current = onToken;

  useEffect(() => {
    if (!config.enabled || !config.site_key) return;
    let active = true;

    loadTurnstileScript()
      .then(() => {
        if (!active || !containerRef.current || !window.turnstile) return;
        if (widgetIdRef.current) {
          try {
            window.turnstile.remove(widgetIdRef.current);
          } catch {
            // ignore
          }
          widgetIdRef.current = null;
        }
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: config.site_key!,
          theme: 'light',
          size: 'flexible',
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(null),
          'error-callback': () => onTokenRef.current(null),
        });
      })
      .catch(() => {
        onTokenRef.current(null);
      });

    return () => {
      active = false;
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore
        }
        widgetIdRef.current = null;
      }
    };
  }, [config.enabled, config.site_key]);

  useEffect(() => {
    if (resetKey > 0 && widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        onTokenRef.current(null);
      } catch {
        // ignore
      }
    }
  }, [resetKey]);

  if (!config.enabled || !config.site_key) {
    return null;
  }

  return (
    <div className="py-1 flex justify-center">
      <div ref={containerRef} className="min-h-[65px] w-full flex justify-center" />
    </div>
  );
}
