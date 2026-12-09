/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: ['src/testing/setup.ts'],
    // Der erste Test einer Datei startet die App und braucht auf langsamen Rechnern länger als 5 s
    testTimeout: 15_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}', 'shared/**/*.ts', 'lib/**/*.ts', 'api/**/*.ts', 'middleware.ts'],
      exclude: ['src/main.tsx', '**/*.test.{ts,tsx}', 'lib/testing/**', 'src/testing/**'],
      // NFA-10: mindestens 70 % Testabdeckung
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 70,
        statements: 70,
      },
    },
  },
})
