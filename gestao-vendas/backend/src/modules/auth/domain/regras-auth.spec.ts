import {
  deveBloquear,
  estaBloqueado,
  fimDoBloqueio,
  mensagemBloqueio,
  minutosRestantes,
} from './bloqueio-login';
import {
  DURACAO_SESSAO_MS,
  deveRenovar,
  expiracaoAPartirDe,
  gerarTokenSessao,
  hashToken,
} from './sessao';

describe('bloqueio de login', () => {
  const agora = new Date('2026-10-27T12:00:00Z');

  it('bloqueia na 5ª falha seguida', () => {
    expect(deveBloquear(4)).toBe(false);
    expect(deveBloquear(5)).toBe(true);
  });

  it('dura 5 minutos', () => {
    const fim = fimDoBloqueio(agora);
    expect(fim.getTime() - agora.getTime()).toBe(5 * 60 * 1000);
    expect(estaBloqueado(fim, agora)).toBe(true);
    expect(estaBloqueado(fim, new Date(fim.getTime() + 1))).toBe(false);
    expect(estaBloqueado(null, agora)).toBe(false);
  });

  it('informa os minutos restantes, arredondando para cima', () => {
    expect(minutosRestantes(new Date(agora.getTime() + 61_000), agora)).toBe(2);
    expect(minutosRestantes(new Date(agora.getTime() + 1_000), agora)).toBe(1);
    expect(mensagemBloqueio(1)).toContain('1 minuto.');
    expect(mensagemBloqueio(5)).toContain('5 minutos.');
  });
});

describe('sessão', () => {
  const agora = new Date('2026-10-27T12:00:00Z');

  it('gera tokens aleatórios e guarda só o hash', () => {
    const a = gerarTokenSessao();
    const b = gerarTokenSessao();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toBe(hashToken(a));
  });

  it('expira 30 minutos após o último uso', () => {
    expect(expiracaoAPartirDe(agora).getTime() - agora.getTime()).toBe(DURACAO_SESSAO_MS);
  });

  it('renova no máximo uma vez por minuto', () => {
    const recemRenovada = expiracaoAPartirDe(agora);
    expect(deveRenovar(recemRenovada, new Date(agora.getTime() + 30_000))).toBe(false);
    expect(deveRenovar(recemRenovada, new Date(agora.getTime() + 60_000))).toBe(true);
  });
});
