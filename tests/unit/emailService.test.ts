import { describe, expect, it } from 'vitest';
import { sendRequestReceivedEmail, sendWelcomeEmail } from '../../src/services/emailService.js';

// Garante que os testes nao criem transportador SMTP nem enviem e-mail real.
describe('email service in tests', () => {
  it('disables delivery rather than creating a transport or sending real email', async () => {
    expect(process.env.NODE_ENV).toBe('test');
    await expect(sendWelcomeEmail('person@example.test', 'Pessoa')).resolves.toEqual({
      messageId: 'email-disabled',
      previewUrl: null,
    });
    await expect(sendRequestReceivedEmail('person@example.test', 'Pessoa')).resolves.toEqual({
      messageId: 'email-disabled',
      previewUrl: null,
    });
  });
});
