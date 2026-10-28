import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';

const LIMITE_INT4 = 2_147_483_647;

/** Converte o :id da rota para número inteiro positivo (cabe em INTEGER do PostgreSQL). */
@Injectable()
export class IdPipe implements PipeTransform<string, number> {
  transform(valor: string): number {
    const id = /^[0-9]{1,10}$/.test(valor) ? Number(valor) : NaN;
    if (!Number.isInteger(id) || id < 1 || id > LIMITE_INT4) {
      throw new BadRequestException({ mensagem: 'Identificador inválido' });
    }
    return id;
  }
}
