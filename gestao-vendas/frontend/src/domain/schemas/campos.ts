import { z } from 'zod'
import { casasDecimais, parseDecimalBR } from '../shared/decimal'

/** Campo de texto que vira número (aceita vírgula decimal). */
export function campoDecimal(mensagens: { obrigatorio: string; invalido?: string }) {
  return z
    .string()
    .trim()
    .min(1, mensagens.obrigatorio)
    .transform((texto, ctx) => {
      const numero = parseDecimalBR(texto)
      if (Number.isNaN(numero)) {
        ctx.addIssue({ code: 'custom', message: mensagens.invalido ?? 'Digite apenas números, ex.: 19,90' })
        return z.NEVER
      }
      return numero
    })
}

/** Campo de texto que vira número inteiro. */
export function campoInteiro(mensagens: { obrigatorio: string; invalido?: string }) {
  return z
    .string()
    .trim()
    .min(1, mensagens.obrigatorio)
    .transform((texto, ctx) => {
      if (!/^\d+$/.test(texto)) {
        ctx.addIssue({ code: 'custom', message: mensagens.invalido ?? 'Digite um número inteiro, ex.: 2' })
        return z.NEVER
      }
      return Number(texto)
    })
}

export const ateDuasCasas = (n: number) => casasDecimais(n) <= 2

/** Texto opcional: string vazia vira undefined na saída. */
export function textoOpcional(maximo: number, mensagem: string) {
  return z
    .string()
    .trim()
    .max(maximo, mensagem)
    .transform((v) => (v === '' ? undefined : v))
}
