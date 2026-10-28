import { BadRequestException, ValidationPipe, type ValidationError } from '@nestjs/common';
import { corpoValidacao } from '../erros/erro-validacao';

/**
 * Quando um campo falha em várias regras, mostramos a mais importante primeiro
 * (ex.: "Informe o preço" antes de "Informe um preço maior que zero").
 */
const PRIORIDADE = [
  'whitelistValidation',
  'isDefined',
  'isNotEmpty',
  'isString',
  'isNumber',
  'isInt',
  'isBoolean',
  'isIn',
  'dataIso',
];

function mensagemPrincipal(restricoes: Record<string, string>): string | undefined {
  if (restricoes.whitelistValidation) return 'Campo não permitido';
  for (const chave of PRIORIDADE) {
    if (restricoes[chave]) return restricoes[chave];
  }
  return Object.values(restricoes)[0];
}

/** Achata os erros do class-validator em { campo: mensagem } (campos aninhados com ponto). */
export function errosPorCampo(erros: ValidationError[], prefixo = ''): Record<string, string> {
  const resultado: Record<string, string> = {};
  for (const erro of erros) {
    const campo = prefixo ? `${prefixo}.${erro.property}` : erro.property;
    const mensagem = erro.constraints ? mensagemPrincipal(erro.constraints) : undefined;
    if (mensagem) resultado[campo] = mensagem;
    if (erro.children?.length) Object.assign(resultado, errosPorCampo(erro.children, campo));
  }
  return resultado;
}

export function excecaoDeValidacao(erros: ValidationError[]): BadRequestException {
  return new BadRequestException(corpoValidacao(errosPorCampo(erros)));
}

/** ValidationPipe global: remove/recusa campos desconhecidos e devolve 400 no formato da API. */
export function criarValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    // Também valida as partes JSON do multipart (decorator @ParteJson).
    validateCustomDecorators: true,
    exceptionFactory: excecaoDeValidacao,
  });
}
