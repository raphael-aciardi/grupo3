import { z } from 'zod'
import { STATUS_COMISSAO } from '../entities/comissao'
import { validarFoto } from '../rules/foto'
import { dataISOValida } from '../shared/datas'
import { ateDuasCasas, campoDecimal, textoOpcional } from './campos'

/**
 * Formulário "Registrar Venda" (protótipo): produto, fornecedor, valor da venda, data,
 * status inicial da comissão, observações e foto opcionais.
 * O fornecedor vem do produto escolhido; aqui só garantimos que foi informado.
 */
export const vendaSchema = z.object({
  produtoId: z
    .string()
    .min(1, 'Escolha o produto vendido')
    .transform((v) => Number(v)),
  fornecedor: z.string().trim().min(1, 'Escolha o fornecedor'),
  valorVenda: campoDecimal({ obrigatorio: 'Informe o valor da venda' })
    .pipe(z.number().gt(0, 'Informe um valor maior que zero'))
    .refine(ateDuasCasas, 'Use no máximo 2 casas decimais'),
  dataVenda: z.string().min(1, 'Informe a data da venda').refine(dataISOValida, 'Informe uma data válida'),
  status: z
    .string()
    .min(1, 'Escolha o status da venda')
    .pipe(z.enum(STATUS_COMISSAO, { message: 'Escolha Pendente ou Recebida' })),
  observacao: textoOpcional(500, 'Use no máximo 500 caracteres'),
  foto: z
    .custom<File | undefined>((v) => v === undefined || v instanceof File, 'Escolha um arquivo de imagem')
    .superRefine((arquivo, ctx) => {
      if (!arquivo) return
      const erro = validarFoto(arquivo)
      if (erro) ctx.addIssue({ code: 'custom', message: erro })
    }),
})

export type VendaFormValores = z.input<typeof vendaSchema>
export type VendaFormDados = z.output<typeof vendaSchema>
