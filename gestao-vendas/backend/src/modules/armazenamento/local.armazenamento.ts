import { Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { EXTENSAO_POR_TIPO } from '../../common/upload/foto';
import type { FotoEnviada } from '../../common/upload/multipart';
import type { ArmazenamentoFotos, PastaFotos } from './armazenamento-fotos';

/** Prefixo das URLs servidas pelo FotosLocaisController. */
export const PREFIXO_FOTOS_LOCAIS = '/api/fotos-locais/';

/** Nome de arquivo gerado por este armazenamento (protege contra path traversal). */
export const NOME_FOTO_LOCAL =
  /^(produtos|vendas)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/**
 * SÓ PARA DESENVOLVIMENTO: grava as fotos numa pasta local (por padrão, a pasta
 * temporária do sistema) quando não há BLOB_READ_WRITE_TOKEN. Nunca usado em produção.
 */
export class LocalArmazenamento implements ArmazenamentoFotos {
  private readonly logger = new Logger(LocalArmazenamento.name);

  constructor(readonly pasta: string) {}

  async salvar(foto: FotoEnviada, pasta: PastaFotos): Promise<string> {
    await mkdir(this.pasta, { recursive: true });
    const nome = `${pasta}-${randomUUID()}.${EXTENSAO_POR_TIPO[foto.tipo]}`;
    await writeFile(join(this.pasta, nome), foto.conteudo);
    return `${PREFIXO_FOTOS_LOCAIS}${nome}`;
  }

  async remover(url: string): Promise<void> {
    if (!url.startsWith(PREFIXO_FOTOS_LOCAIS)) return;
    const nome = url.slice(PREFIXO_FOTOS_LOCAIS.length);
    if (!NOME_FOTO_LOCAL.test(nome)) return;
    try {
      await unlink(join(this.pasta, nome));
    } catch (erro) {
      this.logger.warn(`Não foi possível apagar a foto local ${nome}: ${String(erro)}`);
    }
  }

  caminhoDe(nome: string): string | null {
    return NOME_FOTO_LOCAL.test(nome) ? join(this.pasta, nome) : null;
  }
}
