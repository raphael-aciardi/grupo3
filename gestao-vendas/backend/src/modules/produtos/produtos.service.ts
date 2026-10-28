import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma, Produto } from '@prisma/client';
import { ErroValidacao } from '../../common/erros/erro-validacao';
import type { FotoEnviada } from '../../common/upload/multipart';
import { contemTexto, mesmoTexto } from '../../common/util/texto';
import { PrismaService } from '../../prisma/prisma.service';
import { ARMAZENAMENTO_FOTOS, type ArmazenamentoFotos } from '../armazenamento/armazenamento-fotos';
import type { AtualizarProdutoDto } from './dto/atualizar-produto.dto';
import type { CriarProdutoDto } from './dto/criar-produto.dto';
import type { FiltroProdutosDto } from './dto/filtro-produtos.dto';
import { paraProdutoResposta, type ProdutoRespostaDto } from './dto/produto-resposta.dto';

export const MENSAGEM_NOME_REPETIDO = 'Já existe um produto com esse nome';

@Injectable()
export class ProdutosService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(ARMAZENAMENTO_FOTOS) private readonly fotos: ArmazenamentoFotos,
  ) {}

  /**
   * Lista em ordem de cadastro. Busca e filtros sem diferenciar maiúsculas nem acentos,
   * como no front (o catálogo é pequeno, então o filtro de texto roda na aplicação).
   */
  async listar(filtro: FiltroProdutosDto = {}): Promise<ProdutoRespostaDto[]> {
    const produtos = await this.prisma.produto.findMany({
      where: filtro.ativo === undefined ? {} : { ativo: filtro.ativo },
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

  /** Usado pelo módulo de vendas. */
  async buscarPorId(id: number): Promise<Produto | null> {
    return this.prisma.produto.findUnique({ where: { id } });
  }

  /** Fornecedores cadastrados iguais ao texto (sem diferenciar maiúsculas nem acentos). */
  async fornecedoresIguaisA(fornecedor: string): Promise<string[]> {
    const linhas = await this.prisma.produto.findMany({
      distinct: ['fornecedor'],
      select: { fornecedor: true },
    });
    return linhas.map((l) => l.fornecedor).filter((f) => mesmoTexto(f, fornecedor));
  }

  async criar(dados: CriarProdutoDto, foto: FotoEnviada): Promise<ProdutoRespostaDto> {
    await this.validarNomeUnico(dados.nome);
    const fotoUrl = await this.fotos.salvar(foto, 'produtos');
    try {
      const produto = await this.prisma.produto.create({
        data: { ...this.paraDados(dados), fotoUrl, ativo: true },
      });
      return paraProdutoResposta(produto);
    } catch (erro) {
      await this.fotos.remover(fotoUrl);
      throw erro;
    }
  }

  async atualizar(
    id: number,
    dados: AtualizarProdutoDto,
    foto?: FotoEnviada,
  ): Promise<ProdutoRespostaDto> {
    const atual = await this.obterOuFalhar(id);
    await this.validarNomeUnico(dados.nome, id);

    const novaFotoUrl = foto ? await this.fotos.salvar(foto, 'produtos') : undefined;
    let produto: Produto;
    try {
      produto = await this.prisma.produto.update({
        where: { id },
        data: {
          ...this.paraDados(dados),
          ...(dados.ativo === undefined ? {} : { ativo: dados.ativo }),
          ...(novaFotoUrl ? { fotoUrl: novaFotoUrl } : {}),
        },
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
  async desativar(id: number): Promise<void> {
    await this.obterOuFalhar(id);
    await this.prisma.produto.update({ where: { id }, data: { ativo: false } });
  }

  private async obterOuFalhar(id: number): Promise<Produto> {
    const produto = await this.buscarPorId(id);
    if (!produto) throw new NotFoundException({ mensagem: 'Produto não encontrado.' });
    return produto;
  }

  /** Nome único entre os produtos ativos, sem diferenciar maiúsculas nem acentos (como o front). */
  private async validarNomeUnico(nome: string, ignorarId?: number): Promise<void> {
    const ativos = await this.prisma.produto.findMany({
      where: { ativo: true, ...(ignorarId ? { id: { not: ignorarId } } : {}) },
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
