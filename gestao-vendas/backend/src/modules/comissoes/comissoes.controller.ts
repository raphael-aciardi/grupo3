import { Body, Controller, Param, Patch } from '@nestjs/common';
import { ApiCookieAuth, ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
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
  alterarStatus(
    @Param('id', IdPipe) id: number,
    @Body() dto: AlterarStatusComissaoDto,
  ): Promise<ComissaoRespostaDto> {
    return this.comissoes.alterarStatus(id, dto);
  }
}
