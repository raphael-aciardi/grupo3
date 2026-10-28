import { z } from 'zod'
import { dataISOValida } from '../shared/datas'

export const marcarRecebidaSchema = z.object({
  dataRecebimento: z.string().min(1, 'Informe a data de recebimento').refine(dataISOValida, 'Informe uma data válida'),
})

export type MarcarRecebidaDados = z.infer<typeof marcarRecebidaSchema>
