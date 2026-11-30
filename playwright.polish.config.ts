import base from './playwright.integration.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'landing-admin-polish.spec.ts',
    'admin-roles.spec.ts',
    'admin-operations.spec.ts',
    'landing-pricing.spec.ts',
    'home.spec.ts',
  ],
  outputDir: 'test-results/landing-admin-polish',
});
