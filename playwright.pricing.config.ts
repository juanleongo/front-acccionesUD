import { defineConfig } from '@playwright/test';
import base from './playwright.responsive.config';

export default defineConfig({
  ...base,
  testMatch: ['landing-pricing.spec.ts'],
  timeout: 120_000,
  use: { ...base.use, actionTimeout: 10_000 },
  outputDir: 'test-results/landing-pricing',
  reporter: [
    ['list'],
    [
      'html',
      { outputFolder: 'playwright-report/landing-pricing', open: 'never' },
    ],
  ],
});
