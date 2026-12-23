import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { Request, Response } from 'express';
import * as md5 from 'md5';
import { AuthController } from './auth.controller';
import { UsersService } from '../users/users.service';
import { User } from '../users/entities/user.entity';
import { MailService } from '../mail/mail.service';
import { AddressService } from '../address/address.service';
import { hashPassword } from '../../common/helpers/crypto';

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
  let mailService: jest.Mocked<MailService>;

  const request = { get: () => undefined } as unknown as Request;
  const response = {
    cookie: jest.fn(),
    clearCookie: jest.fn(),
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
          },
        },
        {
          provide: MailService,
          useValue: { sendMail: jest.fn().mockResolvedValue(undefined) },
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
    }).compile();

    controller = module.get(AuthController);
    usersService = module.get(UsersService);
    mailService = module.get(MailService);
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

    it('recusa senha errada', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());

      await expect(
        controller.signIn(request, response, {
          email: 'teste1@email.com',
          password: 'errada',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('recusa e-mail inexistente', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(null);

      await expect(
        controller.signIn(request, response, {
          email: 'nao@existe.com',
          password: 'qualquer',
        }),
      ).rejects.toThrow(UnauthorizedException);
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
    it('cria o usuário mesmo se o e-mail falhar', async () => {
      mailService.sendMail.mockRejectedValueOnce(new Error('smtp down'));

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
        expect.objectContaining({
          email: 'novo@email.com',
          security_code: expect.stringMatching(/^\d{6}$/),
        }),
      );
    });
  });

  describe('confirm', () => {
    it('verifica a conta e invalida o código', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(await buildUser());

      await controller.confirm({
        email: 'teste1@email.com',
        security_code: '123456',
      });

      expect(usersService.update).toHaveBeenCalledWith(1, {
        is_verified: true,
        security_code: null,
      });
    });

    it('recusa código errado ou já usado', async () => {
      usersService.findByEmailWithSecrets.mockResolvedValue(
        await buildUser({ security_code: null }),
      );

      await expect(
        controller.confirm({
          email: 'teste1@email.com',
          security_code: '123456',
        }),
      ).rejects.toThrow(UnauthorizedException);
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
