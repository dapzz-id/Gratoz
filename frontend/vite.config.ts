import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const APP_BUILD_ID = new Date().toISOString();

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

function googleSearchConsolePlugin(verificationToken?: string): Plugin {
  const token = (verificationToken || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
  return {
    name: 'gratoz-google-site-verification',
    transformIndexHtml(html) {
      if (!token) return html;
      return html.replace(
        '</head>',
        `    <meta name="google-site-verification" content="${token}" />\n  </head>`
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      react(),
      tailwindcss(),
      gratozVersionPlugin(),
      googleSearchConsolePlugin(env.VITE_GOOGLE_SITE_VERIFICATION),
    ],
    define: {
      __APP_BUILD_ID__: JSON.stringify(APP_BUILD_ID),
    },
    server: {
      port: 5173,
      host: '127.0.0.1',
    },
  };
});
