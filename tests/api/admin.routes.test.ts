import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { createToken } from '../../src/utils/token.js';

// Esta suite testa a decisao administrativa sem abrir porta HTTP.
// Os models e o envio de e-mail sao mocks: a rota, os middleware e o controller
// continuam sendo executados, mas banco e rede externa nao participam.
const mocks = vi.hoisted(() => ({
  readAll: vi.fn(),
  updateStatusAdmin: vi.fn(),
  findById: vi.fn(),
  sendRequestDecisionEmail: vi.fn(),
}));

vi.mock('../../src/models/solicitacoesModel.js', () => ({
  default: {
    read: vi.fn(),
    getSalas: vi.fn(),
    readApprovedForRoom: vi.fn(),
    hasApproved: vi.fn(),
    create: vi.fn(),
    readByKey: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    readAll: mocks.readAll,
    updateStatusAdmin: mocks.updateStatusAdmin,
  },
}));
vi.mock('../../src/models/authModel.js', () => ({
  default: { findById: mocks.findById },
}));
vi.mock('../../src/services/emailService.js', () => ({
  sendWelcomeEmail: vi.fn(),
  sendRequestReceivedEmail: vi.fn(),
  sendRequestDecisionEmail: mocks.sendRequestDecisionEmail,
}));

// Representa o usuario administrativo id 99 usado nos testes.
const adminToken = createToken({ sub: '99', nome: 'Admin', email: 'admin@example.test' });

describe('admin decision route', () => {
  beforeEach(() => {
    // Reseta chamadas anteriores e prepara uma resposta administrativa valida.
    vi.clearAllMocks();
    mocks.findById.mockResolvedValue({ id: 99, role: 'admin' });
    mocks.updateStatusAdmin.mockImplementation(async (id, status) => ({
      solicitacao: {
        id,
        cod_sala: 2,
        data: '01/12/2026',
        hora: '07:00 - 07:50',
        status,
        sala: { nome: 'SALA 2', bloco: 'UA1' },
        usuario: { nome: 'Pessoa', email: 'person@example.test' },
      },
      recusadas: [],
    }));
    mocks.sendRequestDecisionEmail.mockResolvedValue(undefined);
  });

  // Prova os dois resultados permitidos ao admin e o repasse completo dos dados
  // para atualizar o registro e informar o solicitante por e-mail.
  it.each(['Aprovado', 'Rejeitado'] as const)('allows an admin to set status %s', async (status) => {
    const response = await request(app)
      .put('/admin/solicitacoes/42')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status })
      .expect(200);

    expect(response.body.status).toBe(status);
    expect(mocks.updateStatusAdmin).toHaveBeenCalledWith(42, status);
    expect(mocks.sendRequestDecisionEmail).toHaveBeenCalledWith(
      'person@example.test',
      'Pessoa',
      'SALA 2 - UA1',
      '01/12/2026',
      '07:00 - 07:50',
      status === 'Aprovado',
    );
  });

  // Prova que entrada invalida gera 400 e que um usuario comum nao pode decidir
  // uma solicitacao, recebendo 403 em vez de obter acesso administrativo.
  it('rejects invalid decision data and users without admin role', async () => {
    await request(app)
      .put('/admin/solicitacoes/0')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Aprovado' })
      .expect(400);

    await request(app)
      .put('/admin/solicitacoes/42')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Cancelado' })
      .expect(400);

    mocks.findById.mockResolvedValueOnce({ id: 99, role: 'user' });
    await request(app)
      .put('/admin/solicitacoes/42')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'Aprovado' })
      .expect(403);
  });
});
