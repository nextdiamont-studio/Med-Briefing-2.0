import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup/dom-setup.ts'],
    include: [
      'src/**/__tests__/**/*.dom.test.ts',
      'src/**/__tests__/**/*.dom.test.tsx',
    ],
    exclude: ['node_modules', 'dist', 'supabase'],
  },
});
