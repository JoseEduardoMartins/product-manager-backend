import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { fromCents, toCents } from '../../common/helpers/decimal';
import { GenericCreateResponse } from '../../common/interfaces/generic-response';
import { Product } from '../products/entities/product.entity';
import { CartItem } from './entities/cart-item.entity';
import { AddCartItemDto, MAX_CART_QUANTITY } from './dto/add-cart-item.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';

export type CartView = { items: CartItem[]; total: number };

export const isProductAvailable = (product?: Product | null): boolean =>
  !!product && product.is_active && !product.is_deleted;

export const cartTotal = (items: Pick<CartItem, 'quantity' | 'unit_price'>[]) =>
  fromCents(
    items.reduce(
      (sum, { quantity, unit_price }) => sum + quantity * toCents(unit_price),
      0,
    ),
  );

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItem)
    private cartItemRepository: Repository<CartItem>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
  ) {}

  async find(userId: number): Promise<CartView> {
    const items = await this.cartItemRepository.find({
      where: { user_id: userId },
      relations: { product: true },
      order: { id: 'ASC' },
    });
    return { items, total: cartTotal(items) };
  }

  /** Soma das quantidades: o número do ícone do carrinho. */
  async count(userId: number): Promise<number> {
    return (
      (await this.cartItemRepository.sum('quantity', { user_id: userId })) ?? 0
    );
  }

  /** Coloca o produto no carrinho; se já estiver, soma a quantidade. */
  async add(
    userId: number,
    { product_id, quantity }: AddCartItemDto,
  ): Promise<GenericCreateResponse> {
    const product = await this.findAvailableProduct(product_id);
    const now = new Date();

    const existing = await this.cartItemRepository.findOne({
      where: { user_id: userId, product_id },
    });

    if (existing) {
      const total = existing.quantity + quantity;
      if (total > MAX_CART_QUANTITY)
        throw new BadRequestException(
          `Maximum quantity per product is ${MAX_CART_QUANTITY}`,
        );

      await this.cartItemRepository.update(
        { id: existing.id, user_id: userId },
        { quantity: total, unit_price: product.price, updated_at: now },
      );
      return { id: existing.id };
    }

    const item = this.cartItemRepository.create({
      user_id: userId,
      product_id,
      quantity,
      unit_price: product.price,
      created_at: now,
      updated_at: now,
    });
    const response = await this.cartItemRepository.save(item);
    return { id: response.id };
  }

  async update(
    userId: number,
    id: number,
    { quantity }: UpdateCartItemDto,
  ): Promise<void> {
    const item = await this.cartItemRepository.findOne({
      where: { id, user_id: userId },
    });
    if (!item) return null;

    const product = await this.findAvailableProduct(item.product_id);
    await this.cartItemRepository.update(
      { id, user_id: userId },
      { quantity, unit_price: product.price, updated_at: new Date() },
    );
  }

  async remove(userId: number, id: number): Promise<void> {
    const response = await this.cartItemRepository.delete({
      id,
      user_id: userId,
    });
    if (response?.affected === 0) return null;
  }

  async clear(userId: number): Promise<void> {
    await this.cartItemRepository.delete({ user_id: userId });
  }

  private async findAvailableProduct(id: number): Promise<Product> {
    const product = await this.productRepository.findOne({ where: { id } });
    if (!isProductAvailable(product))
      throw new BadRequestException('Product is not available');
    return product;
  }
}
