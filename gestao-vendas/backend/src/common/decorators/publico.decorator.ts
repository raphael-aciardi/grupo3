import { SetMetadata } from '@nestjs/common';

export const ROTA_PUBLICA = 'rotaPublica';

/** Libera a rota do guard de sessão (ex.: POST /login). */
export const Publico = () => SetMetadata(ROTA_PUBLICA, true);
