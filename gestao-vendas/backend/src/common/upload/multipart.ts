import {
  BadRequestException,
  createParamDecorator,
  Injectable,
  type ExecutionContext,
  type PipeTransform,
  type Type,
} from '@nestjs/common';
import type { NestInterceptor } from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { ErroValidacao } from '../erros/erro-validacao';
import {
  detectarTipoImagem,
  FOTO_TAMANHO_MAXIMO,
  MENSAGENS_FOTO,
  validarFoto,
  type TipoFoto,
} from './foto';

type ArquivosPorParte = Record<string, Express.Multer.File[] | undefined>;

/** Arquivo de foto já validado, pronto para o armazenamento. */
export interface FotoEnviada {
  conteudo: Buffer;
  tipo: TipoFoto;
  tamanho: number;
}

/**
 * Lê multipart com uma parte JSON (`parte`) e a parte `foto` (memória, até 4 MB).
 * Requisições JSON passam direto (o multer só age em multipart/form-data).
 */
export function InterceptorMultipart(parte: string): Type<NestInterceptor> {
  return FileFieldsInterceptor(
    [
      { name: parte, maxCount: 1 },
      { name: 'foto', maxCount: 1 },
    ],
    { limits: { fileSize: FOTO_TAMANHO_MAXIMO, files: 2, fields: 5, parts: 7 } },
  );
}

function lerJson(texto: string, parte: string): unknown {
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    throw new BadRequestException({ mensagem: `A parte "${parte}" não é um JSON válido` });
  }
}

/**
 * Dados do corpo: a parte JSON do multipart (enviada como arquivo Blob ou como campo
 * de texto) ou o próprio corpo JSON. Validado pelo ValidationPipe global
 * (validateCustomDecorators) com o tipo do parâmetro.
 */
export const ParteJson = createParamDecorator((parte: string, contexto: ExecutionContext) => {
  const req = contexto.switchToHttp().getRequest<Request>();
  const arquivo = (req.files as ArquivosPorParte | undefined)?.[parte]?.[0];
  if (arquivo) return lerJson(arquivo.buffer.toString('utf8'), parte);
  if (req.is('multipart/form-data')) {
    const campo = (req.body as Record<string, unknown> | undefined)?.[parte];
    if (typeof campo === 'string') return lerJson(campo, parte);
    throw new BadRequestException({ mensagem: `Envie os dados na parte "${parte}" do formulário` });
  }
  return (req.body as unknown) ?? {};
});

/** Arquivo da parte `foto`, se enviado. */
export const ArquivoFoto = createParamDecorator(
  (_dados: unknown, contexto: ExecutionContext): Express.Multer.File | undefined => {
    const req = contexto.switchToHttp().getRequest<Request>();
    return (req.files as ArquivosPorParte | undefined)?.foto?.[0];
  },
);

/** Valida a foto (tipo declarado, assinatura do arquivo e tamanho) e a converte em FotoEnviada. */
@Injectable()
export class FotoPipe implements PipeTransform<
  Express.Multer.File | undefined,
  FotoEnviada | undefined
> {
  constructor(private readonly opcoes: { obrigatoria: boolean; mensagemObrigatoria?: string }) {}

  transform(arquivo: Express.Multer.File | undefined): FotoEnviada | undefined {
    if (!arquivo || arquivo.size === 0) {
      if (this.opcoes.obrigatoria) {
        throw new ErroValidacao({
          foto: this.opcoes.mensagemObrigatoria ?? MENSAGENS_FOTO.obrigatoria,
        });
      }
      return undefined;
    }
    const erro = validarFoto(arquivo);
    if (erro) throw new ErroValidacao({ foto: erro });
    const tipo = detectarTipoImagem(arquivo.buffer) as TipoFoto;
    return { conteudo: arquivo.buffer, tipo, tamanho: arquivo.size };
  }
}
