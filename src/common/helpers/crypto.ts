import * as bcrypt from 'bcryptjs';
import * as md5 from 'md5';

const BCRYPT_ROUNDS = 10;

export const hashPassword = (plain: string): Promise<string> =>
  bcrypt.hash(plain, BCRYPT_ROUNDS);

export const isBcryptHash = (hash: string): boolean =>
  /^\$2[aby]\$\d{2}\$/.test(hash ?? '');

/** Formato antigo (md5 + APP_KEY), mantido só para migrar contas existentes no login. */
const legacyHash = (plain: string): string => md5(plain + process.env.APP_KEY);

export const verifyPassword = async (
  plain: string,
  hash: string,
): Promise<boolean> => {
  if (!hash) return false;
  if (isBcryptHash(hash)) return bcrypt.compare(plain, hash);
  return legacyHash(plain) === hash;
};
