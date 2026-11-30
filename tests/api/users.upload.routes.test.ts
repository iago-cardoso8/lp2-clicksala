import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { unlink } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import app from '../../src/app.js';
import { createToken } from '../../src/utils/token.js';

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));

vi.mock('../../src/database/prismaClient.js', () => ({
  prisma: {
    image: {
      findUnique: mocks.findUnique,
      upsert: mocks.upsert,
    },
  },
}));

const token = createToken({ sub: '17', nome: 'Pessoa', email: 'pessoa@example.test' });
const validPng = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const oversizedPng = Buffer.alloc(2 * 1024 * 1024 + 1, 1);
const uploadedFiles: string[] = [];

describe('user image upload routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.findUnique.mockResolvedValue(null);
    mocks.upsert.mockResolvedValue({});
  });

  afterEach(async () => {
    await Promise.all(uploadedFiles.splice(0).map((filename) => unlink(filename)));
  });

  it.each(['post', 'put'] as const)('%s /api/users/image requires auth before parsing the upload', async (method) => {
    const response = await request(app)
      [method]('/api/users/image')
      .attach('image', oversizedPng, { filename: 'large.png', contentType: 'image/png' })
      .expect(401);

    expect(response.body.error).toBe('Token de autenticação não fornecido.');
    expect(mocks.findUnique).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it.each(['post', 'put'] as const)('%s /api/users/image stores an image and returns its public path', async (method) => {
    const response = await request(app)
      [method]('/api/users/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', validPng, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(201);

    expect(response.body).toEqual({
      message: 'Arquivo enviado com sucesso.',
      publicUrl: expect.stringMatching(/^\/uploads\/.+\.png$/),
    });
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: 17 },
      create: expect.objectContaining({ publicUrl: response.body.publicUrl, mimeType: 'image/png' }),
    }));

    const storedFile = resolve(process.cwd(), 'public', 'uploads', basename(response.body.publicUrl));
    uploadedFiles.push(storedFile);
    await request(app).get(response.body.publicUrl).expect(200).expect('Content-Type', /image\/png/);
  });

  it('accepts the login session cookie even without an Authorization header', async () => {
    const response = await request(app)
      .post('/api/users/image')
      .set('Cookie', `clicksala_token=${token}`)
      .attach('image', validPng, { filename: 'avatar.png', contentType: 'image/png' })
      .expect(201);

    uploadedFiles.push(resolve(process.cwd(), 'public', 'uploads', basename(response.body.publicUrl)));
  });

  it('returns 400 for oversized and disallowed image files', async () => {
    const oversized = await request(app)
      .post('/api/users/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', oversizedPng, { filename: 'large.png', contentType: 'image/png' })
      .expect(400);

    expect(oversized.body.details).toEqual([{
      field: 'image',
      message: 'Arquivo excede o limite de 2 MB.',
    }]);

    const disallowed = await request(app)
      .post('/api/users/image')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('text'), { filename: 'avatar.txt', contentType: 'text/plain' })
      .expect(400);

    expect(disallowed.body.error).toContain('Tipo de arquivo não permitido.');
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
