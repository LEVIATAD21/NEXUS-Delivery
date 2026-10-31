import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

const SENSITIVE_KEYS = new Set([
  'password',
  'senha',
  'senhaHash',
  'token',
  'accessToken',
  'refreshToken',
  'authorization',
  'cardNumber',
  'cvv',
  'cpf',
]);

@Injectable()
export class RequestLoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('http');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const startedAt = Date.now();

    return next.handle().pipe(
      tap({
        finalize: () => {
          const user = request.user;
          this.logger.log(
            JSON.stringify({
              requestId: request.requestId,
              method: request.method,
              path: request.originalUrl.split('?')[0],
              status: response.statusCode,
              durationMs: Date.now() - startedAt,
              subjectType: user?.subjectType,
              subjectId: user?.sub,
              // Nunca logar body completo: pode conter dados pessoais/sensíveis.
              bodyKeys: this.bodyKeys(request.body),
            }),
          );
        },
      }),
    );
  }

  private bodyKeys(body: unknown): string[] {
    if (!body || typeof body !== 'object' || Array.isArray(body)) return [];
    return Object.keys(body as Record<string, unknown>).filter(
      (key) => !SENSITIVE_KEYS.has(key),
    );
  }
}
