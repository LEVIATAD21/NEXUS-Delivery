import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupApp } from './app.setup';
import { APP_CONFIG } from './config/app-config.module';
import { AppConfig } from './config/app.config';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const config = app.get<AppConfig>(APP_CONFIG);
  const logger = new Logger('bootstrap');

  setupApp(app, config);
  app.enableShutdownHooks();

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
