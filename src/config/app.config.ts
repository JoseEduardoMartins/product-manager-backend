import { registerAs } from '@nestjs/config';

/** "1" → 1, "true" → true, "loopback" → "loopback", vazio → desligado. */
const parseTrustProxy = (value?: string): boolean | number | string => {
  if (!value || value === 'false') return false;
  if (value === 'true') return true;
  return /^\d+$/.test(value) ? Number(value) : value;
};

export default registerAs('app', () => ({
  port: Number(process.env.APP_PORT) || 3000,
  key: process.env.APP_KEY || '123456789',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
  jwtSecret: process.env.JWT_SECRET || process.env.APP_KEY || 'change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
  /** Valor do `trust proxy` do Express (ex.: 1 atrás de um proxy/load balancer). */
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
}));
