import { createHash, randomBytes } from 'node:crypto';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateJoinCode(): string {
  const random = randomBytes(16);
  const characters = Array.from(random, (byte) => alphabet[byte & 31]);
  return characters
    .map((character, index) => (index > 0 && index % 4 === 0 ? `-${character}` : character))
    .join('');
}

export function normalizeJoinCode(code: string): string {
  return code.replace(/[\s-]/g, '').toUpperCase();
}

export function hashJoinCode(code: string): string {
  return createHash('sha256').update(normalizeJoinCode(code)).digest('hex');
}

export function isJoinCodeFormatValid(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{16}$/.test(normalizeJoinCode(code));
}
