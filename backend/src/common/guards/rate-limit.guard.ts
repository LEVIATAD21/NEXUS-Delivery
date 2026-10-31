import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { Request } from 'express';
import { APP_CONFIG } from '../../config/app-config.module';
import { AppConfig } from '../../config/app.config';
import { Inject } from '@nestjs/common';

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Rate limiting em memória (proteção básica por instância).
 * Em produção com múltiplas réplicas, trocar por Redis (ex.: @nestjs/throttler + storage).
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = `${request.ip ?? 'unknown'}:${request.method}:${request.path}`;
    const now = Date.now();
    const current = this.buckets.get(key);

    if (!current || current.resetAt <= now) {
      this.buckets.set(key, {
        count: 1,
        resetAt: now + this.config.rateLimitWindowMs,
      });
      this.cleanup(now);
      return true;
    }

    current.count += 1;
    if (current.count > this.config.rateLimitMax) {
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Muitas requisições. Tente novamente em instantes.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    return true;
  }

  private cleanup(now: number): void {
    if (this.buckets.size < 5_000) return;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
