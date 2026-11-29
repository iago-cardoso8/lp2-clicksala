import { describe, expect, it } from 'vitest';
import { extractAuthToken } from '../../src/utils/authToken.js';

// Testa isoladamente como o servidor recupera o JWT a partir do header ou cookie.
describe('extractAuthToken', () => {
  // O Bearer e mais explicito e deve prevalecer sobre o cookie existente.
  it('prefers a Bearer token from the authorization header', () => {
    expect(extractAuthToken('Bearer header-token', 'clicksala_token=cookie-token')).toBe('header-token');
  });

  // Testa decodificacao percentual e ignora cookies que nao pertencem ao app.
  it('decodes the application cookie and ignores unrelated cookies', () => {
    expect(extractAuthToken(undefined, 'theme=dark; clicksala_token=token%2Epart')).toBe('token.part');
    expect(extractAuthToken(undefined, 'theme=dark')).toBeUndefined();
  });

  // Encoding corrompido deve lancar erro em vez de virar token parcialmente valido.
  it('rejects malformed percent encoding instead of accepting a corrupt token', () => {
    expect(() => extractAuthToken(undefined, 'clicksala_token=%E0%A4%A')).toThrow(URIError);
  });
});
