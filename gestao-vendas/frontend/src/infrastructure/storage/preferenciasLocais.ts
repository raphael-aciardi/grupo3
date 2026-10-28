import { PREFERENCIAS_PADRAO, type Preferencias, type PreferenciasRepository } from '@/domain'

const CHAVE = 'gestao-vendas.preferencias'

/** Preferências guardadas só neste navegador (não vão para a API). */
export function criarPreferenciasLocais(): PreferenciasRepository {
  let emMemoria: Preferencias = { ...PREFERENCIAS_PADRAO }
  return {
    carregar() {
      try {
        const bruto = localStorage.getItem(CHAVE)
        if (!bruto) return { ...emMemoria }
        const valor: unknown = JSON.parse(bruto)
        if (typeof valor !== 'object' || valor === null) return { ...emMemoria }
        const v = valor as Record<string, unknown>
        return {
          avisoPendentesNoInicio:
            typeof v.avisoPendentesNoInicio === 'boolean' ? v.avisoPendentesNoInicio : PREFERENCIAS_PADRAO.avisoPendentesNoInicio,
          comissaoNoAvisoDeVenda:
            typeof v.comissaoNoAvisoDeVenda === 'boolean' ? v.comissaoNoAvisoDeVenda : PREFERENCIAS_PADRAO.comissaoNoAvisoDeVenda,
        }
      } catch {
        return { ...emMemoria }
      }
    },
    salvar(preferencias) {
      emMemoria = { ...preferencias }
      try {
        localStorage.setItem(CHAVE, JSON.stringify(preferencias))
      } catch {
        // armazenamento indisponível: fica só em memória até recarregar
      }
    },
  }
}
