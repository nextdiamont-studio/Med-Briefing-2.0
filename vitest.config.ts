import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    globals: false,
    environment: 'node',
    // Apenas testes que usam Vitest (importam de 'vitest').
    // Testes legados que usam node:test ficam de fora — rodam com `node --test`.
    include: ['src/**/__tests__/**/*.vitest.test.ts', 'src/**/__tests__/specialty-context.test.ts'],
    exclude: ['node_modules', 'dist', 'supabase'],
  },
});
