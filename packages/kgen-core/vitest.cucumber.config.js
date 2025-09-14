import { defineConfig } from 'vitest/config';
import { cucumber } from '@amiceli/vitest-cucumber';

export default defineConfig({
  plugins: [cucumber()],
  test: {
    globals: true,
    environment: 'node'
  }
});