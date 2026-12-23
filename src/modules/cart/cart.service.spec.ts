import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Product } from '../products/entities/product.entity';
import { CartService, cartTotal } from './cart.service';
import { CartItem } from './entities/cart-item.entity';
import { DeleteResponse } from '../../common/interfaces/repository-response';

const userId = 1;

const product = new Product({
  id: 10,
  name: 'Tênis',
  price: 199.9,
  is_active: true,
  is_deleted: false,
});

const cartItems = [
  new CartItem({
    id: 1,
    user_id: userId,
    product_id: 10,
    quantity: 3,
    unit_price: 0.1,
  }),
  new CartItem({
    id: 2,
    user_id: userId,
    product_id: 11,
    quantity: 1,
    unit_price: 0.2,
  }),
];

describe('CartService', () => {
  let cartService: CartService;
  let cartItemRepository: {
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    update: jest.Mock;
    delete: jest.Mock;
    sum: jest.Mock;
  };
  let productRepository: { findOne: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CartService,
        {
          provide: getRepositoryToken(CartItem),
          useValue: {
            find: jest.fn().mockResolvedValue(cartItems),
            findOne: jest.fn().mockResolvedValue(null),
            create: jest.fn((data) => new CartItem(data)),
            save: jest.fn().mockResolvedValue(new CartItem({ id: 5 })),
            update: jest.fn().mockResolvedValue({ affected: 1 }),
            sum: jest.fn().mockResolvedValue(4),
            delete: jest
              .fn()
              .mockResolvedValue(new DeleteResponse({ raw: [], affected: 1 })),
          },
        },
        {
          provide: getRepositoryToken(Product),
          useValue: { findOne: jest.fn().mockResolvedValue(product) },
        },
      ],
    }).compile();

    cartService = module.get<CartService>(CartService);
    cartItemRepository = module.get(getRepositoryToken(CartItem));
    productRepository = module.get(getRepositoryToken(Product));
  });

  it('should be defined', () => {
    expect(cartService).toBeDefined();
  });

  describe('cartTotal', () => {
    it('soma em centavos, sem erro de ponto flutuante', () => {
      expect(cartTotal(cartItems)).toBe(0.5);
      expect(cartTotal([])).toBe(0);
    });
  });

  describe('find', () => {
    it('lista só os itens do usuário, com produto e total', async () => {
      const result = await cartService.find(userId);

      expect(result).toEqual({ items: cartItems, total: 0.5 });
      expect(cartItemRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: userId },
          relations: { product: true },
        }),
      );
    });
  });

  describe('add', () => {
    it('cria o item com o preço atual do produto', async () => {
      const result = await cartService.add(userId, {
        product_id: 10,
        quantity: 2,
      });

      expect(result).toEqual({ id: 5 });
      expect(cartItemRepository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          user_id: userId,
          product_id: 10,
          quantity: 2,
          unit_price: 199.9,
        }),
      );
    });

    it('soma a quantidade se o produto já está no carrinho', async () => {
      cartItemRepository.findOne.mockResolvedValueOnce(
        new CartItem({ id: 1, user_id: userId, product_id: 10, quantity: 3 }),
      );

      const result = await cartService.add(userId, {
        product_id: 10,
        quantity: 2,
      });

      expect(result).toEqual({ id: 1 });
      expect(cartItemRepository.save).not.toHaveBeenCalled();
      expect(cartItemRepository.update).toHaveBeenCalledWith(
        { id: 1, user_id: userId },
        expect.objectContaining({ quantity: 5, unit_price: 199.9 }),
      );
    });

    it('recusa passar do máximo por produto', async () => {
      cartItemRepository.findOne.mockResolvedValueOnce(
        new CartItem({ id: 1, user_id: userId, product_id: 10, quantity: 98 }),
      );

      await expect(
        cartService.add(userId, { product_id: 10, quantity: 2 }),
      ).rejects.toThrow(BadRequestException);
      expect(cartItemRepository.update).not.toHaveBeenCalled();
    });

    it.each([
      ['inexistente', null],
      ['inativo', new Product({ ...product, is_active: false })],
      ['removido', new Product({ ...product, is_deleted: true })],
    ])('recusa produto %s', async (_label, found) => {
      productRepository.findOne.mockResolvedValueOnce(found);

      await expect(
        cartService.add(userId, { product_id: 10, quantity: 1 }),
      ).rejects.toThrow(BadRequestException);
      expect(cartItemRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('altera a quantidade do item do próprio usuário', async () => {
      cartItemRepository.findOne.mockResolvedValueOnce(cartItems[0]);

      const result = await cartService.update(userId, 1, { quantity: 4 });

      expect(result).toBeUndefined();
      expect(cartItemRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1, user_id: userId },
      });
      expect(cartItemRepository.update).toHaveBeenCalledWith(
        { id: 1, user_id: userId },
        expect.objectContaining({ quantity: 4, unit_price: 199.9 }),
      );
    });

    it('null quando o item não é do usuário', async () => {
      const result = await cartService.update(2, 1, { quantity: 4 });

      expect(result).toBeNull();
      expect(cartItemRepository.update).not.toHaveBeenCalled();
    });

    it('recusa se o produto ficou indisponível', async () => {
      cartItemRepository.findOne.mockResolvedValueOnce(cartItems[0]);
      productRepository.findOne.mockResolvedValueOnce(
        new Product({ ...product, is_active: false }),
      );

      await expect(
        cartService.update(userId, 1, { quantity: 4 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('apaga escopado ao usuário', async () => {
      const result = await cartService.remove(userId, 1);

      expect(result).toBeUndefined();
      expect(cartItemRepository.delete).toHaveBeenCalledWith({
        id: 1,
        user_id: userId,
      });
    });

    it('null quando nada foi apagado', async () => {
      cartItemRepository.delete.mockResolvedValueOnce({ affected: 0 });

      expect(await cartService.remove(userId, 99)).toBeNull();
    });
  });

  describe('clear', () => {
    it('apaga todos os itens do usuário', async () => {
      await cartService.clear(userId);

      expect(cartItemRepository.delete).toHaveBeenCalledWith({
        user_id: userId,
      });
    });
  });

  describe('count', () => {
    it('soma as quantidades do carrinho do usuário', async () => {
      expect(await cartService.count(userId)).toBe(4);
      expect(cartItemRepository.sum).toHaveBeenCalledWith('quantity', {
        user_id: userId,
      });
    });

    it('carrinho vazio: 0', async () => {
      cartItemRepository.sum.mockResolvedValueOnce(null);
      expect(await cartService.count(userId)).toBe(0);
    });
  });
});
