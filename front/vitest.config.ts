import { defineConfig } from 'vitest/config'

export default defineConfig({
  esbuild: { jsx: 'automatic' },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/prepare-test-materials.ts'],
    exclude: process.env.RESOURCE_ORIGIN ? [] : ['src/lib/{vocabulary,word-pictures,word-sentences}.test.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
