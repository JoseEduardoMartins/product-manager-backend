/** Senhas erradas seguidas até a conta ser bloqueada. */
export const MAX_LOGIN_ATTEMPTS = 5;
/** Quanto tempo a conta fica bloqueada para login. */
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export const ACCOUNT_LOCKED = 'Too many failed login attempts, try again later';

/** Zera o contador e tira o bloqueio (login certo ou senha redefinida). */
export const CLEARED_LOGIN_LOCK = {
  failed_login_attempts: 0,
  locked_until: null,
};

/** Segundos que faltam para o bloqueio acabar (0 se não está bloqueada). */
export const lockSecondsLeft = (
  lockedUntil: Date | null | undefined,
  now = new Date(),
): number =>
  lockedUntil
    ? Math.max(
        0,
        Math.ceil((new Date(lockedUntil).getTime() - now.getTime()) / 1000),
      )
    : 0;
