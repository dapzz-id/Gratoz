import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const APP_BUILD_ID = new Date().toISOString();

const PRODUCTION_CSP = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "script-src 'self' https://challenges.cloudflare.com https://apis.google.com https://www.gstatic.com https://connect.facebook.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.gratoz.com https://*.googleapis.com https://*.firebaseio.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.firebaseapp.com https://challenges.cloudflare.com https://nominatim.openstreetmap.org https://router.project-osrm.org http://127.0.0.1:8000 http://localhost:8000",
  "frame-src 'self' https://challenges.cloudflare.com https://*.firebaseapp.com https://accounts.google.com https://www.facebook.com https://github.com https://login.microsoftonline.com",
  "worker-src 'self' blob:",
  "form-action 'self' https://gratoz.com https://dev.gratoz.com",
].join('; ');

function gratozCspPlugin(): Plugin {
  return {
    name: 'gratoz-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: PRODUCTION_CSP,
          },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

function gratozVersionPlugin(): Plugin {
  return {
    name: 'gratoz-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ buildId: APP_BUILD_ID, builtAt: APP_BUILD_ID }),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), gratozVersionPlugin(), gratozCspPlugin()],
  define: {
    __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
  },
});
