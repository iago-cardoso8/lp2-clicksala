import { createAuthHeaders } from './auth.js';

const PROFILE_IMAGE_URL = '/api/users/image';
const MAX_FILE_SIZE = 2 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif']);

export function validateProfileImage(file) {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return 'Tipo de arquivo não permitido. Use apenas image/jpeg, image/png ou image/gif.';
  }

  if (file.size > MAX_FILE_SIZE) {
    return 'Arquivo excede o limite de 2 MB.';
  }

  return null;
}

async function getErrorMessage(response, fallback) {
  const payload = await response.json().catch(() => null);
  return payload?.details?.[0]?.message || payload?.error || fallback;
}

export async function getProfileImage() {
  const response = await fetch(PROFILE_IMAGE_URL, {
    headers: createAuthHeaders(),
    credentials: 'same-origin',
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, 'Não foi possível carregar a foto de perfil.'));
  }

  const payload = await response.json();
  if (typeof payload.publicUrl !== 'string') {
    throw new Error('A resposta da API não contém o caminho da foto de perfil.');
  }

  return payload.publicUrl;
}

export async function uploadProfileImage(file, hasExistingImage) {
  const formData = new FormData();
  formData.append('image', file);

  const response = await fetch(PROFILE_IMAGE_URL, {
    method: hasExistingImage ? 'PUT' : 'POST',
    headers: createAuthHeaders(),
    body: formData,
    credentials: 'same-origin',
  });

  if (!response.ok) {
    throw new Error(await getErrorMessage(response, 'Não foi possível enviar a foto de perfil.'));
  }

  const payload = await response.json();
  if (typeof payload.publicUrl !== 'string') {
    throw new Error('A resposta da API não contém o caminho da foto de perfil.');
  }

  return payload.publicUrl;
}
