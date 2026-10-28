import { Controller, Get, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { UsuarioAtual, type SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { FiltroResumoDto } from '../../common/dto/filtro-dono.dto';
import { RelatoriosService } from './relatorios.service';
import { ResumoRespostaDto } from './resumo-resposta.dto';

@ApiTags('Relatórios')
@ApiCookieAuth()
@Controller()
export class RelatoriosController {
  constructor(private readonly relatorios: RelatoriosService) {}

  @Get('resumo')
  @ApiOkResponse({ type: ResumoRespostaDto })
  resumo(
    @UsuarioAtual() sessao: SessaoAtual,
    @Query() filtro: FiltroResumoDto,
  ): Promise<ResumoRespostaDto> {
    return this.relatorios.resumo(sessao, filtro);
  }
}
