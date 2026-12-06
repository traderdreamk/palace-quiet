import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相對路徑 './'，無論 GitHub 專案命名為何（如 rumeng、ru-meng）都能直接部署上線
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          react: ['react', 'react-dom'],
        },
      },
    },
  },
});
