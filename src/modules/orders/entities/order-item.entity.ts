import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/helpers/decimal';
import { Order } from './order.entity';

@Entity({ name: 'order_item' })
export class OrderItem {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'int',
  })
  id: number;

  @Column({
    name: 'order_id',
    type: 'int',
  })
  order_id: number;

  @ManyToOne(() => Order, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order?: Order;

  @Column({
    name: 'product_id',
    type: 'int',
  })
  product_id: number;

  /** Nome no momento da compra: o pedido não muda se o produto for editado. */
  @Column({
    name: 'product_name',
    type: 'varchar',
    length: 150,
  })
  product_name: string;

  @Column({
    name: 'quantity',
    type: 'int',
  })
  quantity: number;

  @Column({
    name: 'unit_price',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: decimalTransformer,
  })
  unit_price: number;

  constructor(orderItem?: Partial<OrderItem>) {
    this.id = orderItem?.id;
    this.order_id = orderItem?.order_id;
    this.product_id = orderItem?.product_id;
    this.product_name = orderItem?.product_name;
    this.quantity = orderItem?.quantity;
    this.unit_price = orderItem?.unit_price;
  }
}
