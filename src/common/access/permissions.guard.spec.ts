import {
  Controller,
  Delete,
  ExecutionContext,
  ForbiddenException,
  Get,
  Patch,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Request } from 'express';
import { Repository } from 'typeorm';
import { Feature } from '../../modules/features/entities/feature.entity';
import { Profile } from '../../modules/profiles/entities/profile.entity';
import { User } from '../../modules/users/entities/user.entity';
import { OwnScope } from './own-scope.decorator';
import { PermissionsGuard } from './permissions.guard';

@Controller('products')
class ProductsTestController {
  @Get()
  find() {}

  @Patch(':id')
  update() {}

  @Delete(':id')
  remove() {}
}

@Controller('users')
class UsersTestController {
  @OwnScope()
  @Patch(':id')
  update() {}
}

@OwnScope()
@Controller('/address/')
class AddressTestController {
  @Get()
  find() {}
}

const feature = (overrides: Partial<Feature>) =>
  new Feature({
    is_active: true,
    method: 'GET',
    baseurl: 'products',
    route: '',
    ...overrides,
  });

const buildUser = (profile?: Partial<Profile>, overrides: Partial<User> = {}) =>
  Object.assign(
    new User({ id: 1, email: 'a@b.com' }),
    { is_active: true, is_deleted: false },
    profile && {
      profile: Object.assign(new Profile({ id: 1, name: 'x' }), {
        is_active: true,
        features: [],
        ...profile,
      }),
    },
    overrides,
  );

const contextFor = (
  controller: object,
  handler: object,
  request: Partial<Request>,
) =>
  ({
    getClass: () => controller,
    getHandler: () => handler,
    switchToHttp: () => ({ getRequest: () => request }),
  }) as unknown as ExecutionContext;

describe('PermissionsGuard', () => {
  let getOne: jest.Mock;
  let userRepository: { createQueryBuilder: jest.Mock };
  let guard: PermissionsGuard;

  const admin = {
    name: 'admin',
    features: [
      feature({ method: 'PATCH', route: ':id' }),
      feature({ method: 'PATCH', baseurl: 'users', route: ':id' }),
      feature({ method: 'GET', baseurl: 'address' }),
    ],
  };

  const run = async (
    controller: object,
    handler: object,
    user: User | null,
    tokenVersion = 0,
  ) => {
    getOne.mockResolvedValue(user);
    const request = {
      user: { id: 1, email: 'a@b.com', tokenVersion },
    } as Request;
    const allowed = await guard.canActivate(
      contextFor(controller, handler, request),
    );
    return { allowed, request };
  };

  beforeEach(() => {
    getOne = jest.fn();
    const query = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne,
    };
    userRepository = { createQueryBuilder: jest.fn(() => query) };
    guard = new PermissionsGuard(
      new Reflector(),
      userRepository as unknown as Repository<User>,
    );
  });

  it('rota pública (sem req.user) passa sem consultar o banco', async () => {
    const allowed = await guard.canActivate(
      contextFor(
        ProductsTestController,
        ProductsTestController.prototype.find,
        {},
      ),
    );

    expect(allowed).toBe(true);
    expect(userRepository.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('permite quando o perfil tem a feature ativa da rota (método + caminho)', async () => {
    const { allowed, request } = await run(
      ProductsTestController,
      ProductsTestController.prototype.update,
      buildUser(admin),
    );

    expect(allowed).toBe(true);
    expect(request.user).toMatchObject({ scope: 'all', profile: 'admin' });
  });

  it('403 quando o perfil não tem a feature (cliente editando produto)', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.update,
        buildUser({ name: 'cliente', features: [feature({})] }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('403 quando só o método bate (PATCH liberado não libera DELETE)', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.remove,
        buildUser(admin),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('403 com feature desativada', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.update,
        buildUser({
          features: [
            feature({ method: 'PATCH', route: ':id', is_active: false }),
          ],
        }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('403 com perfil desativado, mesmo tendo a feature', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.update,
        buildUser({ ...admin, is_active: false }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('403 para usuário sem perfil', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.update,
        buildUser(),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('401 quando a conta do token foi removida ou desativada', async () => {
    for (const user of [
      null,
      buildUser(admin, { is_deleted: true }),
      buildUser(admin, { is_active: false }),
    ])
      await expect(
        run(
          ProductsTestController,
          ProductsTestController.prototype.update,
          user,
        ),
      ).rejects.toThrow(UnauthorizedException);
  });

  describe('@OwnScope', () => {
    it('sem a feature: entra só nos próprios dados (scope own)', async () => {
      const { allowed, request } = await run(
        UsersTestController,
        UsersTestController.prototype.update,
        buildUser({ name: 'cliente' }),
      );

      expect(allowed).toBe(true);
      expect(request.user.scope).toBe('own');
    });

    it('com a feature: pode mexer nos dados de outros (scope all)', async () => {
      const { request } = await run(
        UsersTestController,
        UsersTestController.prototype.update,
        buildUser(admin),
      );

      expect(request.user.scope).toBe('all');
    });

    it('vale no controller inteiro e normaliza barras do caminho', async () => {
      const asAdmin = await run(
        AddressTestController,
        AddressTestController.prototype.find,
        buildUser(admin),
      );
      const asClient = await run(
        AddressTestController,
        AddressTestController.prototype.find,
        buildUser({ name: 'cliente' }),
      );

      expect(asAdmin.request.user.scope).toBe('all');
      expect(asClient.request.user.scope).toBe('own');
    });
  });

  it('401 TOKEN_REVOKED quando a versão do token ficou para trás', async () => {
    await expect(
      run(
        ProductsTestController,
        ProductsTestController.prototype.update,
        buildUser(admin, { token_version: 2 }),
        1,
      ),
    ).rejects.toMatchObject({
      response: { token: 'TOKEN_REVOKED' },
    });
  });

  it('token antigo sem versão vale enquanto a conta não trocou a senha', async () => {
    const { allowed } = await run(
      ProductsTestController,
      ProductsTestController.prototype.update,
      buildUser(admin, { token_version: 0 }),
      undefined,
    );

    expect(allowed).toBe(true);
  });
});
