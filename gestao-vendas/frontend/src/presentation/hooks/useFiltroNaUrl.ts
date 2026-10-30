import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '@/application'
import { STATUS_COMISSAO, ehAdmin, type FiltroVendas } from '@/domain'

/**
 * Filtros e página ficam na URL: sobrevivem ao recarregar e ao voltar dos detalhes.
 * `aplicar` troca todos os filtros de uma vez (botão "Buscar") e volta para a página 1.
 * O filtro `usuario` (vendedor) só vale para o administrador; para o vendedor a URL é ignorada.
 */
export function useFiltroNaUrl() {
  const [params, setParams] = useSearchParams()
  const { usuario: logado } = useAuth()
  const admin = ehAdmin(logado)

  const filtro = useMemo<FiltroVendas>(() => {
    const produto = params.get('produto')
    const status = params.get('status')
    const vendedor = params.get('usuario')
    return {
      de: params.get('de') || undefined,
      ate: params.get('ate') || undefined,
      produto: produto && /^\d+$/.test(produto) ? Number(produto) : undefined,
      fornecedor: params.get('fornecedor') || undefined,
      status: STATUS_COMISSAO.find((s) => s === status),
      usuario: admin && vendedor && /^\d+$/.test(vendedor) ? Number(vendedor) : undefined,
    }
  }, [params, admin])

  const paginaBruta = Number(params.get('pagina'))
  const pagina = Number.isInteger(paginaBruta) && paginaBruta > 0 ? paginaBruta : 1

  const aplicar = useCallback(
    (novo: FiltroVendas) => {
      const proximo = new URLSearchParams()
      if (novo.de) proximo.set('de', novo.de)
      if (novo.ate) proximo.set('ate', novo.ate)
      if (novo.produto !== undefined) proximo.set('produto', String(novo.produto))
      if (novo.fornecedor) proximo.set('fornecedor', novo.fornecedor)
      if (novo.status) proximo.set('status', novo.status)
      if (admin && novo.usuario !== undefined) proximo.set('usuario', String(novo.usuario))
      setParams(proximo, { replace: true })
    },
    [setParams, admin],
  )

  const irParaPagina = useCallback(
    (n: number) => {
      setParams(
        (atual) => {
          const proximo = new URLSearchParams(atual)
          if (n > 1) proximo.set('pagina', String(n))
          else proximo.delete('pagina')
          return proximo
        },
        { replace: true },
      )
    },
    [setParams],
  )

  return { filtro, aplicar, pagina, irParaPagina }
}
