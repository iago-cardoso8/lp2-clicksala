import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProfileImage, uploadProfileImage, validateProfileImage } from '../../public/js/profileImage.js';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('profile image API', () => {
  it('accepts only supported image MIME types up to 2 MiB', () => {
    expect(validateProfileImage(new File(['png'], 'avatar.png', { type: 'image/png' }))).toBeNull();
    expect(validateProfileImage(new File(['x'], 'avatar.txt', { type: 'text/plain' }))).toContain('Tipo de arquivo');
    expect(validateProfileImage(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' })))
      .toBe('Arquivo excede o limite de 2 MB.');
  });

  it('loads the current image and treats a missing profile image as an empty state', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ publicUrl: '/uploads/avatar.png' }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Nenhuma imagem encontrada.' }), { status: 404 }));

    await expect(getProfileImage()).resolves.toBe('/uploads/avatar.png');
    await expect(getProfileImage()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith('/api/users/image', expect.objectContaining({
      credentials: 'same-origin',
    }));
  });

  it.each([
    [false, 'POST'],
    [true, 'PUT'],
  ])('uploads a multipart image using %s existing-image state', async (hasExistingImage, method) => {
    localStorage.setItem('clicksala_token', 'valid-token');
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ publicUrl: '/uploads/new-avatar.png' }), { status: 201 }),
    );
    const file = new File(['image'], 'avatar.png', { type: 'image/png' });

    await expect(uploadProfileImage(file, hasExistingImage)).resolves.toBe('/uploads/new-avatar.png');

    const [, options] = fetchMock.mock.calls[0];
    expect(options).toEqual(expect.objectContaining({
      method,
      headers: { Authorization: 'Bearer valid-token' },
      credentials: 'same-origin',
      body: expect.any(FormData),
    }));
    expect(options.headers).not.toHaveProperty('Content-Type');
    expect(options.body.get('image').name).toBe('avatar.png');
  });

  it('surfaces server validation errors from an upload response', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(
      JSON.stringify({ error: 'Dados inválidos.', details: [{ message: 'Arquivo excede o limite de 2 MB.' }] }),
      { status: 400 },
    ));

    await expect(uploadProfileImage(new File(['x'], 'large.png', { type: 'image/png' }), false))
      .rejects.toThrow('Arquivo excede o limite de 2 MB.');
  });
});
