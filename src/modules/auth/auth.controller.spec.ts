import {
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Request, Response } from 'express';
import * as md5 from 'md5';
import { AuthController } from './auth.controller';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { AddressService } from '../address/address.service';
import { hashPassword } from '../../common/helpers/crypto';
import { CLEARED_CODE, SecurityCodeService } from './security-code.service';
import {
  CLEARED_LOGIN_LOCK,
  LOGIN_LOCK_MS,
  MAX_LOGIN_ATTEMPTS,
} from './login-lock';

const buildUser = async (overrides: Partial<User> = {}): Promise<User> =>
  Object.assign(
    new User({
      id: 1,
      name: 'test-1',
      email: 'teste1@email.com',
      password: await hashPassword('senha-forte'),
      security_code: '123456',
    }),
    { is_active: true, is_verified: true, is_deleted: false },
    overrides,
  );

describe('AuthController', () => {
  let controller: AuthController;
  let usersService: jest.Mocked<UsersService>;
  let securityCodes: jest.Mocked<SecurityCodeService>;

  const request = { get: () => undefined } as unknown as Request;
  const response = {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    setHeader: jest.fn(),
  } as unknown as Response;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            findByEmailWithSecrets: jest.fn(),
            findOne: jest.fn(),
            create: jest.fn().mockResolvedValue({ id: 1 }),
            update: jest.fn().mockResolvedValue(undefined),
            registerFailedLogin: jest.fn().mockResolvedValue(false),
          },
        },
        {
          provide: SecurityCodeService,
          useValue: {
            issue: jest.fn().mockResolvedValue(undefined),
            verify: jest.fn().mockResolvedValue(true),
            canResend: jest.fn().mockReturnValue(true),
          },
        },
        {
          provide: AddressService,
          useValue: { create: jest.fn().mockResolvedValue({ id: 7 }) },
        },
        {
          provide: JwtService,
          useValue: { signAsync: jest.fn().mockResolvedValue('jwt-token') },
        },
      ],
    })
      // O limite por IP é testado com a API de verdade; aqui só a regra da conta.
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(AuthController);
    usersService = module.get(UsersService);
    securityCodes = module.get(SecurityCodeService);
  });

  describe('signIn', () => {
    it('autentica, grava o cookie e não devolve segredos', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());

      const result = await controller.signIn(request, response, {
        email: 'teste1@email.com',
        password: 'senha-forte',
      });

      expect(result.token).toBe('jwt-token');
      expect(result.user).not.toHaveProperty('password');
      expect(result.user).not.toHaveProperty('security_code');
      expect(response.cookie).toHaveBeenCalledWith(
        'token',
        'jwt-token',
        expect.objectContaining({ httpOnly: true }),
      );
      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('recusa senha errada e conta a tentativa', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());

      await expect(
        controller.signIn(request, response, {
          email: 'teste1@email.com',
          password: 'errada',
        }),
      ).rejects.toThrow(UnauthorizedException);

      const [[id, max, lockUntil]] =
        usersService.registerFailedLogin.mock.calls;
      expect(id).toBe(1);
      expect(max).toBe(MAX_LOGIN_ATTEMPTS);
      expect(lockUntil.getTime() - Date.now()).toBeGreaterThan(
        LOGIN_LOCK_MS - 5000,
      );
    });

    it('conta bloqueada: 429 sem nem conferir a senha', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({
          locked_until: new Date(Date.now() + 10 * 60 * 1000),
        }),
      );

      // Mesmo com a senha certa: durante o bloqueio não dá para testar senhas.
      await expect(
        controller.signIn(request, response, {
          email: 'teste1@email.com',
          password: 'senha-forte',
        }),
      ).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        response: {
          message: ['Too many failed login attempts, try again later'],
        },
      });
      expect(response.setHeader).toHaveBeenCalledWith(
        'Retry-After',
        expect.any(Number),
      );
      const [[, seconds]] = (response.setHeader as jest.Mock).mock.calls;
      expect(seconds).toBeGreaterThan(590);
      expect(seconds).toBeLessThanOrEqual(600);
      expect(usersService.registerFailedLogin).not.toHaveBeenCalled();
    });

    it('bloqueio vencido: entra e zera o contador', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({
          locked_until: new Date(Date.now() - 1000),
          failed_login_attempts: 0,
        }),
      );

      const result = await controller.signIn(request, response, {
        email: 'teste1@email.com',
        password: 'senha-forte',
      });

      expect(result.token).toBe('jwt-token');
      expect(usersService.update).toHaveBeenCalledWith(1, CLEARED_LOGIN_LOCK);
    });

    it('login certo depois de erros zera o contador', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({ failed_login_attempts: 3 }),
      );

      await controller.signIn(request, response, {
        email: 'teste1@email.com',
        password: 'senha-forte',
      });

      expect(usersService.update).toHaveBeenCalledWith(1, CLEARED_LOGIN_LOCK);
    });

    it('recusa e-mail inexistente', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(null);

      await expect(
        controller.signIn(request, response, {
          email: 'nao@existe.com',
          password: 'qualquer',
        }),
      ).rejects.toThrow(UnauthorizedException);
      expect(usersService.registerFailedLogin).not.toHaveBeenCalled();
    });

    it('recusa conta não verificada', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({ is_verified: false }),
      );

      await expect(
        controller.signIn(request, response, {
          email: 'teste1@email.com',
          password: 'senha-forte',
        }),
      ).rejects.toMatchObject({
        response: { message: ['User is not verified, check your email'] },
      });
    });

    it('migra hash md5 antigo para bcrypt no login', async () => {
      process.env.APP_KEY = 'chave';
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({ password: md5('senha-antiga' + 'chave') }),
      );

      await controller.signIn(request, response, {
        email: 'teste1@email.com',
        password: 'senha-antiga',
      });

      expect(usersService.update).toHaveBeenCalledWith(1, {
        password: 'senha-antiga',
      });
    });
  });

  describe('register', () => {
    it('cria o usuário e manda o código de boas-vindas', async () => {
      const result = await controller.register({
        name: 'novo',
        birthdate: new Date('2000-01-01'),
        phone: '48 9 9999 9999',
        tax_id: '000.000.000-00',
        email: 'novo@email.com',
        password: 'senha-forte',
      });

      expect(result).toEqual({ id: 1 });
      expect(usersService.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'novo@email.com' }),
      );
      expect(securityCodes.issue).toHaveBeenCalledWith(
        { id: 1, name: 'novo', email: 'novo@email.com' },
        'welcome',
      );
    });
  });

  describe('confirm', () => {
    const body = { email: 'teste1@email.com', security_code: '123456' };

    it('verifica a conta e invalida o código', async () => {
      const user = await buildUser({ is_verified: false });
      usersService.findByEmailWithSecrets.mockResolvedValue(user);

      await controller.confirm(body);

      expect(securityCodes.verify).toHaveBeenCalledWith(user, '123456');
      expect(usersService.update).toHaveBeenCalledWith(1, {
        is_verified: true,
        ...CLEARED_CODE,
      });
    });

    it('recusa código inválido, vencido ou esgotado', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());
      securityCodes.verify.mockResolvedValueOnce(false);

      await expect(controller.confirm(body)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('recusa e-mail inexistente', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(null);

      await expect(controller.confirm(body)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(securityCodes.verify).not.toHaveBeenCalled();
    });
  });

  describe('resendCode', () => {
    it('conta não confirmada recebe um código novo', async () => {
      const user = await buildUser({ is_verified: false });
      usersService.findByEmailWithSecrets.mockResolvedValue(user);

      await controller.resendCode({ email: 'teste1@email.com' });

      expect(securityCodes.issue).toHaveBeenCalledWith(user, 'confirm');
    });

    it.each([
      ['inexistente', null],
      ['já confirmada', { is_verified: true }],
      ['removida', { is_verified: false, is_deleted: true }],
    ])('conta %s: responde igual e não envia nada', async (_l, overrides) => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        overrides && (await buildUser(overrides)),
      );

      await expect(
        controller.resendCode({ email: 'teste1@email.com' }),
      ).resolves.toBeUndefined();
      expect(securityCodes.issue).not.toHaveBeenCalled();
    });

    it('dentro do intervalo entre envios: não envia', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({ is_verified: false }),
      );
      securityCodes.canResend.mockReturnValueOnce(false);

      await controller.resendCode({ email: 'teste1@email.com' });

      expect(securityCodes.issue).not.toHaveBeenCalled();
    });
  });

  describe('forgotPassword', () => {
    it('conta confirmada e ativa recebe o código de redefinição', async () => {
      const user = await buildUser();
      usersService.findByEmailWithSecrets.mockResolvedValue(user);

      await controller.forgotPassword({ email: 'teste1@email.com' });

      expect(securityCodes.issue).toHaveBeenCalledWith(user, 'reset');
    });

    it.each([
      ['inexistente', null],
      ['não confirmada', { is_verified: false }],
      ['inativa', { is_active: false }],
      ['removida', { is_deleted: true }],
    ])('conta %s: responde igual e não envia nada', async (_l, overrides) => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        overrides && (await buildUser(overrides)),
      );

      await expect(
        controller.forgotPassword({ email: 'teste1@email.com' }),
      ).resolves.toBeUndefined();
      expect(securityCodes.issue).not.toHaveBeenCalled();
    });

    it('dentro do intervalo entre envios: não envia', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());
      securityCodes.canResend.mockReturnValueOnce(false);

      await controller.forgotPassword({ email: 'teste1@email.com' });

      expect(securityCodes.issue).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const body = {
      email: 'teste1@email.com',
      security_code: '123456',
      password: 'nova-senha-forte',
    };

    it('troca a senha e invalida o código', async () => {
      const user = await buildUser();
      usersService.findByEmailWithSecrets.mockResolvedValue(user);

      await controller.resetPassword(body);

      expect(securityCodes.verify).toHaveBeenCalledWith(user, '123456');
      // Senha nova também desbloqueia a conta.
      expect(usersService.update).toHaveBeenCalledWith(1, {
        password: 'nova-senha-forte',
        ...CLEARED_CODE,
        ...CLEARED_LOGIN_LOCK,
      });
    });

    it('código inválido: 401 sem trocar a senha', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());
      securityCodes.verify.mockResolvedValueOnce(false);

      await expect(controller.resetPassword(body)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(usersService.update).not.toHaveBeenCalled();
    });

    it.each([
      ['inexistente', null],
      ['não confirmada (código do cadastro não serve)', { is_verified: false }],
      ['inativa', { is_active: false }],
      ['removida', { is_deleted: true }],
    ])('conta %s: 401 sem conferir o código', async (_l, overrides) => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        overrides && (await buildUser(overrides)),
      );

      await expect(controller.resetPassword(body)).rejects.toThrow(
        UnauthorizedException,
      );
      expect(securityCodes.verify).not.toHaveBeenCalled();
    });
  });

  describe('me', () => {
    it('devolve o usuário do token', async () => {
      usersService.findOne.mockResolvedValue(await buildUser());

      const result = await controller.me({
        user: { id: 1, email: 'teste1@email.com' },
      } as Request);

      expect(result).toMatchObject({ id: 1, email: 'teste1@email.com' });
      expect(result).not.toHaveProperty('password');
    });

    it('404 se o usuário foi removido', async () => {
      usersService.findOne.mockResolvedValue(
        await buildUser({ is_deleted: true }),
      );

      await expect(
        controller.me({ user: { id: 1, email: 'x' } } as Request),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
