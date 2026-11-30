import base from './playwright.responsive.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'admin-operations.spec.ts',
    'order-guidance.spec.ts',
    'login-loading.spec.ts',
  ],
  outputDir: 'test-results/usability',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report/usability', open: 'never' }],
  ],
});
