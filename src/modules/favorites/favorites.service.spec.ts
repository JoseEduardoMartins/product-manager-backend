import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { QueryFailedError } from 'typeorm';
import { Product } from '../products/entities/product.entity';
import { Favorite } from './entities/favorite.entity';
import { FavoritesService } from './favorites.service';

const userId = 1;

const product = (data: Partial<Product> = {}) =>
  new Product({ id: 10, is_active: true, is_deleted: false, ...data });

describe('FavoritesService', () => {
  let service: FavoritesService;
  let favorites: {
    find: jest.Mock;
    findOne: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
  };
  let products: { findOne: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FavoritesService,
        {
          provide: getRepositoryToken(Favorite),
          useValue: {
            find: jest.fn().mockResolvedValue([]),
            findOne: jest.fn().mockResolvedValue(null),
            save: jest.fn((data) => Promise.resolve({ ...data, id: 5 })),
            delete: jest.fn().mockResolvedValue({ affected: 1 }),
          },
        },
        {
          provide: getRepositoryToken(Product),
          useValue: { findOne: jest.fn().mockResolvedValue(product()) },
        },
      ],
    }).compile();

    service = module.get(FavoritesService);
    favorites = module.get(getRepositoryToken(Favorite));
    products = module.get(getRepositoryToken(Product));
  });

  it('lista os favoritos do usuário com o produto, mais recentes primeiro', async () => {
    await service.find(userId);

    expect(favorites.find).toHaveBeenCalledWith({
      where: { user_id: userId },
      relations: { product: true },
      order: { id: 'DESC' },
    });
  });

  it('ids: só os produtos favoritados', async () => {
    favorites.find.mockResolvedValueOnce([
      new Favorite({ product_id: 3 }),
      new Favorite({ product_id: 9 }),
    ]);

    expect(await service.ids(userId)).toEqual([3, 9]);
    expect(favorites.find).toHaveBeenCalledWith(
      expect.objectContaining({
        select: ['product_id'],
        where: { user_id: userId },
      }),
    );
  });

  describe('add', () => {
    it('favorita um produto disponível', async () => {
      expect(await service.add(userId, 10)).toEqual({ id: 5 });
      expect(favorites.save).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: userId,
          product_id: 10,
          created_at: expect.any(Date),
        }),
      );
    });

    it('já favoritado: devolve o mesmo, sem duplicar', async () => {
      favorites.findOne.mockResolvedValueOnce(new Favorite({ id: 2 }));

      expect(await service.add(userId, 10)).toEqual({ id: 2 });
      expect(favorites.save).not.toHaveBeenCalled();
    });

    it('dois cliques ao mesmo tempo: a chave única segura e devolve o existente', async () => {
      favorites.save.mockRejectedValueOnce(
        Object.assign(new QueryFailedError('INSERT', [], new Error('dup')), {
          driverError: { code: 'ER_DUP_ENTRY' },
        }),
      );
      favorites.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(new Favorite({ id: 2 }));

      expect(await service.add(userId, 10)).toEqual({ id: 2 });
    });

    it.each([
      ['inexistente', null],
      ['inativo', product({ is_active: false })],
      ['removido', product({ is_deleted: true })],
    ])('produto %s: 400', async (_label, found) => {
      products.findOne.mockResolvedValueOnce(found);

      await expect(service.add(userId, 10)).rejects.toThrow(
        BadRequestException,
      );
      expect(favorites.save).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('tira só o favorito do próprio usuário', async () => {
      await service.remove(userId, 10);
      expect(favorites.delete).toHaveBeenCalledWith({
        user_id: userId,
        product_id: 10,
      });
    });

    it('não era favorito: null (404)', async () => {
      favorites.delete.mockResolvedValueOnce({ affected: 0 });
      expect(await service.remove(userId, 10)).toBeNull();
    });
  });
});
