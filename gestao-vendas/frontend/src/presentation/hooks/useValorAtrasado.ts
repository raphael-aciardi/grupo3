import { useEffect, useState } from 'react'

/** Devolve `valor` só depois de `atrasoMs` sem mudar: evita uma consulta a cada tecla digitada. */
export function useValorAtrasado<T>(valor: T, atrasoMs = 300): T {
  const [atrasado, setAtrasado] = useState(valor)
  useEffect(() => {
    const id = setTimeout(() => setAtrasado(valor), atrasoMs)
    return () => clearTimeout(id)
  }, [valor, atrasoMs])
  return atrasado
}
