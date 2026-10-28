import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { PeriodoDto } from '../../common/dto/periodo.dto';
import { RelatoriosService } from './relatorios.service';
import { ResumoRespostaDto } from './resumo-resposta.dto';

@ApiTags('Relatórios')
@ApiCookieAuth()
@Controller()
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}

  @Get('resumo')
  @ApiOkResponse({ type: ResumoRespostaDto })
  resumo(@Query() periodo: PeriodoDto): Promise<ResumoRespostaDto> {
    return this.relatorios.resumo(periodo);
  }
}
