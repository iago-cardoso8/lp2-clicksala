import { describe, expect, it } from 'vitest';
import { extractAuthToken } from '../../src/utils/authToken.js';

describe('extractAuthToken', () => {
  it('prefers a Bearer token from the authorization header', () => {
    expect(extractAuthToken('Bearer header-token', 'clicksala_token=cookie-token')).toBe('header-token');
  });

  it('decodes the application cookie and ignores unrelated cookies', () => {
    expect(extractAuthToken(undefined, 'theme=dark; clicksala_token=token%2Epart')).toBe('token.part');
    expect(extractAuthToken(undefined, 'theme=dark')).toBeUndefined();
  });

  it('rejects malformed percent encoding instead of accepting a corrupt token', () => {
    expect(() => extractAuthToken(undefined, 'clicksala_token=%E0%A4%A')).toThrow(URIError);
  });
});
