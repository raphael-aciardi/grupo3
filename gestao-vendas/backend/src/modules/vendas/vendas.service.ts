import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { conferirPeriodo } from '../../common/dto/periodo.dto';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { filtroDoDono, garantirDono } from '../../common/escopo/escopo-dados';
import type { FotoEnviada } from '../../common/upload/multipart';
import { paraDataBanco } from '../../common/util/datas';
import { PrismaService } from '../../prisma/prisma.service';
import { ARMAZENAMENTO_FOTOS, type ArmazenamentoFotos } from '../armazenamento/armazenamento-fotos';
import {
  cabeEmDinheiro,
  calcularComissao,
  calcularValorTotal,
  paraTextoMonetario,
  percentualAplicavel,
} from '../comissoes/domain/calculo-comissao';
import { estadoInicial } from '../comissoes/domain/status-comissao';
import { ProdutosService } from '../produtos/produtos.service';
import type { AtualizarVendaDto, CriarVendaDto } from './dto/criar-venda.dto';
import type { FiltroVendasDto } from './dto/filtro-vendas.dto';
import { paraVendaResposta, type VendaRespostaDto } from './dto/venda-resposta.dto';

const INCLUIR_DETALHES = {
  produto: true,
  comissao: true,
  usuario: { select: { id: true, nome: true } },
} satisfies Prisma.VendaInclude;

export const MENSAGEM_VENDA_NAO_ENCONTRADA = 'Venda não encontrada.';
const MENSAGEM_PRODUTO_ATIVO = 'Escolha um produto ativo';

@Injectable()
export class VendasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly produtos: ProdutosService,
    @Inject(ARMAZENAMENTO_FOTOS) private readonly fotos: ArmazenamentoFotos,
  ) {}

  /**
   * Vendas com produto e comissão, mais recentes primeiro (data da venda, depois id),
   * só as visíveis para a sessão (vendedor: as próprias; admin: todas ou as do `usuario`).
   */
  async listar(sessao: SessaoAtual, filtro: FiltroVendasDto = {}): Promise<VendaRespostaDto[]> {
    conferirPeriodo(filtro);
    const dono = filtroDoDono(sessao, filtro.usuario);
    const where: Prisma.VendaWhereInput = { ...dono };
    if (filtro.de || filtro.ate) {
      where.dataVenda = {
        ...(filtro.de ? { gte: paraDataBanco(filtro.de) } : {}),
        ...(filtro.ate ? { lte: paraDataBanco(filtro.ate) } : {}),
      };
    }
    if (filtro.produto !== undefined) where.produtoId = filtro.produto;
    if (filtro.status) where.comissao = { is: { status: filtro.status } };
    if (filtro.fornecedor) {
      // Igual ao front: sem diferenciar maiúsculas nem acentos.
      const fornecedores = await this.produtos.fornecedoresIguaisA(filtro.fornecedor, dono);
      if (fornecedores.length === 0) return [];
      where.produto = { is: { fornecedor: { in: fornecedores } } };
    }

    const vendas = await this.prisma.venda.findMany({
      where,
      include: INCLUIR_DETALHES,
      orderBy: [{ dataVenda: 'desc' }, { id: 'desc' }],
    });
    return vendas.map(paraVendaResposta);
  }

  /**
   * RF06/RF07: registra a venda e cria a comissão na mesma transação.
   * O percentual é copiado do produto; o status inicial vem de `statusComissao`.
   * O produto tem de ser do próprio usuário: o de outro responde como inexistente.
   */
  async registrar(
    sessao: SessaoAtual,
    dados: CriarVendaDto,
    foto?: FotoEnviada,
  ): Promise<VendaRespostaDto> {
    const produto = await this.produtos.buscarPorId(dados.produtoId);
    if (!produto || !produto.ativo || produto.usuarioId !== sessao.usuarioId) {
      throw new ErroValidacao({ produtoId: MENSAGEM_PRODUTO_ATIVO });
    }
    const valores = this.calcularValores(dados, produto.percentualComissao);
    const estado = estadoInicial(dados.statusComissao, dados.dataVenda);

    const fotoUrl = foto ? await this.fotos.salvar(foto, 'vendas') : null;
    try {
      const venda = await this.prisma.$transaction(async (tx) => {
        const criada = await tx.venda.create({
          data: {
            usuarioId: produto.usuarioId,
            produtoId: produto.id,
            dataVenda: paraDataBanco(dados.dataVenda),
            quantidade: dados.quantidade,
            valorUnitario: valores.valorUnitario,
            valorTotal: valores.valorTotal,
            observacao: dados.observacao ?? null,
            fotoUrl,
          },
        });
        await tx.comissao.create({
          data: {
            vendaId: criada.id,
            percentual: produto.percentualComissao,
            valor: valores.valorComissao,
            status: estado.status,
            dataRecebimento: estado.dataRecebimento ? paraDataBanco(estado.dataRecebimento) : null,
          },
        });
        return tx.venda.findUniqueOrThrow({ where: { id: criada.id }, include: INCLUIR_DETALHES });
      });
      return paraVendaResposta(venda);
    } catch (erro) {
      if (fotoUrl) await this.fotos.remover(fotoUrl);
      throw erro;
    }
  }

  /**
   * Edita a venda e recalcula a comissão com o percentual GUARDADO nela
   * (não com o percentual atual do produto). O status não muda aqui.
   */
  async atualizar(
    sessao: SessaoAtual,
    id: number,
    dados: AtualizarVendaDto,
    foto?: FotoEnviada,
  ): Promise<VendaRespostaDto> {
    const atual = await this.prisma.venda.findUnique({
      where: { id },
      include: { comissao: true },
    });
    if (!atual) throw new NotFoundException({ mensagem: MENSAGEM_VENDA_NAO_ENCONTRADA });
    garantirDono(sessao, atual.usuarioId, MENSAGEM_VENDA_NAO_ENCONTRADA);

    const produto = await this.produtos.buscarPorId(dados.produtoId);
    // Pode manter o produto atual mesmo se ele foi desativado; trocar, só por um ativo.
    // E só por um produto do mesmo dono da venda.
    if (
      !produto ||
      produto.usuarioId !== atual.usuarioId ||
      (!produto.ativo && produto.id !== atual.produtoId)
    ) {
      throw new ErroValidacao({ produtoId: MENSAGEM_PRODUTO_ATIVO });
    }
    const percentual = percentualAplicavel({
      percentualProduto: produto.percentualComissao,
      percentualGuardado: atual.comissao?.percentual,
    });
    const valores = this.calcularValores(dados, percentual);

    const novaFotoUrl = foto ? await this.fotos.salvar(foto, 'vendas') : undefined;
    try {
      const venda = await this.prisma.$transaction(async (tx) => {
        await tx.venda.update({
          where: { id },
          data: {
            produtoId: produto.id,
            dataVenda: paraDataBanco(dados.dataVenda),
            quantidade: dados.quantidade,
            valorUnitario: valores.valorUnitario,
            valorTotal: valores.valorTotal,
            // PUT substitui os dados: sem observação, a observação é apagada.
            observacao: dados.observacao ?? null,
            ...(novaFotoUrl ? { fotoUrl: novaFotoUrl } : {}),
          },
        });
        await tx.comissao.upsert({
          where: { vendaId: id },
          update: { valor: valores.valorComissao },
          create: {
            vendaId: id,
            percentual: percentual.toString(),
            valor: valores.valorComissao,
            status: 'PENDENTE',
          },
        });
        return tx.venda.findUniqueOrThrow({ where: { id }, include: INCLUIR_DETALHES });
      });
      if (novaFotoUrl && atual.fotoUrl) await this.fotos.remover(atual.fotoUrl);
      return paraVendaResposta(venda);
    } catch (erro) {
      if (novaFotoUrl) await this.fotos.remover(novaFotoUrl);
      throw erro;
    }
  }

  /** Exclui a venda; a comissão vai junto (ON DELETE CASCADE) e a foto é apagada. */
  async excluir(sessao: SessaoAtual, id: number): Promise<void> {
    const venda = await this.prisma.venda.findUnique({
      where: { id },
      select: { fotoUrl: true, usuarioId: true },
    });
    if (!venda) throw new NotFoundException({ mensagem: MENSAGEM_VENDA_NAO_ENCONTRADA });
    garantirDono(sessao, venda.usuarioId, MENSAGEM_VENDA_NAO_ENCONTRADA);
    await this.prisma.venda.delete({ where: { id } });
    if (venda.fotoUrl) await this.fotos.remover(venda.fotoUrl);
  }

  private calcularValores(
    dados: Pick<CriarVendaDto, 'quantidade' | 'valorUnitario'>,
    percentual: { toString(): string },
  ) {
    const valorTotal = calcularValorTotal(dados.quantidade, dados.valorUnitario);
    if (!cabeEmDinheiro(valorTotal)) {
      throw new ErroValidacao({ valorUnitario: 'O valor total da venda é alto demais' });
    }
    const valorComissao = calcularComissao(dados.quantidade, dados.valorUnitario, percentual);
    return {
      valorUnitario: String(dados.valorUnitario),
      valorTotal: paraTextoMonetario(valorTotal),
      valorComissao: paraTextoMonetario(valorComissao),
    };
  }
}
