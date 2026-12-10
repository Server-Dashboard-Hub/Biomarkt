import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // './' = relative Pfade: funktioniert auf GitHub Pages unter jedem Repo-Namen,
  // ohne dass hier der Repository-Name eingetragen werden muss.
  base: './',
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
