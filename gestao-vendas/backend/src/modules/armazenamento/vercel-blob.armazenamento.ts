import { Logger } from '@nestjs/common';
import { del, put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';
import { EXTENSAO_POR_TIPO } from '../../common/upload/foto';
import type { FotoEnviada } from '../../common/upload/multipart';
import type { ArmazenamentoFotos, PastaFotos } from './armazenamento-fotos';

/**
 * Fotos no Vercel Blob (produção).
 * Com token, usa o read-write token. Sem token, o SDK autentica sozinho com o token OIDC
 * que a Vercel injeta na função e o BLOB_STORE_ID criado ao conectar o Blob Store.
 */
export class VercelBlobArmazenamento implements ArmazenamentoFotos {
  private readonly logger = new Logger(VercelBlobArmazenamento.name);
  private readonly credencial: { token?: string };

  constructor(token?: string) {
    this.credencial = token ? { token } : {};
  }

  async salvar(foto: FotoEnviada, pasta: PastaFotos): Promise<string> {
    const nome = `${pasta}/${randomUUID()}.${EXTENSAO_POR_TIPO[foto.tipo]}`;
    const blob = await put(nome, foto.conteudo, {
      access: 'public',
      contentType: foto.tipo,
      addRandomSuffix: false,
      ...this.credencial,
    });
    return blob.url;
  }

  async remover(url: string): Promise<void> {
    if (!ehUrlDoBlob(url)) return;
    try {
      await del(url, this.credencial);
    } catch (erro) {
      // A troca de foto não deve falhar por causa da limpeza da antiga.
      this.logger.warn(`Não foi possível apagar a foto ${url}: ${String(erro)}`);
    }
  }
}

export function ehUrlDoBlob(url: string): boolean {
  try {
    return new URL(url).hostname.endsWith('.blob.vercel-storage.com');
  } catch {
    return false;
  }
}
