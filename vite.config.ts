import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: process.env.SUITE_BEVERAGE_BUILD_DIR ? resolve(process.env.SUITE_BEVERAGE_BUILD_DIR) : 'dist',
    sourcemap: false,
  },
});
