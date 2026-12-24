import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Product } from '../../products/entities/product.entity';

@Entity({ name: 'favorite' })
@Unique('UQ_favorite_user_product', ['user_id', 'product_id'])
export class Favorite {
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
    name: 'created_at',
    type: 'datetime',
  })
  created_at: Date;

  constructor(favorite?: Partial<Favorite>) {
    this.id = favorite?.id;
    this.user_id = favorite?.user_id;
    this.product_id = favorite?.product_id;
    this.product = favorite?.product;
    this.created_at = favorite?.created_at;
  }
}
