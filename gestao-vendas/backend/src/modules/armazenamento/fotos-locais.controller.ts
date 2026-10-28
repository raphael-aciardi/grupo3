import { Controller, Get, Inject, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { existsSync } from 'node:fs';
import { Publico } from '../../common/decorators/publico.decorator';
import { ARMAZENAMENTO_FOTOS, type ArmazenamentoFotos } from './armazenamento-fotos';
import { LocalArmazenamento } from './local.armazenamento';

/** SÓ PARA DESENVOLVIMENTO: serve as fotos do armazenamento local. Em produção responde 404. */
@ApiExcludeController()
@Controller('fotos-locais')
export class FotosLocaisController {
  constructor(@Inject(ARMAZENAMENTO_FOTOS) private readonly armazenamento: ArmazenamentoFotos) {}

  @Publico()
  @Get(':arquivo')
  servir(@Param('arquivo') arquivo: string, @Res() res: Response): void {
    const caminho =
      this.armazenamento instanceof LocalArmazenamento
        ? this.armazenamento.caminhoDe(arquivo)
        : null;
    if (!caminho || !existsSync(caminho)) {
      throw new NotFoundException({ mensagem: 'Foto não encontrada' });
    }
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(caminho);
  }
}
