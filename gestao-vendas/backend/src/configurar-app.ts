import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { ExcecoesFilter } from './common/filters/excecoes.filter';
import { criarValidationPipe } from './common/validacao/fabrica-erros-validacao';
import type { Configuracao } from './config/configuracao';
import { NOME_COOKIE_SESSAO } from './modules/auth/domain/sessao';

export const PREFIXO_API = 'api';

/**
 * Configuração comum ao servidor local (main.ts), à função da Vercel (serverless.ts)
 * e aos testes e2e: prefixo /api, cookies, validação, filtro de erros e Swagger.
 */
export function configurarApp(app: NestExpressApplication): void {
  const config = app.get(ConfigService).getOrThrow<Configuracao>('app');

  app.setGlobalPrefix(PREFIXO_API);
  app.disable('x-powered-by');
  // Atrás do proxy da Vercel: req.secure/req.ip corretos.
  app.set('trust proxy', 1);
  app.use(cookieParser());
  app.useGlobalPipes(criarValidationPipe());
  app.useGlobalFilters(new ExcecoesFilter());

  // Front e API ficam no mesmo domínio (proxy do Vite / Vercel); CORS só se configurado.
  if (config.corsOrigem) {
    app.enableCors({
      origin: config.corsOrigem.split(',').map((o) => o.trim()),
      credentials: true,
    });
  }

  if (!config.producao) {
    const documento = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Gestão de Vendas e Comissões')
        .setDescription(
          'API do Sistema de Gestão de Vendas e Comissões. Entre por POST /api/login; ' +
            'a sessão fica no cookie HttpOnly "sessao".',
        )
        .setVersion('0.1.0')
        .addCookieAuth(NOME_COOKIE_SESSAO)
        .build(),
    );
    SwaggerModule.setup(`${PREFIXO_API}/docs`, app, documento);
  }
}
