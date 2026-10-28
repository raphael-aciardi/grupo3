import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Configuracao } from './config/configuracao';
import { criarApp } from './criar-app';

async function bootstrap(): Promise<void> {
  const app = await criarApp();
  app.enableShutdownHooks();
  const config = app.get(ConfigService).getOrThrow<Configuracao>('app');
  await app.listen(config.porta);
  const logger = new Logger('Bootstrap');
  logger.log(`API em http://localhost:${config.porta}/api`);
  if (!config.producao) logger.log(`Swagger em http://localhost:${config.porta}/api/docs`);
}

void bootstrap();
