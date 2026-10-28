/** Decimal do Prisma (texto exato, ex.: "125.00") para number do JSON (125). */
export function decimalParaNumero(valor: { toString(): string }): number {
  return Number(valor.toString());
}
