import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { toCents } from '../../common/helpers/decimal';
import { GenericCreateResponse } from '../../common/interfaces/generic-response';
import { cartTotal, isProductAvailable } from '../cart/cart.service';
import { CartItem } from '../cart/entities/cart-item.entity';
import { User } from '../users/entities/user.entity';
import { OrderItem } from './entities/order-item.entity';
import { Order, OrderStatus } from './entities/order.entity';

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(Order)
    private orderRepository: Repository<Order>,
    @InjectRepository(CartItem)
    private cartItemRepository: Repository<CartItem>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private dataSource: DataSource,
  ) {}

  find(userId: number): Promise<Order[]> {
    return this.orderRepository.find({
      where: { user_id: userId },
      relations: { items: true, address: true },
      order: { id: 'DESC', items: { id: 'ASC' } },
    });
  }

  findOne(userId: number, id: number): Promise<Order | null> {
    return this.orderRepository.findOne({
      where: { id, user_id: userId },
      relations: { items: true, address: true },
      order: { items: { id: 'ASC' } },
    });
  }

  /**
   * Cancela o pedido do usuário enquanto ainda está aguardando pagamento.
   * `null` quando o pedido não existe ou é de outro usuário (404).
   */
  async cancel(userId: number, id: number): Promise<void> {
    const order = await this.orderRepository.findOne({
      select: ['id', 'status'],
      where: { id, user_id: userId },
    });
    if (!order) return null;

    if (order.status !== OrderStatus.PENDING)
      throw new ConflictException('Only pending orders can be canceled');

    // O status vai no WHERE: se mudou desde a leitura, nada é gravado.
    const { affected } = await this.orderRepository.update(
      { id, user_id: userId, status: OrderStatus.PENDING },
      { status: OrderStatus.CANCELED, updated_at: new Date() },
    );
    if (!affected)
      throw new ConflictException('Only pending orders can be canceled');
  }

  /** Finaliza o carrinho do usuário: cria o pedido e esvazia o carrinho. */
  async create(userId: number): Promise<GenericCreateResponse> {
    const user = await this.userRepository.findOne({
      select: ['id', 'address_id'],
      where: { id: userId },
    });
    if (!user?.address_id)
      throw new BadRequestException('Delivery address is required');

    const items = await this.cartItemRepository.find({
      where: { user_id: userId },
      relations: { product: true },
      order: { id: 'ASC' },
    });
    if (!items.length) throw new BadRequestException('Cart is empty');

    if (items.some(({ product }) => !isProductAvailable(product)))
      throw new BadRequestException(
        'Some products in your cart are no longer available',
      );

    // Preço mudou desde que entrou no carrinho: atualiza e pede revisão,
    // para o cliente nunca pagar um total diferente do que viu.
    const changed = items.filter(
      ({ unit_price, product }) =>
        toCents(unit_price) !== toCents(product.price),
    );
    if (changed.length) {
      await Promise.all(
        changed.map(({ id, product }) =>
          this.cartItemRepository.update(
            { id, user_id: userId },
            { unit_price: product.price, updated_at: new Date() },
          ),
        ),
      );
      throw new ConflictException('Cart prices have changed, review your cart');
    }

    const now = new Date();
    const order = new Order({
      user_id: userId,
      status: OrderStatus.PENDING,
      total: cartTotal(items),
      address_id: user.address_id,
      created_at: now,
      updated_at: now,
      items: items.map(
        ({ product_id, quantity, unit_price, product }) =>
          new OrderItem({
            product_id,
            product_name: product.name,
            quantity,
            unit_price,
          }),
      ),
    });

    return this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(Order, order);
      // Só os itens que viraram pedido: algo colocado no meio do caminho fica.
      await manager.delete(CartItem, {
        id: In(items.map(({ id }) => id)),
        user_id: userId,
      });
      return { id: saved.id };
    });
  }
}
