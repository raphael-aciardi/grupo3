import { plainToInstance, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

export const AMBIENTES = ['development', 'production', 'test'] as const;
export type Ambiente = (typeof AMBIENTES)[number];

/** Variáveis de ambiente aceitas pela API (validadas na subida). */
export class VariaveisAmbiente {
  @IsOptional()
  @IsIn(AMBIENTES, { message: 'NODE_ENV deve ser development, production ou test' })
  NODE_ENV: Ambiente = 'development';

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'PORT deve ser um número inteiro' })
  @Min(1)
  @Max(65535)
  PORT = 3000;

  @IsString({ message: 'Defina DATABASE_URL (conexão PostgreSQL)' })
  @MinLength(1, { message: 'Defina DATABASE_URL (conexão PostgreSQL)' })
  DATABASE_URL: string;

  @IsOptional()
  @IsString()
  DATABASE_URL_UNPOOLED?: string;

  @IsOptional()
  @IsString()
  BLOB_READ_WRITE_TOKEN?: string;

  @IsOptional()
  @IsString()
  PASTA_FOTOS_LOCAL?: string;

  @IsOptional()
  @IsString()
  CORS_ORIGEM?: string;
}

/** Usada pelo ConfigModule: falha na subida se faltar variável obrigatória. */
export function validarAmbiente(config: Record<string, unknown>): VariaveisAmbiente {
  const limpo = Object.fromEntries(
    Object.entries(config).map(([chave, valor]) => [chave, valor === '' ? undefined : valor]),
  );
  const variaveis = plainToInstance(VariaveisAmbiente, limpo, { enableImplicitConversion: false });
  const erros = validateSync(variaveis, { skipMissingProperties: false, whitelist: false });
  const mensagens = [...new Set(erros.flatMap((e) => Object.values(e.constraints ?? {})))];
  const producao = variaveis.NODE_ENV === 'production' || limpo.VERCEL === '1';
  if (producao && !variaveis.BLOB_READ_WRITE_TOKEN) {
    mensagens.push('Defina BLOB_READ_WRITE_TOKEN em produção (fotos no Vercel Blob)');
  }
  if (mensagens.length > 0) {
    throw new Error(`Variáveis de ambiente inválidas:\n- ${mensagens.join('\n- ')}`);
  }
  return variaveis;
}
