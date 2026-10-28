const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/

/** Data local de hoje no formato ISO (AAAA-MM-DD), sem deslocamento de fuso. */
export function hojeISO(agora: Date = new Date()): string {
  return paraISO(agora)
}

export function paraISO(data: Date): string {
  const a = data.getFullYear()
  const m = String(data.getMonth() + 1).padStart(2, '0')
  const d = String(data.getDate()).padStart(2, '0')
  return `${a}-${m}-${d}`
}

export function dataISOValida(texto: string): boolean {
  const m = ISO_DATA.exec(texto)
  if (!m) return false
  const [, a, mes, d] = m.map(Number) as [number, number, number, number]
  const data = new Date(a, mes - 1, d)
  return data.getFullYear() === a && data.getMonth() === mes - 1 && data.getDate() === d
}

export function inicioDoMes(agora: Date = new Date()): string {
  return paraISO(new Date(agora.getFullYear(), agora.getMonth(), 1))
}

export function inicioDoAno(agora: Date = new Date()): string {
  return paraISO(new Date(agora.getFullYear(), 0, 1))
}

export function fimDoMes(agora: Date = new Date()): string {
  return paraISO(new Date(agora.getFullYear(), agora.getMonth() + 1, 0))
}

/** Soma dias a uma data ISO, sem passar por fuso. */
export function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number) as [number, number, number]
  return paraISO(new Date(a, m - 1, d + dias))
}
