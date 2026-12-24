import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { OWN_SCOPE_KEY } from '../../common/access/own-scope.decorator';
import { FavoritesController } from './favorites.controller';
import { FavoritesService } from './favorites.service';

const request = { user: { id: 7, email: 'a@b.com' } } as Request;

describe('FavoritesController', () => {
  let controller: FavoritesController;
  let service: jest.Mocked<FavoritesService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FavoritesController],
      providers: [
        {
          provide: FavoritesService,
          useValue: {
            find: jest.fn().mockResolvedValue([]),
            ids: jest.fn().mockResolvedValue([3]),
            add: jest.fn().mockResolvedValue({ id: 1 }),
            remove: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    controller = module.get(FavoritesController);
    service = module.get(FavoritesService);
  });

  it('usa sempre o usuário do token', async () => {
    await controller.find(request);
    expect(await controller.ids(request)).toEqual({ product_ids: [3] });
    await controller.add({ product_id: 3 }, request);
    await controller.remove(3, request);

    expect(service.find).toHaveBeenCalledWith(7);
    expect(service.ids).toHaveBeenCalledWith(7);
    expect(service.add).toHaveBeenCalledWith(7, 3);
    expect(service.remove).toHaveBeenCalledWith(7, 3);
  });

  it('tirar o que não é favorito: 404', async () => {
    service.remove.mockResolvedValueOnce(null);
    await expect(controller.remove(3, request)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('qualquer perfil logado usa o próprio (@OwnScope no controller)', () => {
    expect(Reflect.getMetadata(OWN_SCOPE_KEY, FavoritesController)).toBe(true);
  });
});
