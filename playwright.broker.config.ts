import base from './playwright.integration.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'broker-dashboard.spec.ts',
    'profile-brokers-polish.spec.ts',
    'broker-proposal.spec.ts',
    'broker-reports.spec.ts',
  ],
  outputDir: 'test-results/broker-dashboard',
});
