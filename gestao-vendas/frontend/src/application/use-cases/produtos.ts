import {
  NaoEncontradoError,
  ValidacaoError,
  type DadosProduto,
  type Id,
  type Produto,
  type ProdutoFormDados,
  type Repositorios,
} from '@/domain'

export async function listarProdutos(repos: Repositorios, opcoes: { somenteAtivos?: boolean } = {}): Promise<Produto[]> {
  const produtos = await repos.produtos.listar()
  return opcoes.somenteAtivos ? produtos.filter((p) => p.ativo) : produtos
}

/** A API não tem GET /produtos/{id}; buscamos na listagem. */
export async function obterProduto(repos: Repositorios, id: Id): Promise<Produto> {
  const produto = (await repos.produtos.listar()).find((p) => p.id === id)
  if (!produto) throw new NaoEncontradoError('Produto não encontrado.')
  return produto
}

/** Cria (sem id) ou atualiza (com id) um produto. Na criação a foto é obrigatória. */
export async function salvarProduto(repos: Repositorios, id: Id | undefined, form: ProdutoFormDados): Promise<Produto> {
  const dados: DadosProduto = {
    nome: form.nome,
    descricao: form.descricao,
    categoria: form.categoria,
    fornecedor: form.fornecedor,
    preco: form.preco,
    percentualComissao: form.percentualComissao,
  }
  if (id === undefined) {
    if (!form.foto) throw new ValidacaoError({ foto: 'Escolha uma foto do produto' })
    return repos.produtos.criar(dados, form.foto)
  }
  return repos.produtos.atualizar(id, dados, form.foto)
}

export function desativarProduto(repos: Repositorios, id: Id): Promise<void> {
  return repos.produtos.desativar(id)
}
