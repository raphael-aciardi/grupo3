import { SetMetadata } from '@nestjs/common';

export const SOMENTE_ADMIN = 'somenteAdmin';
export const PERMITIDO_SEM_TROCAR_SENHA = 'permitidoSemTrocarSenha';

/** Rota (ou controller) só para o papel ADMIN; os outros recebem 403. */
export const SomenteAdmin = () => SetMetadata(SOMENTE_ADMIN, true);

/** Rota liberada mesmo com senha provisória (ex.: trocar a senha, sair). */
export const PermitidoSemTrocarSenha = () => SetMetadata(PERMITIDO_SEM_TROCAR_SENHA, true);
