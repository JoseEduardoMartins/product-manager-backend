import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { OWN_SCOPE_KEY } from '../../common/access/own-scope.decorator';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';

const request = { user: { id: 7, email: 'a@b.com' } } as Request;

describe('CartController', () => {
  let cartController: CartController;
  let cartService: jest.Mocked<CartService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CartController],
      providers: [
        {
          provide: CartService,
          useValue: {
            find: jest.fn().mockResolvedValue({ items: [], total: 0 }),
            add: jest.fn().mockResolvedValue({ id: 1 }),
            update: jest.fn().mockResolvedValue(undefined),
            remove: jest.fn().mockResolvedValue(undefined),
            clear: jest.fn().mockResolvedValue(undefined),
            count: jest.fn().mockResolvedValue(3),
          },
        },
      ],
    }).compile();

    cartController = module.get<CartController>(CartController);
    cartService = module.get(CartService);
  });

  it('usa sempre o usuário do token', async () => {
    await cartController.find(request);
    await cartController.add({ product_id: 3, quantity: 2 }, request);
    await cartController.update(1, { quantity: 5 }, request);
    await cartController.remove(1, request);
    await cartController.clear(request);

    expect(cartService.find).toHaveBeenCalledWith(7);
    expect(cartService.add).toHaveBeenCalledWith(7, {
      product_id: 3,
      quantity: 2,
    });
    expect(cartService.update).toHaveBeenCalledWith(7, 1, { quantity: 5 });
    expect(cartService.remove).toHaveBeenCalledWith(7, 1);
    expect(cartService.clear).toHaveBeenCalledWith(7);
  });

  it('404 quando o item não existe ou é de outro usuário', async () => {
    cartService.update.mockResolvedValueOnce(null);
    cartService.remove.mockResolvedValueOnce(null);

    await expect(
      cartController.update(1, { quantity: 5 }, request),
    ).rejects.toThrow(NotFoundException);
    await expect(cartController.remove(1, request)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('qualquer perfil logado usa o próprio (@OwnScope no controller)', () => {
    expect(Reflect.getMetadata(OWN_SCOPE_KEY, CartController)).toBe(true);
  });

  it('quantidade de itens do carrinho do usuário do token', async () => {
    expect(await cartController.count(request)).toEqual({ count: 3 });
    expect(cartService.count).toHaveBeenCalledWith(7);
  });
});
