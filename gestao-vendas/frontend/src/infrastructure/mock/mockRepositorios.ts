import {
  CredenciaisInvalidasError,
  NaoAutenticadoError,
  NaoEncontradoError,
  ValidacaoError,
  aplicarAlteracaoStatus,
  calcularComissao,
  calcularValorTotal,
  mesmoTexto,
  ordenarPorDataDesc,
  totalizarVendas,
  type Comissao,
  type DadosProduto,
  type DadosVenda,
  type Id,
  type PreferenciasRepository,
  type Produto,
  type Repositorios,
  type Venda,
  type VendaDetalhada,
} from '@/domain'
import { criarPreferenciasLocais } from '../storage/preferenciasLocais'
import { sessaoLocal } from '../storage/sessaoLocal'
import { baseExemplo, corDaFoto, fotoPlaceholder, type BaseExemplo } from './dadosExemplo'

export interface MockConfig {
  /** Atraso simulado de rede, em ms (0 nos testes). */
  latenciaMs?: number
  /** Base inicial; padrão: dados de exemplo relativos a hoje. */
  base?: BaseExemplo
  /** Aceita qualquer senha não vazia (padrão: true). Use false para exigir SENHA_EXEMPLO (ou a senha alterada). */
  aceitarQualquerSenha?: boolean
  /** Preferências (padrão: localStorage). */
  preferencias?: PreferenciasRepository
}

const copiar = <T>(valor: T): T => structuredClone(valor)

/**
 * Implementação em memória das portas, com as mesmas regras do back-end
 * (validação por campo, 401 sem sessão, comissão calculada na venda).
 * Os dados voltam ao exemplo inicial quando a página é recarregada.
 */
export function createMockRepositorios(config: MockConfig = {}): Repositorios {
  const latencia = config.latenciaMs ?? 0
  const db = copiar(config.base ?? baseExemplo())
  let proximoProdutoId = Math.max(0, ...db.produtos.map((p) => p.id)) + 1
  let proximaVendaId = Math.max(0, ...db.vendas.map((v) => v.id)) + 1

  const esperar = () => (latencia > 0 ? new Promise<void>((r) => setTimeout(r, latencia)) : Promise.resolve())

  async function autenticado(): Promise<void> {
    await esperar()
    if (!sessaoLocal.carregar()) throw new NaoAutenticadoError()
  }

  function detalhar(venda: Venda): VendaDetalhada {
    const comissao = db.comissoes.find((c) => c.vendaId === venda.id)
    if (!comissao) throw new NaoEncontradoError('Comissão da venda não encontrada.')
    const produto = db.produtos.find((p) => p.id === venda.produtoId)
    return copiar({
      ...venda,
      produtoNome: produto?.nome ?? 'Produto removido',
      produtoCategoria: produto?.categoria ?? '',
      produtoFornecedor: produto?.fornecedor ?? '',
      comissao,
    })
  }

  function buscarProduto(id: Id): Produto {
    const p = db.produtos.find((x) => x.id === id)
    if (!p) throw new NaoEncontradoError('Produto não encontrado.')
    return p
  }

  function validarNomeUnico(nome: string, ignorarId?: Id) {
    const repetido = db.produtos.some((p) => p.id !== ignorarId && p.ativo && mesmoTexto(p.nome, nome))
    if (repetido) throw new ValidacaoError({ nome: 'Já existe um produto com esse nome' })
  }

  function urlDaFoto(foto: File, nome: string, id: Id): string {
    if (typeof URL.createObjectURL === 'function') return URL.createObjectURL(foto)
    const [fundo, frente] = corDaFoto(id - 1)
    return fotoPlaceholder(nome, fundo, frente)
  }

  function montarVenda(id: Id, dados: DadosVenda, fotoUrl?: string): Venda {
    return {
      id,
      produtoId: dados.produtoId,
      dataVenda: dados.dataVenda,
      quantidade: dados.quantidade,
      valorUnitario: dados.valorUnitario,
      valorTotal: calcularValorTotal(dados.quantidade, dados.valorUnitario),
      comprador: dados.comprador,
      observacao: dados.observacao,
      fotoUrl,
    }
  }

  return {
    auth: {
      async login(senha) {
        await esperar()
        if (!senha) throw new CredenciaisInvalidasError()
        if (config.aceitarQualquerSenha ?? true) {
          // Modo demonstração: a senha digitada vira a atual (para "Alterar senha").
          db.senha = senha
        } else if (senha !== db.senha) {
          throw new CredenciaisInvalidasError()
        }
        sessaoLocal.salvar(db.usuario)
        return copiar(db.usuario)
      },
      async logout() {
        await esperar()
        sessaoLocal.limpar()
      },
      async alterarSenha(senhaAtual, novaSenha) {
        await autenticado()
        if (senhaAtual !== db.senha) throw new ValidacaoError({ senhaAtual: 'Senha atual incorreta' })
        db.senha = novaSenha
      },
      async atualizarPerfil(nome) {
        await autenticado()
        const limpo = nome.trim()
        if (limpo.length < 2) throw new ValidacaoError({ nome: 'Informe seu nome (pelo menos 2 letras)' })
        db.usuario = { ...db.usuario, nome: limpo }
        sessaoLocal.salvar(db.usuario)
        return copiar(db.usuario)
      },
      usuarioDaSessao: () => sessaoLocal.carregar(),
      esquecerSessao: () => sessaoLocal.limpar(),
    },

    produtos: {
      async listar() {
        await autenticado()
        return copiar([...db.produtos].sort((a, b) => a.id - b.id))
      },
      async criar(dados: DadosProduto, foto: File) {
        await autenticado()
        validarNomeUnico(dados.nome)
        const id = proximoProdutoId++
        const novo: Produto = { id, ...dados, ativo: true, fotoUrl: urlDaFoto(foto, dados.nome, id) }
        db.produtos.push(novo)
        return copiar(novo)
      },
      async atualizar(id, dados, foto) {
        await autenticado()
        const atual = buscarProduto(id)
        validarNomeUnico(dados.nome, id)
        Object.assign(atual, dados, foto ? { fotoUrl: urlDaFoto(foto, dados.nome, id) } : {})
        if (dados.descricao === undefined) delete atual.descricao
        return copiar(atual)
      },
      async desativar(id) {
        await autenticado()
        buscarProduto(id).ativo = false
      },
    },

    vendas: {
      async listar(filtro = {}) {
        await autenticado()
        const filtradas = db.vendas.filter((v) => {
          if (filtro.de && v.dataVenda < filtro.de) return false
          if (filtro.ate && v.dataVenda > filtro.ate) return false
          if (filtro.produto !== undefined && v.produtoId !== filtro.produto) return false
          if (filtro.fornecedor) {
            const produto = db.produtos.find((p) => p.id === v.produtoId)
            if (!produto || !mesmoTexto(produto.fornecedor, filtro.fornecedor)) return false
          }
          if (filtro.status && db.comissoes.find((c) => c.vendaId === v.id)?.status !== filtro.status) return false
          return true
        })
        return ordenarPorDataDesc(filtradas).map(detalhar)
      },
      async registrar(dados, foto) {
        await autenticado()
        const produto = db.produtos.find((p) => p.id === dados.produtoId)
        if (!produto || !produto.ativo) throw new ValidacaoError({ produtoId: 'Escolha um produto ativo' })
        const id = proximaVendaId++
        const venda = montarVenda(id, dados, foto ? urlDaFoto(foto, produto.nome, produto.id) : undefined)
        const recebida = dados.statusComissao === 'RECEBIDA'
        const comissao: Comissao = {
          id,
          vendaId: id,
          percentual: produto.percentualComissao,
          valor: calcularComissao(venda.quantidade, venda.valorUnitario, produto.percentualComissao),
          status: recebida ? 'RECEBIDA' : 'PENDENTE',
          // Status inicial "Recebida": o recebimento é a própria data da venda.
          ...(recebida ? { dataRecebimento: dados.dataVenda } : {}),
        }
        db.vendas.push(venda)
        db.comissoes.push(comissao)
        return detalhar(venda)
      },
      async atualizar(id, dados, foto) {
        await autenticado()
        const indice = db.vendas.findIndex((v) => v.id === id)
        const anterior = db.vendas[indice]
        const comissao = db.comissoes.find((c) => c.vendaId === id)
        if (!anterior || !comissao) throw new NaoEncontradoError('Venda não encontrada.')
        const produto = db.produtos.find((p) => p.id === dados.produtoId)
        const fotoUrl = foto ? urlDaFoto(foto, produto?.nome ?? 'Venda', id) : anterior.fotoUrl
        const venda = montarVenda(id, dados, fotoUrl)
        db.vendas[indice] = venda
        // Recalcula com o percentual guardado na comissão, não com o atual do produto.
        comissao.valor = calcularComissao(venda.quantidade, venda.valorUnitario, comissao.percentual)
        return detalhar(venda)
      },
      async excluir(id) {
        await autenticado()
        if (!db.vendas.some((v) => v.id === id)) throw new NaoEncontradoError('Venda não encontrada.')
        db.vendas = db.vendas.filter((v) => v.id !== id)
        db.comissoes = db.comissoes.filter((c) => c.vendaId !== id)
      },
    },

    comissoes: {
      async alterarStatus(id, alteracao) {
        await autenticado()
        const indice = db.comissoes.findIndex((c) => c.id === id)
        const atual = db.comissoes[indice]
        if (!atual) throw new NaoEncontradoError('Comissão não encontrada.')
        const nova = aplicarAlteracaoStatus(atual, alteracao)
        db.comissoes[indice] = nova
        return copiar(nova)
      },
    },

    resumo: {
      async obter(periodo = {}) {
        await autenticado()
        const vendas = db.vendas
          .filter((v) => (!periodo.de || v.dataVenda >= periodo.de) && (!periodo.ate || v.dataVenda <= periodo.ate))
          .map(detalhar)
        const t = totalizarVendas(vendas)
        return {
          totalPendente: t.totalPendente,
          totalRecebido: t.totalRecebido,
          totalVendido: t.totalVendido,
          quantidadeVendas: t.quantidadeVendas,
        }
      },
    },

    preferencias: config.preferencias ?? criarPreferenciasLocais(),
  }
}
