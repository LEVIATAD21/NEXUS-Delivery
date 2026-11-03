import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { Observable, from, throwError } from 'rxjs';
import { catchError, mergeMap } from 'rxjs/operators';
import { PrismaService } from '../../prisma/prisma.service';
import { IDEMPOTENT_KEY } from '../decorators/idempotent.decorator';
import { DomainError } from '../errors/domain-error';
import { hashJson } from '../utils/crypto.util';

const PENDING_TTL_MS = 2 * 60 * 1000;

/**
 * Idempotência persistida para endpoints financeiros e de criação de pedido.
 * - mesma chave + mesmo corpo => replay da resposta original;
 * - mesma chave + corpo diferente => 409;
 * - requisição em andamento => 409.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const enabled = this.reflector.getAllAndOverride<boolean>(IDEMPOTENT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!enabled) return next.handle();

    const http = context.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    const rawKey = request.headers['idempotency-key'];
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;

    if (!key || key.length < 8 || key.length > 200) {
      return throwError(
        () =>
          new DomainError(
            'IDEMPOTENCY_KEY_REQUIRED',
            'Header Idempotency-Key é obrigatório (8 a 200 caracteres)',
            400,
          ),
      );
    }

    const scope = [
      request.user?.sub ?? request.ip ?? 'anon',
      request.method,
      (request.baseUrl ?? '') + (request.route?.path ?? request.path),
    ].join(':');
    const requestHash = hashJson(request.body ?? {});

    return from(this.claim(scope, key, requestHash)).pipe(
      mergeMap((existing) => {
        if (existing) {
          response.status(existing.respostaCode ?? 200);
          response.setHeader('Idempotent-Replayed', 'true');
          return from([existing.respostaBody]);
        }

        return next.handle().pipe(
          // Release only when the business handler fails. If the business
          // side effect succeeded but persisting the replay response fails,
          // keep the key PENDING so a retry cannot create a duplicate.
          catchError((error: unknown) =>
            from(this.release(scope, key)).pipe(
              mergeMap(() => throwError(() => error)),
            ),
          ),
          mergeMap((body) =>
            from(this.complete(scope, key, response.statusCode, body)).pipe(
              mergeMap(() => from([body])),
            ),
          ),
        );
      }),
    );
  }

  private async claim(
    scope: string,
    key: string,
    requestHash: string,
  ): Promise<{
    respostaCode: number | null;
    respostaBody: Prisma.JsonValue | null;
  } | null> {
    try {
      await this.prisma.idempotencyKey.create({
        data: { escopo: scope, chave: key, hashRequisicao: requestHash },
      });
      return null;
    } catch (error) {
      if (
        !(error instanceof Prisma.PrismaClientKnownRequestError) ||
        error.code !== 'P2002'
      ) {
        throw error;
      }
    }

    const existing = await this.prisma.idempotencyKey.findUniqueOrThrow({
      where: { escopo_chave: { escopo: scope, chave: key } },
    });

    if (existing.hashRequisicao !== requestHash) {
      throw new DomainError(
        'IDEMPOTENCY_KEY_REUSED',
        'Esta Idempotency-Key já foi usada com outro corpo de requisição',
        409,
      );
    }

    if (existing.status === 'COMPLETED') {
      return {
        respostaCode: existing.respostaCode,
        respostaBody: existing.respostaBody,
      };
    }

    const takeoverTime = new Date();
    const takeover = await this.prisma.idempotencyKey.updateMany({
      where: {
        id: existing.id,
        status: 'PENDING',
        criadoEm: {
          lte: new Date(takeoverTime.getTime() - PENDING_TTL_MS),
        },
      },
      data: {
        status: 'PENDING',
        hashRequisicao: requestHash,
        criadoEm: takeoverTime,
      },
    });

    // Only one worker may claim an expired lease. Every competing worker
    // re-reads the row and receives the same in-progress/replay outcome.
    if (takeover.count === 1) return null;

    const latest = await this.prisma.idempotencyKey.findUniqueOrThrow({
      where: { escopo_chave: { escopo: scope, chave: key } },
    });
    if (latest.hashRequisicao !== requestHash) {
      throw new DomainError(
        'IDEMPOTENCY_KEY_REUSED',
        'Esta Idempotency-Key já foi usada com outro corpo de requisição',
        409,
      );
    }
    if (latest.status === 'COMPLETED') {
      return {
        respostaCode: latest.respostaCode,
        respostaBody: latest.respostaBody,
      };
    }

    throw new DomainError(
      'IDEMPOTENCY_IN_PROGRESS',
      'Requisição com a mesma Idempotency-Key ainda está em processamento',
      409,
    );
  }

  private async complete(
    scope: string,
    key: string,
    statusCode: number,
    body: unknown,
  ): Promise<void> {
    await this.prisma.idempotencyKey.update({
      where: { escopo_chave: { escopo: scope, chave: key } },
      data: {
        status: 'COMPLETED',
        respostaCode: statusCode,
        respostaBody: this.toJson(body),
      },
    });
  }

  private async release(scope: string, key: string): Promise<void> {
    await this.prisma.idempotencyKey.deleteMany({
      where: { escopo: scope, chave: key, status: 'PENDING' },
    });
  }

  private toJson(body: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(body ?? null)) as Prisma.InputJsonValue;
  }
}
