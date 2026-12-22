import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { decimalTransformer } from '../../../common/helpers/decimal';
import { Product } from '../../products/entities/product.entity';

@Entity({ name: 'cart_item' })
@Unique('UQ_cart_item_user_product', ['user_id', 'product_id'])
export class CartItem {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'int',
  })
  id: number;

  @Column({
    name: 'user_id',
    type: 'int',
  })
  user_id: number;

  @Column({
    name: 'product_id',
    type: 'int',
  })
  product_id: number;

  @ManyToOne(() => Product, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @Column({
    name: 'quantity',
    type: 'int',
  })
  quantity: number;

  /** Preço do produto no momento em que foi colocado (ou alterado) no carrinho. */
  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  unit_price: number;

  @Column({
    name: 'created_at',
    type: 'datetime',
  })
  created_at: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    nullable: true,
  })
  updated_at?: Date;

  constructor(cartItem?: Partial<CartItem>) {
    this.id = cartItem?.id;
    this.user_id = cartItem?.user_id;
    this.product_id = cartItem?.product_id;
    this.product = cartItem?.product;
    this.quantity = cartItem?.quantity;
    this.unit_price = cartItem?.unit_price;
    this.created_at = cartItem?.created_at;
    this.updated_at = cartItem?.updated_at;
  }
}
