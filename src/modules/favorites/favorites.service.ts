import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import { GenericCreateResponse } from '../../common/interfaces/generic-response';
import { isProductAvailable } from '../cart/cart.service';
import { Product } from '../products/entities/product.entity';
import { Favorite } from './entities/favorite.entity';

const isDuplicateEntry = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error as QueryFailedError & { driverError?: { code?: string } }).driverError
    ?.code === 'ER_DUP_ENTRY';

@Injectable()
export class FavoritesService {
  constructor(
    @InjectRepository(Favorite)
    private favoriteRepository: Repository<Favorite>,
    @InjectRepository(Product)
    private productRepository: Repository<Product>,
  ) {}

  /** Favoritos com o produto (inclusive os que ficaram indisponíveis). */
  find(userId: number): Promise<Favorite[]> {
    return this.favoriteRepository.find({
      where: { user_id: userId },
      relations: { product: true },
      order: { id: 'DESC' },
    });
  }

  /** Só os ids dos produtos: para marcar o coração na vitrine. */
  async ids(userId: number): Promise<number[]> {
    const favorites = await this.favoriteRepository.find({
      select: ['product_id'],
      where: { user_id: userId },
      order: { id: 'DESC' },
    });
    return favorites.map(({ product_id }) => product_id);
  }

  /** Idempotente: favoritar de novo devolve o mesmo favorito. */
  async add(userId: number, productId: number): Promise<GenericCreateResponse> {
    const existing = await this.findOne(userId, productId);
    if (existing) return { id: existing.id };

    const product = await this.productRepository.findOne({
      where: { id: productId },
    });
    if (!isProductAvailable(product))
      throw new BadRequestException('Product is not available');

    try {
      const saved = await this.favoriteRepository.save(
        new Favorite({
          user_id: userId,
          product_id: productId,
          created_at: new Date(),
        }),
      );
      return { id: saved.id };
    } catch (error) {
      // Dois cliques ao mesmo tempo: a chave única barrou o segundo.
      if (!isDuplicateEntry(error)) throw error;
      const raced = await this.findOne(userId, productId);
      return { id: raced.id };
    }
  }

  async remove(userId: number, productId: number): Promise<void> {
    const response = await this.favoriteRepository.delete({
      user_id: userId,
      product_id: productId,
    });
    if (response?.affected === 0) return null;
  }

  private findOne(userId: number, productId: number) {
    return this.favoriteRepository.findOne({
      where: { user_id: userId, product_id: productId },
    });
  }
}
