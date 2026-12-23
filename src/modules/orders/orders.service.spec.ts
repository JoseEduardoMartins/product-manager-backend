import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import { CartItem } from '../cart/entities/cart-item.entity';
import { Product } from '../products/entities/product.entity';
import { User } from '../users/entities/user.entity';
import { Order, OrderStatus } from './entities/order.entity';
import { OrdersService } from './orders.service';

const userId = 1;

const product = (data: Partial<Product>) =>
  new Product({ is_active: true, is_deleted: false, ...data });

const cartItems = () => [
  new CartItem({
    id: 1,
    user_id: userId,
    product_id: 10,
    quantity: 2,
    unit_price: 19.9,
    product: product({ id: 10, name: 'Camiseta', price: 19.9 }),
  }),
  new CartItem({
    id: 2,
    user_id: userId,
    product_id: 11,
    quantity: 1,
    unit_price: 0.3,
    product: product({ id: 11, name: 'Adesivo', price: 0.3 }),
  }),
];

describe('OrdersService', () => {
  let ordersService: OrdersService;
  let orderRepository: {
    find: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let cartItemRepository: { find: jest.Mock; update: jest.Mock };
  let userRepository: { findOne: jest.Mock };
  let manager: { save: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    manager = {
      save: jest.fn((_entity, order) => Promise.resolve({ ...order, id: 42 })),
      delete: jest.fn().mockResolvedValue({ affected: 2 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrdersService,
        {
          provide: getRepositoryToken(Order),
          useValue: {
            find: jest.fn().mockResolvedValue([]),
            findOne: jest.fn().mockResolvedValue(null),
            update: jest.fn().mockResolvedValue({ affected: 1 }),
          },
        },
        {
          provide: getRepositoryToken(CartItem),
          useValue: {
            find: jest.fn().mockResolvedValue(cartItems()),
            update: jest.fn().mockResolvedValue({ affected: 1 }),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest
              .fn()
              .mockResolvedValue(new User({ id: userId, address_id: 5 })),
          },
        },
        {
          provide: DataSource,
          useValue: { transaction: jest.fn((cb) => cb(manager)) },
        },
      ],
    }).compile();

    ordersService = module.get<OrdersService>(OrdersService);
    orderRepository = module.get(getRepositoryToken(Order));
    cartItemRepository = module.get(getRepositoryToken(CartItem));
    userRepository = module.get(getRepositoryToken(User));
  });

  it('should be defined', () => {
    expect(ordersService).toBeDefined();
  });

  describe('find / findOne', () => {
    it('lista só os pedidos do usuário, com itens e endereço', async () => {
      await ordersService.find(userId);

      expect(orderRepository.find).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: userId },
          relations: { items: true, address: true },
          order: { id: 'DESC', items: { id: 'ASC' } },
        }),
      );
    });

    it('busca o pedido escopado ao usuário', async () => {
      await ordersService.findOne(userId, 3);

      expect(orderRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 3, user_id: userId } }),
      );
    });
  });

  describe('create', () => {
    it('cria o pedido com itens, total e endereço do usuário', async () => {
      const result = await ordersService.create(userId);

      expect(result).toEqual({ id: 42 });
      const [entity, order] = manager.save.mock.calls[0];
      expect(entity).toBe(Order);
      expect(order).toMatchObject({
        user_id: userId,
        status: OrderStatus.PENDING,
        total: 40.1,
        address_id: 5,
        items: [
          {
            product_id: 10,
            product_name: 'Camiseta',
            quantity: 2,
            unit_price: 19.9,
          },
          {
            product_id: 11,
            product_name: 'Adesivo',
            quantity: 1,
            unit_price: 0.3,
          },
        ],
      });
    });

    it('esvazia só os itens que viraram pedido', async () => {
      await ordersService.create(userId);

      expect(manager.delete).toHaveBeenCalledWith(CartItem, {
        id: In([1, 2]),
        user_id: userId,
      });
    });

    it('exige endereço de entrega', async () => {
      userRepository.findOne.mockResolvedValueOnce(
        new User({ id: userId, address_id: null }),
      );

      await expect(ordersService.create(userId)).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('recusa carrinho vazio', async () => {
      cartItemRepository.find.mockResolvedValueOnce([]);

      await expect(ordersService.create(userId)).rejects.toThrow(
        'Cart is empty',
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it.each([
      ['inativo', { is_active: false }],
      ['removido', { is_deleted: true }],
    ])('recusa produto %s', async (_label, change) => {
      const items = cartItems();
      Object.assign(items[1].product, change);
      cartItemRepository.find.mockResolvedValueOnce(items);

      await expect(ordersService.create(userId)).rejects.toThrow(
        BadRequestException,
      );
      expect(manager.save).not.toHaveBeenCalled();
    });

    it('preço mudou: atualiza o carrinho e pede revisão (409)', async () => {
      const items = cartItems();
      items[0].product.price = 24.9;
      cartItemRepository.find.mockResolvedValueOnce(items);

      await expect(ordersService.create(userId)).rejects.toThrow(
        ConflictException,
      );
      expect(cartItemRepository.update).toHaveBeenCalledTimes(1);
      expect(cartItemRepository.update).toHaveBeenCalledWith(
        { id: 1, user_id: userId },
        expect.objectContaining({ unit_price: 24.9 }),
      );
      expect(manager.save).not.toHaveBeenCalled();
    });
  });

  describe('cancel', () => {
    const pending = () =>
      new Order({ id: 3, user_id: userId, status: OrderStatus.PENDING });

    it('pedido inexistente ou de outro usuário: null (404)', async () => {
      expect(await ordersService.cancel(userId, 3)).toBeNull();
      expect(orderRepository.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 3, user_id: userId } }),
      );
      expect(orderRepository.update).not.toHaveBeenCalled();
    });

    it('cancela o pedido pendente do usuário', async () => {
      orderRepository.findOne.mockResolvedValueOnce(pending());

      await ordersService.cancel(userId, 3);

      expect(orderRepository.update).toHaveBeenCalledWith(
        { id: 3, user_id: userId, status: OrderStatus.PENDING },
        { status: OrderStatus.CANCELED, updated_at: expect.any(Date) },
      );
    });

    it.each([
      OrderStatus.PAID,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
      OrderStatus.CANCELED,
    ])('pedido %s não pode ser cancelado (409)', async (status) => {
      orderRepository.findOne.mockResolvedValueOnce(
        new Order({ id: 3, user_id: userId, status }),
      );

      await expect(ordersService.cancel(userId, 3)).rejects.toThrow(
        ConflictException,
      );
      expect(orderRepository.update).not.toHaveBeenCalled();
    });

    it('status mudou entre a leitura e a gravação: 409', async () => {
      orderRepository.findOne.mockResolvedValueOnce(pending());
      orderRepository.update.mockResolvedValueOnce({ affected: 0 });

      await expect(ordersService.cancel(userId, 3)).rejects.toThrow(
        ConflictException,
      );
    });
  });
});
