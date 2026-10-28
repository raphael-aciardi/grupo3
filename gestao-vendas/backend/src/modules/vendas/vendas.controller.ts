import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiConsumes,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiExtraModels,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { UsuarioAtual, type SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { IdPipe } from '../../common/pipes/id.pipe';
import {
  ArquivoFoto,
  FotoPipe,
  InterceptorMultipart,
  ParteJson,
  type FotoEnviada,
} from '../../common/upload/multipart';
import { AtualizarVendaDto, CriarVendaDto } from './dto/criar-venda.dto';
import { FiltroVendasDto } from './dto/filtro-vendas.dto';
import { VendaRespostaDto } from './dto/venda-resposta.dto';
import { VendasService } from './vendas.service';

const fotoOpcional = () => new FotoPipe({ obrigatoria: false });

const CORPO_VENDA = {
  description: 'JSON (sem foto) ou multipart com as partes "venda" (JSON) e "foto"',
  schema: {
    oneOf: [
      { $ref: getSchemaPath(CriarVendaDto) },
      {
        type: 'object',
        required: ['venda'],
        properties: {
          venda: { type: 'string', description: 'JSON com os dados da venda' },
          foto: { type: 'string', format: 'binary', description: 'JPG, PNG ou WEBP até 4 MB' },
        },
      },
    ],
  },
};

@ApiTags('Vendas')
@ApiCookieAuth()
@ApiExtraModels(CriarVendaDto)
@Controller('vendas')
export class VendasController {
  constructor(private readonly vendas: VendasService) {}

  @Get()
  @ApiOkResponse({ type: VendaRespostaDto, isArray: true })
  listar(
    @UsuarioAtual() sessao: SessaoAtual,
    @Query() filtro: FiltroVendasDto,
  ): Promise<VendaRespostaDto[]> {
    return this.vendas.listar(sessao, filtro);
  }

  @Post()
  @UseInterceptors(InterceptorMultipart('venda'))
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody(CORPO_VENDA)
  @ApiCreatedResponse({ type: VendaRespostaDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos (erros por campo)' })
  registrar(
    @UsuarioAtual() sessao: SessaoAtual,
    @ParteJson('venda') dados: CriarVendaDto,
    @ArquivoFoto(fotoOpcional()) foto: FotoEnviada | undefined,
  ): Promise<VendaRespostaDto> {
    return this.vendas.registrar(sessao, dados, foto);
  }

  @Put(':id')
  @UseInterceptors(InterceptorMultipart('venda'))
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody(CORPO_VENDA)
  @ApiOkResponse({ type: VendaRespostaDto })
  @ApiNotFoundResponse({ description: 'Venda não encontrada' })
  @ApiForbiddenResponse({ description: 'Venda de outro usuário (o admin só visualiza)' })
  atualizar(
    @UsuarioAtual() sessao: SessaoAtual,
    @Param('id', IdPipe) id: number,
    @ParteJson('venda') dados: AtualizarVendaDto,
    @ArquivoFoto(fotoOpcional()) foto: FotoEnviada | undefined,
  ): Promise<VendaRespostaDto> {
    return this.vendas.atualizar(sessao, id, dados, foto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Venda e comissão excluídas' })
  @ApiNotFoundResponse({ description: 'Venda não encontrada' })
  @ApiForbiddenResponse({ description: 'Venda de outro usuário (o admin só visualiza)' })
  excluir(@UsuarioAtual() sessao: SessaoAtual, @Param('id', IdPipe) id: number): Promise<void> {
    return this.vendas.excluir(sessao, id);
  }
}
