import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { decimalTransformer } from '../../../common/helpers/decimal';
import { Address } from '../../address/entities/address.entity';
import { OrderItem } from './order-item.entity';

export enum OrderStatus {
  PENDING = 'pending',
  PAID = 'paid',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELED = 'canceled',
}

// "order" é palavra reservada no SQL.
@Entity({ name: 'orders' })
export class Order {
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
    name: 'status',
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status: OrderStatus;

  @Column({
    name: 'total',
    type: 'decimal',
    precision: 12,
    scale: 2,
    transformer: decimalTransformer,
  })
  total: number;

  /** Endereço de entrega: o do usuário (user.address_id) ao finalizar. */
  @Column({
    name: 'address_id',
    type: 'int',
  })
  address_id: number;

  @ManyToOne(() => Address)
  @JoinColumn({ name: 'address_id' })
  address?: Address;

  @OneToMany(() => OrderItem, (item) => item.order, { cascade: ['insert'] })
  items?: OrderItem[];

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

  constructor(order?: Partial<Order>) {
    this.id = order?.id;
    this.user_id = order?.user_id;
    this.status = order?.status;
    this.total = order?.total;
    this.address_id = order?.address_id;
    this.address = order?.address;
    this.items = order?.items;
    this.created_at = order?.created_at;
    this.updated_at = order?.updated_at;
  }
}
