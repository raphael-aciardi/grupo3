import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Produto } from '@prisma/client';
import type { SessaoAtual } from '../../common/decorators/usuario-atual.decorator';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import { filtroDoDono, garantirDono } from '../../common/escopo/escopo-dados';
import type { FotoEnviada } from '../../common/upload/multipart';
import { contemTexto, mesmoTexto } from '../../common/util/texto';
import { PrismaService } from '../../prisma/prisma.service';
import { ARMAZENAMENTO_FOTOS, type ArmazenamentoFotos } from '../armazenamento/armazenamento-fotos';
import type { AtualizarProdutoDto } from './dto/atualizar-produto.dto';
import type { CriarProdutoDto } from './dto/criar-produto.dto';
import type { FiltroProdutosDto } from './dto/filtro-produtos.dto';
import {
  INCLUIR_DONO,
  paraProdutoResposta,
  type ProdutoComDono,
  type ProdutoRespostaDto,
} from './dto/produto-resposta.dto';

export const MENSAGEM_NOME_REPETIDO = 'Já existe um produto com esse nome';
export const MENSAGEM_PRODUTO_NAO_ENCONTRADO = 'Produto não encontrado.';

@Injectable()
export class ProdutosService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ARMAZENAMENTO_FOTOS) private readonly fotos: ArmazenamentoFotos,
  ) {}

  /**
   * Lista em ordem de cadastro, só os produtos visíveis para a sessão (vendedor: os
   * próprios; admin: todos ou os do `usuario` filtrado). Busca e filtros sem diferenciar
   * maiúsculas nem acentos, como no front (o filtro de texto roda na aplicação).
   */
  async listar(sessao: SessaoAtual, filtro: FiltroProdutosDto = {}): Promise<ProdutoRespostaDto[]> {
    const produtos = await this.prisma.produto.findMany({
      where: {
        ...filtroDoDono(sessao, filtro.usuario),
        ...(filtro.ativo === undefined ? {} : { ativo: filtro.ativo }),
      },
      include: INCLUIR_DONO,
      orderBy: { id: 'asc' },
    });
    const { busca, categoria, fornecedor } = filtro;
    return produtos
      .filter((p) => {
        if (categoria && !mesmoTexto(p.categoria, categoria)) return false;
        if (fornecedor && !mesmoTexto(p.fornecedor, fornecedor)) return false;
        if (!busca) return true;
        return [p.nome, p.categoria, p.fornecedor].some((campo) => contemTexto(campo, busca));
      })
      .map(paraProdutoResposta);
  }

  /** Usado pelo módulo de vendas (que confere o dono). */
  async buscarPorId(id: number): Promise<Produto | null> {
    return this.prisma.produto.findUnique({ where: { id } });
  }

  /**
   * Fornecedores cadastrados iguais ao texto (sem diferenciar maiúsculas nem acentos),
   * entre os produtos do escopo `dono` (o mesmo filtro de dono da consulta de vendas).
   */
  async fornecedoresIguaisA(fornecedor: string, dono: { usuarioId?: number }): Promise<string[]> {
    const linhas = await this.prisma.produto.findMany({
      where: dono,
      distinct: ['fornecedor'],
      select: { fornecedor: true },
    });
    return linhas.map((l) => l.fornecedor).filter((f) => mesmoTexto(f, fornecedor));
  }

  /** O dono é sempre quem está logado (inclusive o admin). */
  async criar(
    sessao: SessaoAtual,
    dados: CriarProdutoDto,
    foto: FotoEnviada,
  ): Promise<ProdutoRespostaDto> {
    await this.validarNomeUnico(sessao.usuarioId, dados.nome);
    const fotoUrl = await this.fotos.salvar(foto, 'produtos');
    try {
      const produto = await this.prisma.produto.create({
        data: { ...this.paraDados(dados), fotoUrl, ativo: true, usuarioId: sessao.usuarioId },
        include: INCLUIR_DONO,
      });
      return paraProdutoResposta(produto);
    } catch (erro) {
      await this.fotos.remover(fotoUrl);
      throw erro;
    }
  }

  async atualizar(
    sessao: SessaoAtual,
    id: number,
    dados: AtualizarProdutoDto,
    foto?: FotoEnviada,
  ): Promise<ProdutoRespostaDto> {
    const atual = await this.obterDoDono(sessao, id);
    await this.validarNomeUnico(atual.usuarioId, dados.nome, id);

    const novaFotoUrl = foto ? await this.fotos.salvar(foto, 'produtos') : undefined;
    let produto: ProdutoComDono;
    try {
      produto = await this.prisma.produto.update({
        where: { id },
        data: {
          ...this.paraDados(dados),
          ...(dados.ativo === undefined ? {} : { ativo: dados.ativo }),
          ...(novaFotoUrl ? { fotoUrl: novaFotoUrl } : {}),
        },
        include: INCLUIR_DONO,
      });
    } catch (erro) {
      if (novaFotoUrl) await this.fotos.remover(novaFotoUrl);
      throw erro;
    }
    // Ao trocar a foto, a antiga é apagada.
    if (novaFotoUrl && atual.fotoUrl !== novaFotoUrl) await this.fotos.remover(atual.fotoUrl);
    return paraProdutoResposta(produto);
  }

  /** DELETE desativa: o produto pode ter vendas, então não é apagado. */
  async desativar(sessao: SessaoAtual, id: number): Promise<void> {
    await this.obterDoDono(sessao, id);
    await this.prisma.produto.update({ where: { id }, data: { ativo: false } });
  }

  /** 404 se não existir (ou, para o vendedor, se for de outro); 403 para o admin de fora. */
  private async obterDoDono(sessao: SessaoAtual, id: number): Promise<Produto> {
    const produto = await this.buscarPorId(id);
    if (!produto) throw new NotFoundException({ mensagem: MENSAGEM_PRODUTO_NAO_ENCONTRADO });
    garantirDono(sessao, produto.usuarioId, MENSAGEM_PRODUTO_NAO_ENCONTRADO);
    return produto;
  }

  /**
   * Nome único entre os produtos ativos do mesmo dono, sem diferenciar maiúsculas nem
   * acentos (como o front). Vendedores diferentes podem ter produtos de mesmo nome.
   */
  private async validarNomeUnico(
    usuarioId: number,
    nome: string,
    ignorarId?: number,
  ): Promise<void> {
    const ativos = await this.prisma.produto.findMany({
      where: { usuarioId, ativo: true, ...(ignorarId ? { id: { not: ignorarId } } : {}) },
      select: { nome: true },
    });
    if (ativos.some((p) => mesmoTexto(p.nome, nome))) {
      throw new ErroValidacao({ nome: MENSAGEM_NOME_REPETIDO });
    }
  }

  private paraDados(dados: CriarProdutoDto) {
    return {
      nome: dados.nome,
      categoria: dados.categoria,
      fornecedor: dados.fornecedor,
      // PUT substitui os dados: sem descrição, a descrição é apagada.
      descricao: dados.descricao ?? null,
      preco: String(dados.preco),
      percentualComissao: String(dados.percentualComissao),
    } satisfies Partial<Prisma.ProdutoUncheckedCreateInput>;
  }
}
