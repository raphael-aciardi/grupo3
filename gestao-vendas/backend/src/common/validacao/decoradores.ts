import { Transform } from 'class-transformer';
import { registerDecorator, type ValidationOptions } from 'class-validator';
import { dataISOValida } from '../util/datas';

/** Tira espaços das pontas de textos (antes da validação). */
export function Aparar(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}

/** Texto opcional: apara e trata "" e null como ausente. */
export function TextoOpcional(): PropertyDecorator {
  return Transform(({ value }: { value: unknown }) => {
    if (value === null) return undefined;
    if (typeof value !== 'string') return value;
    const limpo = value.trim();
    return limpo === '' ? undefined : limpo;
  });
}

/** Data no formato AAAA-MM-DD e existente no calendário. */
export function IsDataISO(opcoes?: ValidationOptions): PropertyDecorator {
  return (alvo: object, propriedade: string | symbol) => {
    registerDecorator({
      name: 'dataIso',
      target: alvo.constructor,
      propertyName: String(propriedade),
      options: { message: 'Informe uma data válida', ...opcoes },
      validator: { validate: (valor: unknown) => dataISOValida(valor) },
    });
  };
}

/** Quantidade de casas decimais de um número (até a precisão do double). */
export function casasDecimais(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  const texto = String(valor);
  if (texto.includes('e-')) return Number(texto.split('e-')[1]);
  const [, fracao = ''] = texto.split('.');
  return fracao.length;
}

/** No máximo `casas` casas decimais (não valida o tipo: combine com @IsNumber). */
export function CasasDecimais(casas: number, opcoes?: ValidationOptions): PropertyDecorator {
  return (alvo: object, propriedade: string | symbol) => {
    registerDecorator({
      name: 'casasDecimais',
      target: alvo.constructor,
      propertyName: String(propriedade),
      options: { message: `Use no máximo ${casas} casas decimais`, ...opcoes },
      validator: {
        validate: (valor: unknown) => typeof valor !== 'number' || casasDecimais(valor) <= casas,
      },
    });
  };
}
