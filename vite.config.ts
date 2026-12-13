import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // chemins relatifs : marche à la racine comme sous /oneiros/ (GitHub Pages)
  base: './',
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
} as Parameters<typeof defineConfig>[0]);
