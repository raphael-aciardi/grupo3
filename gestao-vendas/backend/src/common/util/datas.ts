const ISO_DATA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Confere se o texto é uma data real no formato AAAA-MM-DD. */
export function dataISOValida(texto: unknown): texto is string {
  if (typeof texto !== 'string') return false;
  const m = ISO_DATA.exec(texto);
  if (!m) return false;
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano && data.getUTCMonth() === mes - 1 && data.getUTCDate() === dia
  );
}

/**
 * Converte "AAAA-MM-DD" para o Date que o Prisma grava numa coluna DATE
 * (meia-noite UTC, sem deslocamento de fuso).
 */
export function paraDataBanco(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

/** Converte a data de uma coluna DATE de volta para "AAAA-MM-DD". */
export function paraISO(data: Date): string {
  return data.toISOString().slice(0, 10);
}
