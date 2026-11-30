import { defineConfig } from '@playwright/test';
import base from './playwright.responsive.config';

export default defineConfig({
  ...base,
  testMatch: ['premium-integration.spec.ts'],
  timeout: 120_000,
  use: { ...base.use, actionTimeout: 10_000 },
  outputDir: 'test-results/premium-integration',
  reporter: [
    ['list'],
    [
      'html',
      { outputFolder: 'playwright-report/premium-integration', open: 'never' },
    ],
  ],
});
