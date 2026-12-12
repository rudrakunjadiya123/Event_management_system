import { config } from 'dotenv';
import { defineConfig } from 'vitest/config';

config({ quiet: true });

export default defineConfig({
  test: {
    include: ['test/{unit,integration}/**/*.test.ts'],
    fileParallelism: false,
    coverage: {
      include: ['src/**/*.ts'],
      exclude: ['src/server.ts'],
      reporter: ['text', 'json-summary'],
    },
  },
});
