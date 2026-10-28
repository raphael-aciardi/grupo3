import { z } from 'zod'
import { validarFoto } from '../rules/foto'
import { ateDuasCasas, campoDecimal, textoOpcional } from './campos'

/** Na criação a foto é obrigatória; na edição, opcional (mantém a atual). */
export function criarProdutoSchema(opcoes: { fotoObrigatoria: boolean }) {
  return z.object({
    nome: z.string().trim().min(1, 'Informe o nome do produto').max(120, 'Use no máximo 120 caracteres'),
    categoria: z.string().trim().min(1, 'Informe a categoria').max(60, 'Use no máximo 60 caracteres'),
    fornecedor: z.string().trim().min(1, 'Informe o fornecedor').max(80, 'Use no máximo 80 caracteres'),
    descricao: textoOpcional(500, 'Use no máximo 500 caracteres'),
    preco: campoDecimal({ obrigatorio: 'Informe o preço' })
      .pipe(z.number().gt(0, 'Informe um preço maior que zero'))
      .refine(ateDuasCasas, 'Use no máximo 2 casas decimais'),
    percentualComissao: campoDecimal({ obrigatorio: 'Informe o percentual de comissão' })
      .pipe(z.number().min(0, 'O percentual não pode ser negativo').max(100, 'O percentual deve ser no máximo 100'))
      .refine(ateDuasCasas, 'Use no máximo 2 casas decimais'),
    foto: z
      .custom<File | undefined>((v) => v === undefined || v instanceof File, 'Escolha um arquivo de imagem')
      .superRefine((arquivo, ctx) => {
        if (!arquivo) {
          if (opcoes.fotoObrigatoria) ctx.addIssue({ code: 'custom', message: 'Escolha uma foto do produto' })
          return
        }
        const erro = validarFoto(arquivo)
        if (erro) ctx.addIssue({ code: 'custom', message: erro })
      }),
  })
}

export type ProdutoSchema = ReturnType<typeof criarProdutoSchema>
export type ProdutoFormValores = z.input<ProdutoSchema>
export type ProdutoFormDados = z.output<ProdutoSchema>
