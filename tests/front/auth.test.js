import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearAuthState,
  createAuthHeaders,
  getAuthState,
  login,
  register,
  setAuthState,
} from '../../public/js/auth.js';

// Representa localStorage em memoria. Assim o modulo front pode ser testado
// pelo Vitest/JSDOM sem depender de um navegador real.
const storage = new Map();
const localStorageMock = {
  getItem: vi.fn((key) => storage.get(key) ?? null),
  setItem: vi.fn((key, value) => storage.set(key, String(value))),
  removeItem: vi.fn((key) => storage.delete(key)),
  clear: vi.fn(() => storage.clear()),
};

beforeEach(() => {
  // Reinicia o estado armazenado antes de cada caso.
  storage.clear();
  vi.stubGlobal('localStorage', localStorageMock);
});

afterEach(() => {
  // Limpa o mock global e restaura fetch/spies para nao contaminar o proximo teste.
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('auth API module', () => {
  // Verifica persistencia do usuario e criacao do header Bearer.
  it('persists user state and sends a Bearer header when a token exists', () => {
    setAuthState({ id: 3, nome: 'Ana' }, 'signed.token');
    localStorage.setItem('clicksala_token', 'signed.token');
    expect(getAuthState()).toEqual({ token: 'signed.token', user: { id: 3, nome: 'Ana' } });
    expect(createAuthHeaders()).toEqual({ Authorization: 'Bearer signed.token' });
  });

  // Verifica que uma sessao por cookie nao cria um Bearer inventado.
  it('uses the cookie session without inventing an Authorization header', () => {
    localStorage.setItem('clicksala_authenticated', 'true');
    expect(getAuthState().token).toBe('cookie');
    expect(createAuthHeaders()).toEqual({});
  });

  // Verifica URL, metodo, JSON, credenciais e timeout da chamada de login.
  it('calls login with the expected endpoint, method, headers and body', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 1 }, token: 'abc' }), { status: 200 }),
    );
    await login('ana@example.test', 'senha123');
    expect(fetchMock).toHaveBeenCalledWith('/auth/login', expect.objectContaining({
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ana@example.test', password: 'senha123', tipo: 'user' }),
      credentials: 'same-origin',
      signal: expect.any(AbortSignal),
    }));
  });

  // Verifica cadastro e os erros 409/400 devolvidos pela API.
  it('posts registration and surfaces API validation errors', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: { id: 1 } }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Email já cadastrado' }), { status: 409 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ error: 'Email inválido', details: [{ field: 'email' }] }), { status: 400 }));
    await register('Ana', 'ana@example.test', 'senha123');
    expect(fetchMock).toHaveBeenNthCalledWith(1, '/auth/register', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ nome: 'Ana', email: 'ana@example.test', password: 'senha123' }),
    }));
    await expect(register('Ana', 'ana@example.test', 'senha123')).rejects.toMatchObject({
      message: 'Email já cadastrado',
      details: [],
    });
    await expect(login('ruim', 'x')).rejects.toMatchObject({
      message: 'Email inválido',
      details: [{ field: 'email' }],
    });
  });

  // Verifica limpeza da sessao e fallback para corpo nao JSON.
  it('clears local auth state and falls back when an error body is invalid JSON', async () => {
    setAuthState({ id: 1 }, 'token');
    clearAuthState();
    expect(getAuthState()).toEqual({ token: null, user: null });
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not json', { status: 500 }));
    await expect(login('ana@example.test', 'senha123')).rejects.toMatchObject({ message: 'Falha no login' });
  });

  // Verifica a mensagem amigavel usada quando o fetch encontra timeout.
  it('reports a login timeout instead of leaving the form waiting indefinitely', async () => {
    const timeout = new Error('request timeout');
    timeout.name = 'TimeoutError';
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(timeout);
    await expect(login('ana@example.test', 'senha123')).rejects.toMatchObject({
      message: 'O servidor demorou para responder. Tente novamente.',
    });
  });
});
