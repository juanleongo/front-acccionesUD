import { afterEach, expect, it, vi } from 'vitest';
import nextConfig from '../next.config';
afterEach(() => vi.unstubAllEnvs());
it('forwards the authenticated market explorer and commissions through Next', async () => {
  vi.stubEnv('API_INTERNAL_ORIGIN', 'http://127.0.0.1:8765');
  const routes = await nextConfig.rewrites!();
  expect(routes).toEqual(
    expect.arrayContaining([
      {
        source: '/api/v1/instruments/:path*',
        destination: 'http://127.0.0.1:8765/api/v1/instruments/:path*',
      },
      {
        source: '/api/v1/commissions',
        destination: 'http://127.0.0.1:8765/api/v1/commissions',
      },
    ]),
  );
});
