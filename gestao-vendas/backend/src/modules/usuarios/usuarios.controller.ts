import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SomenteAdmin } from '../../common/decorators/acesso.decorator';
import { UsuarioAtual, type SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { IdPipe } from '../../common/pipes/id.pipe';
import { AtualizarUsuarioDto, RedefinirSenhaDto } from './dto/atualizar-usuario.dto';
import { CriarUsuarioDto } from './dto/criar-usuario.dto';
import { FiltroUsuariosDto } from './dto/filtro-usuarios.dto';
import { UsuarioRespostaDto } from './dto/usuario-resposta.dto';
import { UsuariosService } from './usuarios.service';

@ApiTags('Usuários')
@ApiCookieAuth()
@ApiForbiddenResponse({ description: 'Acesso restrito ao administrador' })
@SomenteAdmin()
@Controller('usuarios')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @ApiOkResponse({ type: UsuarioRespostaDto, isArray: true })
  listar(@Query() filtro: FiltroUsuariosDto): Promise<UsuarioRespostaDto[]> {
    return this.usuarios.listar(filtro);
  }

  @Get(':id')
  @ApiOkResponse({ type: UsuarioRespostaDto })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  obter(@Param('id', IdPipe) id: number): Promise<UsuarioRespostaDto> {
    return this.usuarios.obter(id);
  }

  @Post()
  @ApiCreatedResponse({ type: UsuarioRespostaDto, description: 'Criado com senha provisória' })
  @ApiBadRequestResponse({ description: 'Dados inválidos ou login em uso (erros por campo)' })
  criar(@Body() dados: CriarUsuarioDto): Promise<UsuarioRespostaDto> {
    return this.usuarios.criar(dados);
  }

  @Put(':id')
  @ApiOkResponse({ type: UsuarioRespostaDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos, login em uso ou último admin' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  atualizar(
    @UsuarioAtual() sessao: SessaoAtual,
    @Param('id', IdPipe) id: number,
    @Body() dados: AtualizarUsuarioDto,
  ): Promise<UsuarioRespostaDto> {
    return this.usuarios.atualizar(sessao, id, dados);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Usuário desativado (não é apagado)' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  desativar(@UsuarioAtual() sessao: SessaoAtual, @Param('id', IdPipe) id: number): Promise<void> {
    return this.usuarios.desativar(sessao, id);
  }

  @Put(':id/senha')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Senha provisória definida; as sessões são encerradas' })
  @ApiNotFoundResponse({ description: 'Usuário não encontrado' })
  redefinirSenha(@Param('id', IdPipe) id: number, @Body() dados: RedefinirSenhaDto): Promise<void> {
    return this.usuarios.redefinirSenha(id, dados.novaSenha);
  }
}
