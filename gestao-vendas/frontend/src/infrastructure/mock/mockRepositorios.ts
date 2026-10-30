import {
  AcessoNegadoError,
  CredenciaisInvalidasError,
  ErroInesperado,
  FORMATO_LOGIN,
  MENSAGEM_FORMATO_LOGIN,
  MENSAGEM_LOGIN_EM_USO,
  MENSAGEM_SOMENTE_ADMIN,
  MENSAGEM_SOMENTE_DONO,
  NaoAutenticadoError,
  NaoEncontradoError,
  PAPEIS,
  TrocaDeSenhaObrigatoriaError,
  ValidacaoError,
  aplicarAlteracaoStatus,
  calcularComissao,
  calcularValorTotal,
  conferirMudancaDeAcesso,
  filtrarUsuarios,
  mesmoTexto,
  normalizarLogin,
  ordenarPorDataDesc,
  totalizarVendas,
  type Comissao,
  type DadosProduto,
  type DadosUsuario,
  type DadosVenda,
  type Dono,
  type Id,
  type NovoUsuario,
  type PreferenciasRepository,
  type Produto,
  type Repositorios,
  type Usuario,
  type Venda,
  type VendaDetalhada,
} from '@/domain'
import { criarPreferenciasLocais } from '../storage/preferenciasLocais'
import { baseExemplo, corDaFoto, fotoPlaceholder, type BaseExemplo, type UsuarioMock } from './dadosExemplo'

export interface MockConfig {
  /** Atraso simulado de rede, em ms (0 nos testes). */
  latenciaMs?: number
  /** Base inicial; padrão: dados de exemplo relativos a hoje. */
  base?: BaseExemplo
  /** Preferências (padrão: localStorage). */
  preferencias?: PreferenciasRepository
}

const copiar = <T>(valor: T): T => structuredClone(valor)

/** Como na API: 5 senhas erradas seguidas bloqueiam o login por 5 minutos. */
const MAX_TENTATIVAS = 5
const BLOQUEIO_MS = 5 * 60 * 1000

const SENHA_MIN = 6
const SENHA_MAX = 72

interface OpcoesAcesso {
  /** Rotas liberadas mesmo com senha provisória (perfil e troca de senha). */
  senhaProvisoria?: boolean
}

/**
 * Implementação em memória das portas, com as mesmas regras do back-end:
 * login e senha, senha provisória, papéis ADMIN e VENDEDOR, dados isolados por dono,
 * validação por campo, 401 sem sessão e comissão calculada na venda.
 * A sessão e os dados vivem só na memória: voltam ao exemplo inicial quando a página é recarregada.
 */
export function createMockRepositorios(config: MockConfig = {}): Repositorios {
  const latencia = config.latenciaMs ?? 0
  const db = copiar(config.base ?? baseExemplo())
  let proximoProdutoId = Math.max(0, ...db.produtos.map((p) => p.id)) + 1
  let proximaVendaId = Math.max(0, ...db.vendas.map((v) => v.id)) + 1
  let proximoUsuarioId = Math.max(0, ...db.usuarios.map((u) => u.id)) + 1

  /** Id do usuário da sessão (o cookie HttpOnly da API). */
  let sessaoDe: Id | null = null
  const falhas = new Map<Id, number>()
  const bloqueadoAte = new Map<Id, number>()

  const esperar = () => (latencia > 0 ? new Promise<void>((r) => setTimeout(r, latencia)) : Promise.resolve())

  /** O perfil nunca leva a senha. */
  const perfil = (u: UsuarioMock): Usuario => ({
    id: u.id,
    nome: u.nome,
    login: u.login,
    papel: u.papel,
    ativo: u.ativo,
    deveTrocarSenha: u.deveTrocarSenha,
    criadoEm: u.criadoEm,
  })

  function usuarioPorId(id: Id): UsuarioMock {
    const u = db.usuarios.find((x) => x.id === id)
    if (!u) throw new NaoEncontradoError('Usuário não encontrado.')
    return u
  }

  /** Sessão válida; com senha provisória, só as rotas de perfil e de troca de senha passam. */
  async function autenticado(opcoes: OpcoesAcesso = {}): Promise<UsuarioMock> {
    await esperar()
    const u = sessaoDe === null ? undefined : db.usuarios.find((x) => x.id === sessaoDe)
    if (!u || !u.ativo) {
      sessaoDe = null
      throw new NaoAutenticadoError()
    }
    if (u.deveTrocarSenha && !opcoes.senhaProvisoria) throw new TrocaDeSenhaObrigatoriaError()
    return u
  }

  async function somenteAdmin(): Promise<UsuarioMock> {
    const u = await autenticado()
    if (u.papel !== 'ADMIN') throw new AcessoNegadoError(MENSAGEM_SOMENTE_ADMIN)
    return u
  }

  const nomeDoDono = (id: Id) => db.usuarios.find((u) => u.id === id)?.nome ?? 'Usuário removido'
  const donoAtual = (dono: Dono): Dono => ({ id: dono.id, nome: nomeDoDono(dono.id) })

  /** Vendedor vê só o que é dele; o admin vê tudo, ou só o do usuário filtrado. */
  function noEscopo(sessao: Usuario, donoId: Id, filtroUsuario?: Id): boolean {
    if (sessao.papel === 'VENDEDOR') return donoId === sessao.id
    return filtroUsuario === undefined || donoId === filtroUsuario
  }

  /** Alterar exige ser o dono: o vendedor de fora recebe 404; o admin, 403. */
  function garantirDono(sessao: Usuario, donoId: Id): void {
    if (donoId === sessao.id) return
    if (sessao.papel === 'VENDEDOR') throw new NaoEncontradoError()
    throw new AcessoNegadoError(MENSAGEM_SOMENTE_DONO)
  }

  const donoDaVenda = (venda: Venda): Dono => {
    const produto = db.produtos.find((p) => p.id === venda.produtoId)
    return donoAtual(produto?.dono ?? { id: 0, nome: '' })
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
      dono: donoDaVenda(venda),
    })
  }

  function produtoSaida(p: Produto): Produto {
    return copiar({ ...p, dono: donoAtual(p.dono) })
  }

  function buscarProduto(sessao: Usuario, id: Id): Produto {
    const p = db.produtos.find((x) => x.id === id && noEscopo(sessao, x.dono.id))
    if (!p) throw new NaoEncontradoError('Produto não encontrado.')
    return p
  }

  function validarNomeUnico(nome: string, donoId: Id, ignorarId?: Id) {
    const repetido = db.produtos.some(
      (p) => p.id !== ignorarId && p.dono.id === donoId && p.ativo && mesmoTexto(p.nome, nome),
    )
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

  function validarSenha(senha: string, campo: string) {
    if (senha.length < SENHA_MIN) throw new ValidacaoError({ [campo]: `A senha deve ter pelo menos ${SENHA_MIN} caracteres` })
    if (senha.length > SENHA_MAX) throw new ValidacaoError({ [campo]: `Use no máximo ${SENHA_MAX} caracteres` })
  }

  function validarNome(nome: string): string {
    const limpo = nome.trim()
    if (limpo.length < 2) throw new ValidacaoError({ nome: 'Informe o nome (pelo menos 2 letras)' })
    if (limpo.length > 80) throw new ValidacaoError({ nome: 'Use no máximo 80 caracteres' })
    return limpo
  }

  /** Nome, login e papel de um cadastro de usuário, com as regras do back-end. */
  function validarDadosUsuario(dados: DadosUsuario, ignorarId?: Id): DadosUsuario {
    const erros: Record<string, string> = {}
    const login = normalizarLogin(dados.login)
    const nome = dados.nome.trim()
    if (nome.length < 2) erros.nome = 'Informe o nome (pelo menos 2 letras)'
    else if (nome.length > 80) erros.nome = 'Use no máximo 80 caracteres'
    if (!FORMATO_LOGIN.test(login)) erros.login = MENSAGEM_FORMATO_LOGIN
    else if (db.usuarios.some((u) => u.id !== ignorarId && u.login === login)) erros.login = MENSAGEM_LOGIN_EM_USO
    if (!PAPEIS.includes(dados.papel)) erros.papel = 'Escolha o papel'
    if (Object.keys(erros).length > 0) throw new ValidacaoError(erros)
    return { nome, login, papel: dados.papel }
  }

  /** Aplica papel/ativo respeitando o último administrador e a autoproteção. */
  function mudarAcesso(sessao: Usuario, alvo: UsuarioMock, papel: Usuario['papel'], ativo: boolean) {
    const erros = conferirMudancaDeAcesso({
      ehOProprio: alvo.id === sessao.id,
      antes: { papel: alvo.papel, ativo: alvo.ativo },
      depois: { papel, ativo },
      adminsAtivos: db.usuarios.filter((u) => u.papel === 'ADMIN' && u.ativo).length,
    })
    if (erros) throw new ValidacaoError(erros)
    if (ativo && !alvo.ativo) {
      // Reativar zera o bloqueio de login.
      falhas.delete(alvo.id)
      bloqueadoAte.delete(alvo.id)
    }
    alvo.papel = papel
    alvo.ativo = ativo
    if (!ativo && sessaoDe === alvo.id) sessaoDe = null
  }

  return {
    auth: {
      async login(login, senha) {
        await esperar()
        const chave = normalizarLogin(login)
        const u = db.usuarios.find((x) => x.login === chave)
        if (!u || !u.ativo) throw new CredenciaisInvalidasError()
        const ate = bloqueadoAte.get(u.id)
        if (ate !== undefined && ate > Date.now()) {
          const minutos = Math.max(1, Math.ceil((ate - Date.now()) / 60000))
          throw new ErroInesperado(
            `Muitas tentativas com senha errada. Tente novamente em ${minutos} ${minutos === 1 ? 'minuto' : 'minutos'}.`,
          )
        }
        if (senha !== u.senha) {
          const total = (falhas.get(u.id) ?? 0) + 1
          if (total >= MAX_TENTATIVAS) {
            falhas.delete(u.id)
            bloqueadoAte.set(u.id, Date.now() + BLOQUEIO_MS)
          } else {
            falhas.set(u.id, total)
          }
          throw new CredenciaisInvalidasError()
        }
        falhas.delete(u.id)
        bloqueadoAte.delete(u.id)
        sessaoDe = u.id
        return perfil(u)
      },
      async logout() {
        await esperar()
        sessaoDe = null
      },
      async obterSessao() {
        return perfil(await autenticado({ senhaProvisoria: true }))
      },
      async alterarSenha(senhaAtual, novaSenha) {
        const u = await autenticado({ senhaProvisoria: true })
        if (novaSenha === senhaAtual) throw new ValidacaoError({ novaSenha: 'A nova senha deve ser diferente da atual' })
        if (senhaAtual !== u.senha) throw new ValidacaoError({ senhaAtual: 'Senha atual incorreta' })
        validarSenha(novaSenha, 'novaSenha')
        u.senha = novaSenha
        u.deveTrocarSenha = false
      },
      async atualizarPerfil(nome) {
        const u = await autenticado()
        u.nome = validarNome(nome)
        return perfil(u)
      },
      esquecerSessao() {
        // A sessão do mock só termina com logout, desativação ou redefinição de senha.
      },
    },

    usuarios: {
      async listar(filtro = {}) {
        await somenteAdmin()
        return filtrarUsuarios(db.usuarios.map(perfil), filtro)
      },
      async criar(dados: NovoUsuario) {
        await somenteAdmin()
        const validos = validarDadosUsuario(dados)
        validarSenha(dados.senha, 'senha')
        const novo: UsuarioMock = {
          id: proximoUsuarioId++,
          ...validos,
          ativo: true,
          deveTrocarSenha: true,
          criadoEm: new Date().toISOString(),
          senha: dados.senha,
        }
        db.usuarios.push(novo)
        return perfil(novo)
      },
      async atualizar(id, dados) {
        const sessao = await somenteAdmin()
        const alvo = usuarioPorId(id)
        const validos = validarDadosUsuario(dados, id)
        mudarAcesso(sessao, alvo, validos.papel, dados.ativo ?? alvo.ativo)
        alvo.nome = validos.nome
        alvo.login = validos.login
        return perfil(alvo)
      },
      async desativar(id) {
        const sessao = await somenteAdmin()
        const alvo = usuarioPorId(id)
        mudarAcesso(sessao, alvo, alvo.papel, false)
      },
      async redefinirSenha(id, novaSenha) {
        await somenteAdmin()
        const alvo = usuarioPorId(id)
        validarSenha(novaSenha, 'novaSenha')
        alvo.senha = novaSenha
        alvo.deveTrocarSenha = true
        falhas.delete(id)
        bloqueadoAte.delete(id)
        // Encerra as sessões do usuário (no mock, a única sessão).
        if (sessaoDe === id) sessaoDe = null
      },
    },

    produtos: {
      async listar() {
        const sessao = await autenticado()
        return db.produtos
          .filter((p) => noEscopo(sessao, p.dono.id))
          .sort((a, b) => a.id - b.id)
          .map(produtoSaida)
      },
      async criar(dados: DadosProduto, foto: File) {
        const sessao = await autenticado()
        validarNomeUnico(dados.nome, sessao.id)
        const id = proximoProdutoId++
        const novo: Produto = {
          id,
          ...dados,
          ativo: true,
          fotoUrl: urlDaFoto(foto, dados.nome, id),
          dono: { id: sessao.id, nome: sessao.nome },
        }
        db.produtos.push(novo)
        return produtoSaida(novo)
      },
      async atualizar(id, dados, foto) {
        const sessao = await autenticado()
        const atual = buscarProduto(sessao, id)
        garantirDono(sessao, atual.dono.id)
        validarNomeUnico(dados.nome, atual.dono.id, id)
        Object.assign(atual, dados, foto ? { fotoUrl: urlDaFoto(foto, dados.nome, id) } : {})
        if (dados.descricao === undefined) delete atual.descricao
        return produtoSaida(atual)
      },
      async desativar(id) {
        const sessao = await autenticado()
        const atual = buscarProduto(sessao, id)
        garantirDono(sessao, atual.dono.id)
        atual.ativo = false
      },
    },

    vendas: {
      async listar(filtro = {}) {
        const sessao = await autenticado()
        const filtradas = db.vendas.filter((v) => {
          const produto = db.produtos.find((p) => p.id === v.produtoId)
          if (!produto || !noEscopo(sessao, produto.dono.id, filtro.usuario)) return false
          if (filtro.de && v.dataVenda < filtro.de) return false
          if (filtro.ate && v.dataVenda > filtro.ate) return false
          if (filtro.produto !== undefined && v.produtoId !== filtro.produto) return false
          if (filtro.fornecedor && !mesmoTexto(produto.fornecedor, filtro.fornecedor)) return false
          if (filtro.status && db.comissoes.find((c) => c.vendaId === v.id)?.status !== filtro.status) return false
          return true
        })
        return ordenarPorDataDesc(filtradas).map(detalhar)
      },
      async registrar(dados, foto) {
        const sessao = await autenticado()
        const produto = db.produtos.find((p) => p.id === dados.produtoId)
        // Produto de outro usuário se comporta como inexistente, sem revelar que existe.
        if (!produto || !produto.ativo || produto.dono.id !== sessao.id) {
          throw new ValidacaoError({ produtoId: 'Escolha um produto ativo' })
        }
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
        const sessao = await autenticado()
        const indice = db.vendas.findIndex((v) => v.id === id)
        const anterior = db.vendas[indice]
        const comissao = db.comissoes.find((c) => c.vendaId === id)
        if (!anterior || !comissao) throw new NaoEncontradoError('Venda não encontrada.')
        const dono = donoDaVenda(anterior)
        if (!noEscopo(sessao, dono.id)) throw new NaoEncontradoError('Venda não encontrada.')
        garantirDono(sessao, dono.id)
        const produto = db.produtos.find((p) => p.id === dados.produtoId)
        if (!produto || produto.dono.id !== sessao.id) {
          throw new ValidacaoError({ produtoId: 'Escolha um produto ativo' })
        }
        const fotoUrl = foto ? urlDaFoto(foto, produto.nome, id) : anterior.fotoUrl
        const venda = montarVenda(id, dados, fotoUrl)
        db.vendas[indice] = venda
        // Recalcula com o percentual guardado na comissão, não com o atual do produto.
        comissao.valor = calcularComissao(venda.quantidade, venda.valorUnitario, comissao.percentual)
        return detalhar(venda)
      },
      async excluir(id) {
        const sessao = await autenticado()
        const venda = db.vendas.find((v) => v.id === id)
        if (!venda || !noEscopo(sessao, donoDaVenda(venda).id)) throw new NaoEncontradoError('Venda não encontrada.')
        garantirDono(sessao, donoDaVenda(venda).id)
        db.vendas = db.vendas.filter((v) => v.id !== id)
        db.comissoes = db.comissoes.filter((c) => c.vendaId !== id)
      },
    },

    comissoes: {
      async alterarStatus(id, alteracao) {
        const sessao = await autenticado()
        const indice = db.comissoes.findIndex((c) => c.id === id)
        const atual = db.comissoes[indice]
        const venda = db.vendas.find((v) => v.id === atual?.vendaId)
        if (!atual || !venda || !noEscopo(sessao, donoDaVenda(venda).id)) {
          throw new NaoEncontradoError('Comissão não encontrada.')
        }
        garantirDono(sessao, donoDaVenda(venda).id)
        const nova = aplicarAlteracaoStatus(atual, alteracao)
        db.comissoes[indice] = nova
        return copiar(nova)
      },
    },

    resumo: {
      async obter(periodo = {}) {
        const sessao = await autenticado()
        const vendas = db.vendas
          .filter((v) => noEscopo(sessao, donoDaVenda(v).id, periodo.usuario))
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
