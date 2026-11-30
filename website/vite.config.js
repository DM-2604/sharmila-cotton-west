import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2019',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        // Core React in its own long-cached chunk. three.js / r3f are split automatically
        // because the hero scene is loaded with a dynamic import().
        manualChunks(id) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|@remix-run\/router|scheduler)\//.test(id)) return 'react';
        },
      },
    },
  },
  server: { port: 5173 },
});
