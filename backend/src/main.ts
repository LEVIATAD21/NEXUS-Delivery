import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { APP_CONFIG } from './config/app-config.module';
import { AppConfig } from './config/app.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const config = app.get<AppConfig>(APP_CONFIG);
  const logger = new Logger('bootstrap');

  app.use((request: Request, response: Response, next: NextFunction) => {
    const requestId =
      (request.headers['x-request-id'] as string | undefined) ?? randomUUID();
    request.requestId = requestId;
    response.setHeader('X-Request-Id', requestId);

    // Cabeçalhos de segurança básicos (TLS é responsabilidade do proxy).
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('X-Frame-Options', 'DENY');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader(
      'Permissions-Policy',
      'geolocation=(self), camera=(), microphone=()',
    );
    if (config.nodeEnv === 'production') {
      response.setHeader(
        'Strict-Transport-Security',
        'max-age=31536000; includeSubDomains',
      );
    }
    next();
  });

  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.setGlobalPrefix(config.apiPrefix);
  app.enableCors({
    origin: config.corsOrigins.length ? config.corsOrigins : true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Request-Id',
    ],
    exposedHeaders: ['X-Request-Id', 'Idempotent-Replayed'],
    maxAge: 600,
  });
  app.enableShutdownHooks();

  // O mapa da API fica indisponível em produção: sem rota montada,
  // /api/docs responde 404 (não 403), sem revelar que o recurso existe.
  if (config.swaggerEnabled) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('NEXUS Delivery API')
      .setDescription(
        'Backend multi-tenant da plataforma NEXUS Delivery: pedidos, entregas, pagamentos com split interno, ledger de partida dobrada e webhooks idempotentes.',
      )
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
  }

  await app.listen(config.port, '0.0.0.0');
  logger.log(
    JSON.stringify({
      event: 'server.started',
      port: config.port,
      prefix: `/${config.apiPrefix}`,
      docs: config.swaggerEnabled ? '/api/docs' : null,
      provider: config.paymentProvider,
      env: config.nodeEnv,
    }),
  );
}

void bootstrap();
