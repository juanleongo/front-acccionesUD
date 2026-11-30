import base from './playwright.integration.config';
import { defineConfig } from '@playwright/test';

export default defineConfig({
  ...base,
  testMatch: [
    'admin-roles.spec.ts',
    'admin-operations.spec.ts',
    'frontend-updates.spec.ts',
    'login-loading.spec.ts',
    'profile-brokers-polish.spec.ts',
    'premium-integration.spec.ts',
  ],
  outputDir: 'test-results/admin-roles',
});
