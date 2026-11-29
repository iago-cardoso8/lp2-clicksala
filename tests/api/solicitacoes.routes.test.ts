import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../../src/app.js';
import { createToken } from '../../src/utils/token.js';

const models = vi.hoisted(() => ({
  read: vi.fn(),
  getSalas: vi.fn(),
  readApprovedForRoom: vi.fn(),
  hasApproved: vi.fn(),
  create: vi.fn(),
  readByKey: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  findById: vi.fn(),
}));

vi.mock('../../src/models/solicitacoesModel.js', () => ({ default: models }));
vi.mock('../../src/models/authModel.js', () => ({ default: { findById: models.findById } }));
vi.mock('../../src/services/emailService.js', () => ({
  sendRequestReceivedEmail: vi.fn(),
  sendWelcomeEmail: vi.fn(),
}));

const tokenFor = (id: number) => createToken({
  sub: String(id),
  nome: `User ${id}`,
  email: `user${id}@example.test`,
});

function nextWeekday() {
  const date = new Date();
  date.setDate(date.getDate() + 2);
  while (date.getDay() === 0) date.setDate(date.getDate() + 1);
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function pathFor(key: ReturnType<typeof validRequest>) {
  const isoDate = key.data.split('/').reverse().join('-');
  return `/solicitacoes/${key.cod_sala}/${isoDate}/${encodeURIComponent(key.hora)}`;
}

const validRequest = () => ({
  cod_sala: 2,
  data: nextWeekday(),
  hora: '07:00 - 07:50',
  finalidade: 'Reunião de equipe',
});

describe('solicitacoes API routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    models.getSalas.mockResolvedValue([{ id: 2, nome: 'SALA 2', bloco: 'UA1' }]);
    models.readApprovedForRoom.mockResolvedValue([]);
    models.hasApproved.mockResolvedValue(false);
    models.findById.mockResolvedValue({ email: 'user1@example.test', nome: 'User 1' });
    models.read.mockResolvedValue([]);
    models.create.mockImplementation(async (values) => ({ id: 8, ...values, status: 'Pendente' }));
    models.readByKey.mockImplementation(async (room, date, time, owner) => {
      if (owner !== 1) throw new Error('Solicitação não encontrada');
      return { id: 8, cod_sala: Number(room), data: date, hora: time, id_user: owner, status: 'Pendente' };
    });
    models.update.mockResolvedValue({ id: 8, status: 'Cancelado' });
    models.remove.mockResolvedValue(true);
  });

  it('creates a request and lists only the authenticated user requests', async () => {
    const body = validRequest();
    const created = await request(app).post('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).send(body);
    expect(created.status).toBe(201);
    expect(models.create).toHaveBeenCalledWith(expect.objectContaining({ id_user: 1, cod_sala: 2 }));

    await request(app).get('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).expect(200);
    expect(models.read).toHaveBeenCalledWith(undefined, undefined, 1);
  });

  it('serves rooms and validates the room-availability query', async () => {
    await request(app).get('/solicitacoes/salas').expect(200).expect([{ id: 2, nome: 'SALA 2', bloco: 'UA1' }]);
    const date = nextWeekday();
    await request(app)
      .get(`/solicitacoes/ocupados?cod_sala=2&data=${date.split('/').reverse().join('-')}`)
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .expect(200);
    expect(models.readApprovedForRoom).toHaveBeenCalledWith(2, date);
    await request(app)
      .get('/solicitacoes/ocupados?cod_sala=0')
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .expect(400);
  });

  it('accepts a room name and returns not found for an unknown room', async () => {
    const { cod_sala: _codSala, ...body } = validRequest();
    const created = await request(app)
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .send({ ...body, sala: 'SALA 2 - UA1' });
    expect(created.status).toBe(201);
    expect(models.create).toHaveBeenCalledWith(expect.objectContaining({ cod_sala: 2 }));

    models.getSalas.mockResolvedValueOnce([]);
    await request(app).post('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).send(validRequest()).expect(404);
  });

  it('returns the owned record and hides another user record as not found', async () => {
    const key = validRequest();
    const path = pathFor(key);
    await request(app).get(path).set('Authorization', `Bearer ${tokenFor(1)}`).expect(200);
    await request(app).get(path).set('Authorization', `Bearer ${tokenFor(2)}`).expect(404);
  });

  it('updates and deletes a pending request for its owner', async () => {
    const key = validRequest();
    const path = pathFor(key);
    await request(app).put(path).set('Authorization', `Bearer ${tokenFor(1)}`).send({ status: 'Cancelado' }).expect(200);
    expect(models.update).toHaveBeenCalledWith(expect.objectContaining({ id_user: 1, status: 'Cancelado' }));

    await request(app).delete('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).send({
      cod_sala: key.cod_sala,
      data: key.data,
      hora: key.hora,
    }).expect(204);
    expect(models.remove).toHaveBeenCalledWith(2, key.data, key.hora, 1);
  });

  it('returns 400 for invalid input, 401 without auth, and 404 for a missing owned record', async () => {
    await request(app).post('/solicitacoes').send(validRequest()).expect(401);
    await request(app).post('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).send({ ...validRequest(), hora: '' }).expect(400);

    models.readByKey.mockRejectedValueOnce(new Error('Solicitação não encontrada'));
    await request(app)
      .get(pathFor({ cod_sala: 2, data: validRequest().data, hora: '07:00 - 07:50', finalidade: '' }))
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .expect(404);
  });

  it('returns 409 when an approved booking already occupies the requested slot', async () => {
    models.hasApproved.mockResolvedValue(true);
    await request(app).post('/solicitacoes').set('Authorization', `Bearer ${tokenFor(1)}`).send(validRequest()).expect(409);
    expect(models.create).not.toHaveBeenCalled();
  });

  it('returns 400 when search filters are incomplete', async () => {
    await request(app).get('/solicitacoes?field=status').set('Authorization', `Bearer ${tokenFor(1)}`).expect(400);
  });

  it('returns 404 when an update targets a request that does not exist', async () => {
    const key = validRequest();
    models.update.mockRejectedValueOnce(new Error('Solicitação não encontrada'));
    await request(app)
      .put(pathFor(key))
      .set('Authorization', `Bearer ${tokenFor(1)}`)
      .send({ status: 'Cancelado' })
      .expect(404);
  });
});
