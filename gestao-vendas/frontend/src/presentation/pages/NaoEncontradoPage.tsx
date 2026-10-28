import { SearchX } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EstadoVazio } from '@/presentation/components/EstadosDaTela'
import { Button } from '@/presentation/components/ui/button'

export function NaoEncontradoPage() {
  return (
    <EstadoVazio
      icone={SearchX}
      titulo="Página não encontrada"
      descricao="O endereço pode ter mudado ou o registro foi removido."
      acao={
        <Button asChild>
          <Link to="/">Ir para o Início</Link>
        </Button>
      }
    />
  )
}
