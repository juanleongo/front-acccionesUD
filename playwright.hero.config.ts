import base from './playwright.integration.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'hero-editorial.spec.ts',
    'home.spec.ts',
    'landing-pricing.spec.ts',
  ],
  outputDir: 'test-results/hero-editorial',
});
