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

const CLEANUP_THRESHOLD = 5_000;
const CLEANUP_INTERVAL_MS = 30_000;
const MAX_BUCKETS = 250_000;

/**
 * Rate limiting em memória (proteção básica por instância).
 * Em produção com múltiplas réplicas, trocar por Redis (ex.: @nestjs/throttler + storage).
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  private readonly buckets = new Map<string, Bucket>();
  private lastCleanupAt = 0;

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const key = `${request.ip ?? 'unknown'}:${request.method}:${request.path}`;
    const now = Date.now();
    const current = this.buckets.get(key);

    if (!current || current.resetAt <= now) {
      if (current) this.buckets.delete(key);
      this.cleanup(now);

      // Limite rígido de memória para cardinalidade muito alta de IP/rota.
      if (this.buckets.size >= MAX_BUCKETS) {
        throw new HttpException(
          {
            code: 'RATE_LIMIT_CAPACITY',
            message: 'Proteção temporariamente saturada. Tente novamente.',
          },
          HttpStatus.SERVICE_UNAVAILABLE,
        );
      }

      this.buckets.set(key, {
        count: 1,
        resetAt: now + this.config.rateLimitWindowMs,
      });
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
    if (
      this.buckets.size < CLEANUP_THRESHOLD ||
      now - this.lastCleanupAt < CLEANUP_INTERVAL_MS
    ) {
      return;
    }

    // A varredura completa ocorre no máximo uma vez por intervalo.
    this.lastCleanupAt = now;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}
