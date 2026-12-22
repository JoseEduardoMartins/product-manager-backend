import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthMiddleware } from '../../common/middlewares/auth.middleware';
import { Category } from './entities/category.entity';
import { CategoriesController } from './categories.controller';
import { CategoriesService } from './categories.service';

@Module({
  imports: [TypeOrmModule.forFeature([Category])],
  providers: [CategoriesService],
  controllers: [CategoriesController],
  exports: [TypeOrmModule],
})
export class CategoriesModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Leitura do catálogo é pública (vitrine/cadastro); escrita exige token.
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: 'categories', method: RequestMethod.GET },
        { path: 'categories/(.*)', method: RequestMethod.GET },
      )
      .forRoutes(CategoriesController);
  }
}
