import { Body, Controller, Param, Patch } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsuarioAtual, type SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { IdPipe } from '../../common/pipes/id.pipe';
import { ComissoesService } from './comissoes.service';
import { AlterarStatusComissaoDto } from './dto/alterar-status-comissao.dto';
import { ComissaoRespostaDto } from './dto/comissao-resposta.dto';

@ApiTags('Comissões')
@ApiCookieAuth()
@Controller('comissoes')
export class ComissoesController {
  constructor(private readonly comissoes: ComissoesService) {}

  @Patch(':id')
  @ApiOkResponse({ type: ComissaoRespostaDto })
  @ApiNotFoundResponse({ description: 'Comissão não encontrada' })
  @ApiForbiddenResponse({ description: 'Comissão de outro usuário (o admin só visualiza)' })
  alterarStatus(
    @UsuarioAtual() sessao: SessaoAtual,
    @Param('id', IdPipe) id: number,
    @Body() dto: AlterarStatusComissaoDto,
  ): Promise<ComissaoRespostaDto> {
    return this.comissoes.alterarStatus(sessao, id, dto);
  }
}
