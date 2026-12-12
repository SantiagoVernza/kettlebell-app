/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { serviceWorker } from './build/sw-plugin';

export default defineConfig({
  base: './',
  plugins: [preact(), serviceWorker()],
  server: { port: 5173, host: true },
  preview: { port: 4173 },
  test: { environment: 'node' },
});
