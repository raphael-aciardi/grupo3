import {
  ArgumentsHost,
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ExceptionFilter,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Response } from 'express';
import { corpoValidacao, ErroValidacao, type CorpoErro } from '../erros/erro-validacao';

const MENSAGENS_PADRAO: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'Requisição inválida',
  [HttpStatus.UNAUTHORIZED]: 'Sua sessão expirou. Entre novamente.',
  [HttpStatus.FORBIDDEN]: 'Acesso negado',
  [HttpStatus.NOT_FOUND]: 'Registro não encontrado',
  [HttpStatus.CONFLICT]: 'Conflito com dados já cadastrados',
  [HttpStatus.TOO_MANY_REQUESTS]: 'Muitas tentativas. Aguarde e tente novamente.',
  [HttpStatus.INTERNAL_SERVER_ERROR]: 'Erro interno do servidor',
};

function ehObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Filtro global: toda resposta de erro sai como { mensagem, erros? }.
 * 400 de validação: { mensagem: "Dados inválidos", erros: [{ campo, mensagem }] }.
 */
@Catch()
export class ExcecoesFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExcecoesFilter.name);

  catch(excecao: unknown, host: ArgumentsHost): void {
    const resposta = host.switchToHttp().getResponse<Response>();
    const [status, corpo] = this.traduzir(excecao);
    if (status >= 500) {
      this.logger.error(excecao instanceof Error ? (excecao.stack ?? excecao.message) : excecao);
    }
    if (resposta.headersSent) return;
    resposta.status(status).json(corpo);
  }

  private traduzir(excecao: unknown): [number, CorpoErro] {
    if (excecao instanceof ErroValidacao) {
      return [HttpStatus.BAD_REQUEST, corpoValidacao({ ...excecao.campos }, excecao.message)];
    }

    if (excecao instanceof HttpException) {
      return this.deHttpException(excecao);
    }

    if (excecao instanceof Prisma.PrismaClientInitializationError) {
      return [
        HttpStatus.SERVICE_UNAVAILABLE,
        { mensagem: 'Banco de dados indisponível. Tente novamente em instantes.' },
      ];
    }

    if (excecao instanceof Prisma.PrismaClientKnownRequestError) {
      if (excecao.code === 'P2025') {
        return [HttpStatus.NOT_FOUND, { mensagem: MENSAGENS_PADRAO[HttpStatus.NOT_FOUND] }];
      }
      if (excecao.code === 'P2002' || excecao.code === 'P2003') {
        return [HttpStatus.CONFLICT, { mensagem: MENSAGENS_PADRAO[HttpStatus.CONFLICT] }];
      }
    }

    // Erros do body-parser (JSON malformado, corpo grande demais) chegam como Error com status.
    if (excecao instanceof Error && ehObjeto(excecao) && typeof excecao.status === 'number') {
      const status = excecao.status;
      if (excecao.type === 'entity.parse.failed') {
        return [HttpStatus.BAD_REQUEST, { mensagem: 'O corpo da requisição não é um JSON válido' }];
      }
      if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
        return [HttpStatus.BAD_REQUEST, { mensagem: 'O envio é grande demais' }];
      }
      if (status >= 400 && status < 500) {
        return [status, { mensagem: MENSAGENS_PADRAO[status] ?? 'Requisição inválida' }];
      }
    }

    return [
      HttpStatus.INTERNAL_SERVER_ERROR,
      { mensagem: MENSAGENS_PADRAO[HttpStatus.INTERNAL_SERVER_ERROR] },
    ];
  }

  private deHttpException(excecao: HttpException): [number, CorpoErro] {
    const status = excecao.getStatus();
    const corpo = excecao.getResponse();

    // Corpo já no formato da API (lançado pelos services ou pelo ValidationPipe).
    if (ehObjeto(corpo) && typeof corpo.mensagem === 'string') {
      return [status, corpo as unknown as CorpoErro];
    }

    const textoOriginal = ehObjeto(corpo) ? corpo.message : corpo;

    if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
      // Arquivo maior que o limite do multer (4 MB) ou corpo JSON grande demais.
      return textoOriginal === 'File too large'
        ? [HttpStatus.BAD_REQUEST, corpoValidacao({ foto: 'A foto deve ter no máximo 4 MB' })]
        : [HttpStatus.BAD_REQUEST, { mensagem: 'O envio é grande demais' }];
    }
    if (status === HttpStatus.BAD_REQUEST && textoOriginal === 'Unexpected field') {
      return [status, { mensagem: 'Envio com arquivo inesperado: use as partes previstas' }];
    }
    // O Nest converte o erro do body-parser em BadRequestException com a mensagem do JSON.parse.
    if (
      status === HttpStatus.BAD_REQUEST &&
      typeof textoOriginal === 'string' &&
      /JSON|token|property name/i.test(textoOriginal)
    ) {
      return [status, { mensagem: 'O corpo da requisição não é um JSON válido' }];
    }
    if (
      status === HttpStatus.NOT_FOUND &&
      typeof textoOriginal === 'string' &&
      textoOriginal.startsWith('Cannot ')
    ) {
      return [status, { mensagem: 'Rota não encontrada' }];
    }

    const mensagem =
      MENSAGENS_PADRAO[status] ?? (typeof textoOriginal === 'string' ? textoOriginal : 'Erro');
    return [status, { mensagem }];
  }
}
