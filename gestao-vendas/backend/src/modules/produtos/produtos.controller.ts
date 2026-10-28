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
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IdPipe } from '../../common/pipes/id.pipe';
import {
  ArquivoFoto,
  FotoPipe,
  InterceptorMultipart,
  ParteJson,
  type FotoEnviada,
} from '../../common/upload/multipart';
import { AtualizarProdutoDto } from './dto/atualizar-produto.dto';
import { CriarProdutoDto } from './dto/criar-produto.dto';
import { FiltroProdutosDto } from './dto/filtro-produtos.dto';
import { ProdutoRespostaDto } from './dto/produto-resposta.dto';
import { ProdutosService } from './produtos.service';

const CORPO_MULTIPART = {
  schema: {
    type: 'object',
    required: ['produto'],
    properties: {
      produto: { type: 'string', description: 'JSON com os dados do produto (CriarProdutoDto)' },
      foto: { type: 'string', format: 'binary', description: 'JPG, PNG ou WEBP até 4 MB' },
    },
  },
};

@ApiTags('Produtos')
@ApiCookieAuth()
@Controller('produtos')
export class ProdutosController {
  constructor(private readonly produtos: ProdutosService) {}

  @Get()
  @ApiOkResponse({ type: ProdutoRespostaDto, isArray: true })
  listar(@Query() filtro: FiltroProdutosDto): Promise<ProdutoRespostaDto[]> {
    return this.produtos.listar(filtro);
  }

  @Post()
  @UseInterceptors(InterceptorMultipart('produto'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(CORPO_MULTIPART)
  @ApiCreatedResponse({ type: ProdutoRespostaDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos (erros por campo)' })
  criar(
    @ParteJson('produto') dados: CriarProdutoDto,
    @ArquivoFoto(new FotoPipe({ obrigatoria: true })) foto: FotoEnviada,
  ): Promise<ProdutoRespostaDto> {
    return this.produtos.criar(dados, foto);
  }

  @Put(':id')
  @UseInterceptors(InterceptorMultipart('produto'))
  @ApiConsumes('multipart/form-data')
  @ApiBody(CORPO_MULTIPART)
  @ApiOkResponse({ type: ProdutoRespostaDto })
  @ApiNotFoundResponse({ description: 'Produto não encontrado' })
  atualizar(
    @Param('id', IdPipe) id: number,
    @ParteJson('produto') dados: AtualizarProdutoDto,
    @ArquivoFoto(new FotoPipe({ obrigatoria: false })) foto: FotoEnviada | undefined,
  ): Promise<ProdutoRespostaDto> {
    return this.produtos.atualizar(id, dados, foto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Produto desativado (não é apagado)' })
  @ApiNotFoundResponse({ description: 'Produto não encontrado' })
  desativar(@Param('id', IdPipe) id: number): Promise<void> {
    return this.produtos.desativar(id);
  }
}
