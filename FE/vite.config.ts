import react from '@vitejs/plugin-react'
import mkcert from 'vite-plugin-mkcert'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backendUrl =
    env.BACKEND_URL ||
    env.VITE_BACKEND_URL ||
    process.env.BACKEND_URL ||
    process.env.VITE_BACKEND_URL ||
    'http://node_backend_dev:3000';

  return {
    plugins: [react(), mkcert()],
    server: {
      https: true as any,
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true,
          secure: false,
        },
      },
    },
  };
});
