import { hashPassword, verifyPassword } from './password.util.js';

describe('password.util', () => {
  it('should hash a password and verify the matching plaintext', async () => {
    const hash = await hashPassword('super-secret-password');

    expect(hash).toMatch(/^[a-f0-9]+:[a-f0-9]+$/);
    await expect(verifyPassword('super-secret-password', hash)).resolves.toBe(
      true,
    );
  });

  it('should return false for a non-matching password', async () => {
    const hash = await hashPassword('super-secret-password');

    await expect(verifyPassword('wrong-password', hash)).resolves.toBe(false);
  });

  it('should generate different hashes for the same password due to random salt', async () => {
    const firstHash = await hashPassword('same-password');
    const secondHash = await hashPassword('same-password');

    expect(firstHash).not.toBe(secondHash);
  });

  it('should return false for malformed stored hashes', async () => {
    await expect(verifyPassword('password123', 'not-a-valid-hash')).resolves.toBe(
      false,
    );
    await expect(verifyPassword('password123', ':')).resolves.toBe(false);
    await expect(verifyPassword('password123', 'abc:123')).resolves.toBe(false);
  });
});
