import { registerAs } from '@nestjs/config';

export default registerAs('app', () => ({
  port: Number(process.env.APP_PORT) || 3000,
  key: process.env.APP_KEY || '123456789',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3001',
  jwtSecret: process.env.JWT_SECRET || process.env.APP_KEY || 'change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1h',
}));
