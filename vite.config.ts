import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  resolve: {
    alias: {
      '@contracts': resolve(__dirname, 'src/contracts/index.ts'),
      '@core': resolve(__dirname, 'src/core'),
      '@world': resolve(__dirname, 'src/world'),
      '@tongues': resolve(__dirname, 'src/tongues'),
      '@spellsys': resolve(__dirname, 'src/spellsys'),
      '@curriculum': resolve(__dirname, 'src/curriculum'),
      '@combat': resolve(__dirname, 'src/combat'),
      '@ui': resolve(__dirname, 'src/ui'),
      '@i18n': resolve(__dirname, 'src/i18n'),
    },
  },
  server: { port: 5173, host: true },
  worker: { format: 'es' },
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    globals: true,
    environment: 'node',
  },
} as never);
