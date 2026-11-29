import { describe, expect, it, vi } from 'vitest';
import { createToken, verifyToken } from '../../src/utils/token.js';

describe('JWT helpers', () => {
  it('creates a verifiable token with the user subject', () => {
    const token = createToken({ sub: '17', nome: 'Ana', email: 'ana@example.test' });
    expect(verifyToken(token)?.sub).toBe('17');
  });

  it.each(['', 'abc.def.ghi', 'eyJhbGciOiJub25lIn0.eyJzdWIiOiIxIiwiZXhwIjo5OTk5OTk5OTk5fQ.signature'])(
    'rejects malformed or forged token %s',
    (token) => {
      expect(verifyToken(token)).toBeNull();
    },
  );

  it('rejects an otherwise valid token after its expiration', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2027-01-01T10:00:00Z'));
    try {
      const token = createToken({ sub: '17', nome: 'Ana', email: 'ana@example.test' });
      vi.setSystemTime(new Date('2027-01-03T10:00:00Z'));
      expect(verifyToken(token)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
