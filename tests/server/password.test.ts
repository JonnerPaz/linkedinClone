import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from '../../src/lib/server/password';

describe('Hash de contraseñas', () => {
  it('genera un hash scrypt verificable y no guarda la contraseña', async () => {
    const password = 'Demo1234!';
    const hash = await hashPassword(password);

    expect(hash).toMatch(/^scrypt\$\d+\$\d+\$\d+\$[\w-]+\$[\w-]+$/);
    expect(hash).not.toContain(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword('OtraClave123!', hash)).resolves.toBe(false);
  });

  it('usa sales distintas para la misma contraseña', async () => {
    const first = await hashPassword('Demo1234!');
    const second = await hashPassword('Demo1234!');

    expect(first).not.toBe(second);
    await expect(verifyPassword('Demo1234!', first)).resolves.toBe(true);
    await expect(verifyPassword('Demo1234!', second)).resolves.toBe(true);
  });

  it('rechaza hashes con formato inválido', async () => {
    for (const hash of [
      '',
      'plain',
      'scrypt$16384$8$1$solo-salt',
      'bcrypt$1$2$3$4$5',
      'scrypt$no$8$1$c2FsdA$aGFzaA',
    ]) {
      await expect(verifyPassword('Demo1234!', hash)).resolves.toBe(false);
    }
  });
});
