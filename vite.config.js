import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, open: false },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/scheduler')) {
            return 'react-vendor';
          }
          if (id.includes('src/data/worldBosses.js')) return 'world-bosses';
          if (id.includes('/src/data/')) return 'game-data';
          return undefined;
        },
      },
    },
  },
});
