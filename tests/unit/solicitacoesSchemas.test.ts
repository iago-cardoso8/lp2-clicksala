import { describe, expect, it, vi } from 'vitest';
import {
  adminDecisionSchema,
  adminListSchema,
  createSolicitacaoSchema,
  deleteSolicitacaoBodySchema,
  listSolicitacoesSchema,
  solicitacaoIdParamsSchema,
  solicitacaoParamsSchema,
  updateSolicitacaoSchema,
} from '../../src/schemas/solicitacoesSchemas.js';
import { isHorarioFixo } from '../../src/config/horarios.js';
import { loginSchema, registerSchema } from '../../src/schemas/authSchemas.js';

// Gera uma data futura util sem depender de uma data fixa que possa ficar no passado.
function nextWeekday() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

describe('solicitacoes schemas', () => {
  // Verifica normalizacao ISO e o valor padrao usado quando finalidade nao existe.
  it('normalizes valid ISO dates and defaults an empty purpose', () => {
    const result = createSolicitacaoSchema.safeParse({
      cod_sala: 2,
      data: nextWeekday().split('/').reverse().join('-'),
      hora: '07:00 - 07:50',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.data).toMatch(/^\d{2}\/\d{2}\/\d{4}$/);
      expect(result.data.finalidade).toBe('');
    }
  });

  // Agrupa entradas invalidas para cobrir formatos, limites, campos ausentes e bordas.
  it.each([
    [{ cod_sala: 1, data: '31/02/2027', hora: '07:00 - 07:50' }, 'invalid calendar date'],
    [{ cod_sala: 1, data: nextWeekday(), hora: '07:00-07:50' }, 'malformed time range'],
    [{ cod_sala: 1, data: nextWeekday(), hora: '08:40 - 09:30', finalidade: 'x'.repeat(801) }, 'purpose over limit'],
    [{ data: nextWeekday(), hora: '07:00 - 07:50' }, 'missing room'],
    [{ cod_sala: 1, data: nextWeekday(), hora: '07:50 - 07:00' }, 'end before start'],
  ])('rejects %s (%s)', (input, _caseName) => {
    expect(createSolicitacaoSchema.safeParse(input).success).toBe(false);
  });

  // Verifica que filtros de busca precisam conter campo e valor ao mesmo tempo.
  it('requires search field and value together and rejects blank values', () => {
    expect(listSolicitacoesSchema.safeParse({ field: 'status' }).success).toBe(false);
    expect(listSolicitacoesSchema.safeParse({ field: 'status', value: '  ' }).success).toBe(false);
    expect(listSolicitacoesSchema.safeParse({ field: 'status', value: 'Pendente' }).success).toBe(true);
  });

  // Relogio falso evita depender do horario real ao testar passado, domingo e horario encerrado.
  it('rejects past and Sunday dates and a time block that has already ended today', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 0, 4, 20, 0));
    try {
      expect(createSolicitacaoSchema.safeParse({
        cod_sala: 1,
        data: '03/01/2027',
        hora: '07:00 - 07:50',
      }).success).toBe(false);
      expect(createSolicitacaoSchema.safeParse({
        cod_sala: 1,
        data: '10/01/2027',
        hora: '07:00 - 07:50',
      }).success).toBe(false);
      expect(createSolicitacaoSchema.safeParse({
        cod_sala: 1,
        data: '04/01/2027',
        hora: '16:40 - 17:30',
      }).success).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  // Verifica status permitidos, parametros numericos positivos e regras administrativas.
  it('only accepts cancellation by a user and validates route key edge cases', () => {
    expect(updateSolicitacaoSchema.safeParse({ status: 'Cancelado' }).success).toBe(true);
    expect(updateSolicitacaoSchema.safeParse({ status: 'Aprovado' }).success).toBe(false);
    expect(solicitacaoParamsSchema.safeParse({ cod_sala: 0, data: nextWeekday(), hora: '07:00 - 07:50' }).success).toBe(false);
    expect(deleteSolicitacaoBodySchema.safeParse({ cod_sala: 1, data: nextWeekday(), hora: '07:00 - 07:50' }).success).toBe(true);
    expect(adminListSchema.safeParse({ status: 'Pendente', nome: ' Ana ' }).success).toBe(true);
    expect(adminListSchema.safeParse({ status: 'Desconhecido' }).success).toBe(false);
    expect(adminDecisionSchema.safeParse({ status: 'Aprovado' }).success).toBe(true);
    expect(adminDecisionSchema.safeParse({ status: 'Cancelado' }).success).toBe(false);
    expect(solicitacaoIdParamsSchema.safeParse({ id: 2 }).success).toBe(true);
    expect(solicitacaoIdParamsSchema.safeParse({ id: 0 }).success).toBe(false);
  });

  // Verifica dados de cadastro/login e o tipo padrao de login.
  it('validates account data and applies the default user login type', () => {
    expect(registerSchema.safeParse({ nome: '  Ana  ', email: 'ana@example.test', password: '123456' }).success).toBe(true);
    expect(registerSchema.safeParse({ nome: 'A', email: 'email-invalido', password: '' }).success).toBe(false);
    expect(loginSchema.parse({ email: 'ana@example.test', password: '123456' }).tipo).toBe('user');
  });

  // Verifica que a regra de horario fixo considera sala e dia da semana.
  it('detects a fixed room booking and allows a different weekday', () => {
    expect(isHorarioFixo(1, '04/01/2027', '08:40 - 09:30')).toBe(true);
    expect(isHorarioFixo(1, '05/01/2027', '08:40 - 09:30')).toBe(false);
  });
});
