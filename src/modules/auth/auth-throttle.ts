import { Throttle, ThrottlerModule } from '@nestjs/throttler';

const MINUTE = 60 * 1000;

export const TOO_MANY_REQUESTS = 'Too many requests, try again later';

/**
 * Limite por IP nas rotas de conta (a contagem é por rota). Fica na memória do
 * processo: com mais de uma instância da API, cada uma conta a sua parte.
 */
export const AuthThrottlerModule = ThrottlerModule.forRoot({
  throttlers: [{ name: 'default', ttl: MINUTE, limit: 20 }],
  errorMessage: TOO_MANY_REQUESTS,
});

/** Por IP e por minuto, em cada rota. */
export const AUTH_LIMITS = {
  login: 10,
  register: 5,
  /** Confirmação e redefinição: além disso, cada código aceita 5 tentativas. */
  code: 10,
  /** Reenvio e esqueci a senha: além disso, 60 s entre envios por e-mail. */
  send: 5,
} as const;

export const AuthThrottle = (limit: number) =>
  Throttle({ default: { limit, ttl: MINUTE } });
