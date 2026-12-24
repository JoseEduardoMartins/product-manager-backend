import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { Profile } from '../profiles/entities/profile.entity';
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

const createResponse = new User({
  id: 1,
  name: 'test-1',
  birthdate: new Date('2000-03-30'),
  phone: '48 9 9999 9999',
  tax_id: '999.999.999-99',
  email: 'teste1@email.com',
  password: 'teste1',
  security_code: '123456',
  address_id: 5,
});

const saveResponse = new User({
  id: 1,
  name: 'test-1',
  birthdate: new Date('2000-03-30'),
  phone: '48 9 9999 9999',
  tax_id: '999.999.999-99',
  email: 'teste1@email.com',
  password: 'teste1',
  security_code: '123456',
  address_id: 6,
});

const createdResponse = { id: 1 };

const updateResponse = new UpdateResponse({
  generatedMaps: [],
  raw: [],
  affected: 1,
});

describe('UsersService', () => {
  let usersService: UsersService;
  let usersRepository: Repository<User>;
  let profileRepository: { findOne: jest.Mock };

  let queryBuilder: Record<string, jest.Mock>;

  beforeEach(async () => {
    queryBuilder = {
      update: jest.fn().mockReturnThis(),
      set: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({ affected: 1 }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            find: jest.fn().mockResolvedValue(findResponse),
            findOne: jest.fn().mockResolvedValue(findOneResponse),
            create: jest.fn().mockResolvedValue(createResponse),
            save: jest.fn().mockResolvedValue(saveResponse),
            update: jest.fn().mockResolvedValue(updateResponse),
            createQueryBuilder: jest.fn(() => queryBuilder),
          },
        },
        {
          provide: getRepositoryToken(Profile),
          useValue: { findOne: jest.fn().mockResolvedValue({ id: 2 }) },
        },
      ],
    }).compile();

    usersService = module.get<UsersService>(UsersService);
    usersRepository = module.get<Repository<User>>(getRepositoryToken(User));
    profileRepository = module.get(getRepositoryToken(Profile));
  });

  it('should be defined', () => {
    expect(usersService).toBeDefined();
    expect(usersRepository).toBeDefined();
  });

  describe('find', () => {
    it('should return a user entity list successfully', async () => {
      const result = await usersService.find();

      expect(result).toEqual(findResponse);
      expect(typeof result).toEqual('object');
      expect(usersRepository.find).toHaveBeenCalledTimes(1);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersRepository, 'find').mockRejectedValueOnce(new Error());
      expect(usersService.find()).rejects.toThrowError();
    });
  });

  describe('findOne', () => {
    it('should return a user entity successfully', async () => {
      const id = 1;
      const result = await usersService.findOne(id);

      expect(result).toEqual(findOneResponse);
      expect(typeof result).toEqual('object');
      expect(usersRepository.findOne).toHaveBeenCalledTimes(1);
      expect(usersRepository.findOne).toHaveBeenCalledWith({
        where: { id },
        relations: { profile: true },
      });
    });

    it('should throw an exception', () => {
      jest.spyOn(usersService, 'findOne').mockRejectedValueOnce(new Error());
      expect(usersService.findOne(1)).rejects.toThrowError();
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
      const result = await usersService.create(body);

      expect(result).toEqual(createdResponse);
      expect(usersRepository.create).toHaveBeenCalledTimes(1);
      expect(usersRepository.save).toHaveBeenCalledTimes(1);
    });

    it('sem profile_id nasce com o perfil "cliente"', async () => {
      await usersService.create(body);

      expect(profileRepository.findOne).toHaveBeenCalledWith({
        select: ['id'],
        where: { name: 'cliente' },
      });
      expect(usersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ profile_id: 2 }),
      );
    });

    it('respeita o profile_id informado (admin criando usuário)', async () => {
      await usersService.create({ ...body, profile_id: 1 });

      expect(profileRepository.findOne).not.toHaveBeenCalled();
      expect(usersRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({ profile_id: 1 }),
      );
    });

    it('should throw an exception', () => {
      jest.spyOn(usersRepository, 'save').mockRejectedValueOnce(new Error());
      expect(usersService.create(body)).rejects.toThrowError();
    });
  });

  describe('update', () => {
    const id = 1;

    // Por padrão ninguém mais usa o telefone/CPF/e-mail do corpo.
    beforeEach(() => {
      jest.spyOn(usersRepository, 'findOne').mockResolvedValue(null);
    });

    it('telefone/CPF/e-mail do próprio usuário não é conflito', async () => {
      await usersService.update(id, { phone: '48 9 9999 9999' });

      expect(usersRepository.findOne).toHaveBeenCalledWith({
        select: ['id'],
        where: { phone: '48 9 9999 9999', id: Not(id) },
      });
      expect(usersRepository.update).toHaveBeenCalledTimes(1);
    });

    it('valor de outra conta: 400 e não salva', async () => {
      jest
        .spyOn(usersRepository, 'findOne')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(new User({ id: 2 }));

      await expect(
        usersService.update(id, {
          phone: '48 9 9999 9999',
          tax_id: '999.999.999-99',
        }),
      ).rejects.toMatchObject({
        response: { message: ['999.999.999-99 já está em uso.'] },
      });
      expect(usersRepository.update).not.toHaveBeenCalled();
    });

    const body: UpdateUserDto = {
      name: 'test-1',
      birthdate: new Date('2000-03-30'),
      phone: '48 9 9999 9999',
      tax_id: '999.999.999-99',
      email: 'teste1@email.com',
      password: 'teste1',
      address_id: 1,
    };

    it('should update a user entity successfuly', async () => {
      const result = await usersService.update(id, body);

      expect(result).toBeUndefined();
      expect(usersRepository.update).toHaveBeenCalledTimes(1);
    });

    it('should throw an exception', () => {
      jest.spyOn(usersRepository, 'update').mockRejectedValueOnce(new Error());
      expect(usersService.update(id, body)).rejects.toThrowError();
    });

    it('senha nova sobe a versão das sessões (derruba os tokens)', async () => {
      await usersService.update(id, { password: 'nova-senha-1' });

      const data = (usersRepository.update as jest.Mock).mock.calls[0][1];
      expect(typeof data.token_version).toBe('function');
      expect(data.token_version()).toBe('token_version + 1');
      expect(data.password).not.toBe('nova-senha-1');
    });

    it('rehash da mesma senha (keepSessions) não derruba', async () => {
      await usersService.update(
        id,
        { password: 'nova-senha-1' },
        { keepSessions: true },
      );

      const data = (usersRepository.update as jest.Mock).mock.calls[0][1];
      expect(data).not.toHaveProperty('token_version');
    });

    it('sem senha no corpo, as sessões ficam', async () => {
      await usersService.update(id, { name: 'outro' });

      const data = (usersRepository.update as jest.Mock).mock.calls[0][1];
      expect(data).not.toHaveProperty('token_version');
    });
  });

  describe('remove', () => {
    it('should remove a user entity successfuly', async () => {
      const id = 1;

      const result = await usersService.remove(id);

      expect(result).toBeUndefined();
      expect(usersRepository.update).toHaveBeenCalledTimes(1);
    });

    it('should throw an exception', () => {
      const id = 1;

      jest.spyOn(usersRepository, 'update').mockRejectedValueOnce(new Error());
      expect(usersService.remove(id)).rejects.toThrowError();
    });
  });

  describe('consumeCodeAttempt', () => {
    it('gasta uma tentativa enquanto houver saldo', async () => {
      expect(await usersService.consumeCodeAttempt(1, 5)).toBe(true);
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'security_code_attempts < :max',
        { max: 5 },
      );
    });

    it('sem saldo: false', async () => {
      queryBuilder.execute.mockResolvedValueOnce({ affected: 0 });
      expect(await usersService.consumeCodeAttempt(1, 5)).toBe(false);
    });
  });

  describe('registerFailedLogin', () => {
    const until = new Date('2026-12-22T12:15:00Z');

    it('soma a tentativa e só bloqueia ao chegar no limite', async () => {
      queryBuilder.execute
        .mockResolvedValueOnce({ affected: 1 })
        .mockResolvedValueOnce({ affected: 0 });

      expect(await usersService.registerFailedLogin(1, 5, until)).toBe(false);
      expect(queryBuilder.set).toHaveBeenNthCalledWith(1, {
        failed_login_attempts: expect.any(Function),
      });
      expect(queryBuilder.set).toHaveBeenNthCalledWith(2, {
        failed_login_attempts: 0,
        locked_until: until,
      });
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'failed_login_attempts >= :max',
        { max: 5 },
      );
    });

    it('chegou no limite: bloqueia e zera o contador', async () => {
      queryBuilder.execute
        .mockResolvedValueOnce({ affected: 1 })
        .mockResolvedValueOnce({ affected: 1 });

      expect(await usersService.registerFailedLogin(1, 5, until)).toBe(true);
    });
  });
});
