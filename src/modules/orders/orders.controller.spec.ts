import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { OWN_SCOPE_KEY } from '../../common/access/own-scope.decorator';
import { Order } from './entities/order.entity';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

const request = { user: { id: 7, email: 'a@b.com' } } as Request;
const order = new Order({ id: 3, user_id: 7, total: 10 });

describe('OrdersController', () => {
  let ordersController: OrdersController;
  let ordersService: jest.Mocked<OrdersService>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        {
          provide: OrdersService,
          useValue: {
            find: jest.fn().mockResolvedValue([order]),
            findOne: jest.fn().mockResolvedValue(order),
            create: jest.fn().mockResolvedValue({ id: 3 }),
          },
        },
      ],
    }).compile();

    ordersController = module.get<OrdersController>(OrdersController);
    ordersService = module.get(OrdersService);
  });

  it('usa sempre o usuário do token', async () => {
    expect(await ordersController.find(request)).toEqual([order]);
    expect(await ordersController.findOne(3, request)).toEqual(order);
    expect(await ordersController.create(request)).toEqual({ id: 3 });

    expect(ordersService.find).toHaveBeenCalledWith(7);
    expect(ordersService.findOne).toHaveBeenCalledWith(7, 3);
    expect(ordersService.create).toHaveBeenCalledWith(7);
  });

  it('404 para pedido inexistente ou de outro usuário', async () => {
    ordersService.findOne.mockResolvedValueOnce(null);

    await expect(ordersController.findOne(3, request)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('qualquer perfil logado usa o próprio (@OwnScope no controller)', () => {
    expect(Reflect.getMetadata(OWN_SCOPE_KEY, OrdersController)).toBe(true);
  });
});
