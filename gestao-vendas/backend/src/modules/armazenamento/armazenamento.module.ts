import { Global, Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Configuracao } from '../../config/configuracao';
import { ARMAZENAMENTO_FOTOS, type ArmazenamentoFotos } from './armazenamento-fotos';
import { FotosLocaisController } from './fotos-locais.controller';
import { LocalArmazenamento } from './local.armazenamento';
import { VercelBlobArmazenamento } from './vercel-blob.armazenamento';

/**
 * Escolhe onde guardar as fotos: Vercel Blob quando há BLOB_STORE_ID (OIDC) ou BLOB_READ_WRITE_TOKEN;
 * sem nenhum dos dois, pasta local (só fora de produção; a validação do ambiente barra produção).
 */
@Global()
@Module({
  controllers: [FotosLocaisController],
  providers: [
    {
      provide: ARMAZENAMENTO_FOTOS,
      inject: [ConfigService],
      useFactory: (config: ConfigService): ArmazenamentoFotos => {
        const app = config.getOrThrow<Configuracao>('app');
        if (app.blobToken || app.blobStoreId) return new VercelBlobArmazenamento(app.blobToken);
        if (app.producao) {
          throw new Error('BLOB_STORE_ID ou BLOB_READ_WRITE_TOKEN é obrigatório em produção');
        }
        new Logger('ArmazenamentoModule').warn(
          `Sem Blob Store configurado: fotos gravadas em ${app.pastaFotosLocal} (somente desenvolvimento)`,
        );
        return new LocalArmazenamento(app.pastaFotosLocal);
      },
    },
  ],
  exports: [ARMAZENAMENTO_FOTOS],
})
export class ArmazenamentoModule {}
