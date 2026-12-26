import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// In development the app proxies /api and /socket.io to your backend,
// so the browser only ever talks to localhost:5173 and CORS never applies.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.BACKEND_URL || 'http://localhost:5000';
  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target, changeOrigin: true },
        '/socket.io': { target, changeOrigin: true, ws: true },
      },
    },
  };
});
