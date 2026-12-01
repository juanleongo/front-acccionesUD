import base from './playwright.responsive.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'frontend-updates.spec.ts',
    'financial-chart.spec.ts',
    'registration.spec.ts',
    'profile-brokers-polish.spec.ts',
    'landing-pricing.spec.ts',
    'account-preferences.spec.ts',
  ],
  workers: 2,
  outputDir: 'test-results/integration',
  reporter: [['list']],
});
