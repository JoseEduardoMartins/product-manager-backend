import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateResponse } from '../../common/interfaces/repository-response';

const findResponse = [
  new User({
    id: 1,
    name: 'test-1',
    birthdate: new Date('2000-03-30'),
    phone: '48 9 9999 9999',
    tax_id: '999.999.999-99',
    email: 'teste1@email.com',
    password: 'teste1',
    security_code: '123456',
    address_id: 1,
  }),
  new User({
    id: 2,
    name: 'test-2',
    birthdate: new Date('2000-03-30'),
    phone: '48 9 9999 9999',
    tax_id: '999.999.999-99',
    email: 'teste2@email.com',
    password: 'teste2',
    security_code: '123456',
    address_id: 2,
  }),
  new User({
    id: 3,
    name: 'test-3',
    birthdate: new Date('2000-03-30'),
    phone: '48 9 9999 9999',
    tax_id: '999.999.999-99',
    email: 'teste3@email.com',
    password: 'teste3',
    security_code: '123456',
    address_id: 3,
  }),
];

const findOneResponse = new User({
  id: 1,
  name: 'test-1',
  birthdate: new Date('2000-03-30'),
  phone: '48 9 9999 9999',
  tax_id: '999.999.999-99',
  email: 'teste1@email.com',
  password: 'teste1',
  security_code: '123456',
  address_id: 4,
});

const createdResponse = { id: 1 };

/** Como o PermissionsGuard deixa o request: cliente (só a própria conta) e admin. */
const ownRequest = {
  user: { id: 1, email: 'teste1@email.com', scope: 'own' },
} as Request;
const adminRequest = {
  user: { id: 9, email: 'admin@email.com', scope: 'all' },
} as Request;

const updateResponse = new UpdateResponse({
  generatedMaps: [],
  raw: [],
  affected: 1,
});

describe('UsersController', () => {
  let usersController: UsersController;
  let usersService: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        {
          provide: UsersService,
          useValue: {
            find: jest.fn().mockResolvedValue(findResponse),
            findOne: jest.fn().mockResolvedValue(findOneResponse),
            create: jest.fn().mockResolvedValue(createdResponse),
            update: jest.fn().mockResolvedValue(updateResponse),
            remove: jest.fn().mockResolvedValue(updateResponse),
          },
        },
      ],
    }).compile();

    usersController = module.get<UsersController>(UsersController);
    usersService = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(usersController).toBeDefined();
    expect(usersService).toBeDefined();
  });

  describe('find', () => {
    it('should return a user list entity successfully', async () => {
      const result = await usersController.find();

      expect(result).toEqual(findResponse);
      expect(typeof result).toEqual('object');
      expect(usersService.find).toHaveBeenCalledTimes(1);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'find').mockRejectedValueOnce(new Error());
      expect(usersController.find()).rejects.toThrowError();
    });
  });

  describe('findOne', () => {
    it('should return a user entity successfully', async () => {
      const id = 1;
      const result = await usersController.findOne(id, ownRequest);

      expect(result).toEqual(findOneResponse);
      expect(typeof result).toEqual('object');
      expect(usersService.findOne).toHaveBeenCalledTimes(1);
      expect(usersService.findOne).toHaveBeenCalledWith(id);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'findOne').mockRejectedValueOnce(new Error());
      expect(usersController.findOne(1, ownRequest)).rejects.toThrowError();
    });

    it('cliente não lê a conta de outro usuário', async () => {
      await expect(usersController.findOne(2, ownRequest)).rejects.toThrow(
        ForbiddenException,
      );
      expect(usersService.findOne).not.toHaveBeenCalled();
    });

    it('admin lê a conta de outro usuário', async () => {
      await usersController.findOne(2, adminRequest);
      expect(usersService.findOne).toHaveBeenCalledWith(2);
    });
  });

  describe('create', () => {
    const body: CreateUserDto = {
      name: 'test-1',
      birthdate: new Date('2000-03-30'),
      phone: '48 9 9999 9999',
      tax_id: '999.999.999-99',
      email: 'teste1@email.com',
      password: 'teste1',
      security_code: '123456',
      address_id: 1,
    };

    it('should create a new user entity successfuly', async () => {
      const result = await usersController.create(body);

      expect(result).toEqual(createdResponse);
      expect(usersService.create).toHaveBeenCalledTimes(1);
      expect(usersService.create).toHaveBeenCalledWith(body);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'create').mockRejectedValueOnce(new Error());
      expect(usersController.create(body)).rejects.toThrowError();
    });
  });

  describe('update', () => {
    const id = 1;

    const body: UpdateUserDto = {
      name: 'test-1',
      birthdate: new Date('2000-03-30'),
      phone: '48 9 9999 9999',
      tax_id: '999.999.999-99',
      email: 'teste1@email.com',
      address_id: 1,
    };

    const request = ownRequest;

    it('a própria senha não muda por aqui (precisa da senha atual)', async () => {
      await expect(
        usersController.update(id, { password: 'nova-senha-1' }, request),
      ).rejects.toThrow(BadRequestException);
      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('admin pode definir a senha de outro usuário', async () => {
      await usersController.update(
        2,
        { password: 'nova-senha-1' },
        adminRequest,
      );
      expect(usersService.update).toHaveBeenCalledWith(2, {
        password: 'nova-senha-1',
      });
    });

    it('should update a user entity successfuly', async () => {
      const result = await usersController.update(id, body, request);

      expect(result).toBeUndefined();
      expect(usersService.update).toHaveBeenCalledTimes(1);
      expect(usersService.update).toHaveBeenCalledWith(id, body);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'update').mockRejectedValueOnce(new Error());
      expect(usersController.update(id, body, request)).rejects.toThrowError();
    });

    it('should forbid updating another user', async () => {
      await expect(usersController.update(2, body, request)).rejects.toThrow(
        ForbiddenException,
      );
      expect(usersService.update).not.toHaveBeenCalled();
    });

    it('admin altera outro usuário, inclusive o perfil', async () => {
      await usersController.update(2, { profile_id: 1 }, adminRequest);
      expect(usersService.update).toHaveBeenCalledWith(2, { profile_id: 1 });
    });

    it('cliente não troca o próprio perfil', async () => {
      await expect(
        usersController.update(id, { profile_id: 1 }, request),
      ).rejects.toThrow(ForbiddenException);
      expect(usersService.update).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    const id = 1;
    const request = ownRequest;

    it('should remove a user entity successfuly', async () => {
      const result = await usersController.remove(id, request);

      expect(result).toBeUndefined();
      expect(usersService.remove).toHaveBeenCalledTimes(1);
      expect(usersService.remove).toHaveBeenCalledWith(id);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'remove').mockRejectedValueOnce(new Error());
      expect(usersController.remove(id, request)).rejects.toThrowError();
    });

    it('cliente não remove outro usuário', async () => {
      await expect(usersController.remove(2, request)).rejects.toThrow(
        ForbiddenException,
      );
      expect(usersService.remove).not.toHaveBeenCalled();
    });

    it('admin remove outro usuário', async () => {
      await usersController.remove(2, adminRequest);
      expect(usersService.remove).toHaveBeenCalledWith(2);
    });
  });
});
