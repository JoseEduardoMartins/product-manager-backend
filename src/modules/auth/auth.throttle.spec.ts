import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AddressService } from '../address/address.service';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import {
  AUTH_LIMITS,
  AuthThrottlerModule,
  TOO_MANY_REQUESTS,
} from './auth-throttle';
import { SecurityCodeService } from './security-code.service';

/** Limite por IP com o guard de verdade, por HTTP. */
describe('AuthController — limite por IP', () => {
  let app: INestApplication;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      imports: [AuthThrottlerModule],
      controllers: [AuthController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            findByEmailWithSecrets: jest.fn().mockResolvedValue(null),
          },
        },
        { provide: AddressService, useValue: {} },
        { provide: JwtService, useValue: {} },
        { provide: SecurityCodeService, useValue: {} },
      ],
    }).compile();

    app = module.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const login = () =>
    request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'a@b.com', password: 'x' });

  it(`login: ${AUTH_LIMITS.login} por minuto, depois 429`, async () => {
    for (let i = 0; i < AUTH_LIMITS.login; i++)
      expect((await login()).status).toBe(401);

    const blocked = await login();
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe(TOO_MANY_REQUESTS);
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('cada rota tem a sua conta', async () => {
    for (let i = 0; i <= AUTH_LIMITS.login; i++) await login();

    const forgot = await request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({ email: 'a@b.com' });
    expect(forgot.status).toBe(204);
  });

  it(`esqueci a senha: ${AUTH_LIMITS.send} por minuto`, async () => {
    const forgot = () =>
      request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: 'a@b.com' });

    for (let i = 0; i < AUTH_LIMITS.send; i++)
      expect((await forgot()).status).toBe(204);
    expect((await forgot()).status).toBe(429);
  });
});
