import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@boardgame/shared': path.resolve(__dirname, 'shared/src/index.ts'),
    },
  },
  test: {
    include: ['server/tests/**/*.test.ts'],
    environment: 'node',
  },
});
