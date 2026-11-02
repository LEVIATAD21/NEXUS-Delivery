import { ExecutionContext, HttpException } from '@nestjs/common';
import { AppConfig } from '../../config/app.config';
import { RateLimitGuard } from './rate-limit.guard';

function contextFor(ip: string, method = 'GET', path = '/resource'): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ ip, method, path }),
    }),
  } as unknown as ExecutionContext;
}

describe('RateLimitGuard', () => {
  const config = {
    rateLimitWindowMs: 60_000,
    rateLimitMax: 2,
  } as AppConfig;

  it('allows requests within the window and blocks the next one for the same IP and route', () => {
    const guard = new RateLimitGuard(config);
    const context = contextFor('192.0.2.10');

    expect(guard.canActivate(context)).toBe(true);
    expect(guard.canActivate(context)).toBe(true);

    try {
      guard.canActivate(context);
      throw new Error('Expected the rate limiter to reject the third request.');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(429);
    }
  });

  it('keeps independent clients and routes in separate buckets', () => {
    const guard = new RateLimitGuard(config);

    expect(guard.canActivate(contextFor('192.0.2.10'))).toBe(true);
    expect(guard.canActivate(contextFor('192.0.2.11'))).toBe(true);
    expect(guard.canActivate(contextFor('192.0.2.10', 'POST', '/other'))).toBe(true);
  });
});
