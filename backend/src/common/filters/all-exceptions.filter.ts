import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { DomainError } from '../errors/domain-error';

interface ErrorBody {
  code: string;
  message: string;
  requestId: string;
  details?: unknown;
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request.requestId ?? 'unknown';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: Omit<ErrorBody, 'requestId'> = {
      code: 'INTERNAL_ERROR',
      message: 'Erro interno. Tente novamente mais tarde.',
    };

    if (exception instanceof DomainError) {
      status = exception.status;
      body = {
        code: exception.code,
        message: exception.message,
        details: exception.details,
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        body = { code: this.codeForStatus(status), message: payload };
      } else {
        const record = payload as Record<string, unknown>;
        const rawMessage = record.message;
        const message = Array.isArray(rawMessage)
          ? 'Dados da requisição inválidos'
          : String(rawMessage ?? exception.message);
        body = {
          code:
            typeof record.code === 'string'
              ? record.code
              : this.codeForStatus(status),
          message,
          details: Array.isArray(rawMessage) ? rawMessage : record.details,
        };
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      status = this.mapPrismaStatus(exception);
      body = {
        code: this.codeForStatus(status),
        message: this.mapPrismaMessage(exception, status),
      };
    }

    if (status >= 500) {
      this.logger.error(
        JSON.stringify({
          requestId,
          method: request.method,
          path: request.originalUrl,
          error: exception instanceof Error ? exception.message : String(exception),
          stack: exception instanceof Error ? exception.stack : undefined,
        }),
      );
    }

    response.status(status).json({ ...body, requestId });
  }

  private codeForStatus(status: number): string {
    const map: Record<number, string> = {
      400: 'BAD_REQUEST',
      401: 'UNAUTHORIZED',
      403: 'FORBIDDEN',
      404: 'NOT_FOUND',
      409: 'CONFLICT',
      422: 'UNPROCESSABLE_ENTITY',
      429: 'RATE_LIMITED',
    };
    return map[status] ?? 'INTERNAL_ERROR';
  }

  private mapPrismaStatus(
    error: Prisma.PrismaClientKnownRequestError,
  ): number {
    switch (error.code) {
      case 'P2002':
        return HttpStatus.CONFLICT;
      case 'P2025':
        return HttpStatus.NOT_FOUND;
      case 'P2003':
        return HttpStatus.BAD_REQUEST;
      default:
        return HttpStatus.INTERNAL_SERVER_ERROR;
    }
  }

  private mapPrismaMessage(
    error: Prisma.PrismaClientKnownRequestError,
    status: number,
  ): string {
    if (error.code === 'P2002') return 'Registro já existente (chave única).';
    if (error.code === 'P2025') return 'Registro não encontrado.';
    if (error.code === 'P2003') return 'Referência inválida.';
    return status >= 500
      ? 'Erro interno. Tente novamente mais tarde.'
      : 'Não foi possível concluir a operação.';
  }
}
