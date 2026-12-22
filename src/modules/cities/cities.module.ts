import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthMiddleware } from '../../common/middlewares/auth.middleware';
import { CitiesController } from './cities.controller';
import { CitiesService } from './cities.service';
import { City } from './entities/city.entity';

@Module({
  imports: [TypeOrmModule.forFeature([City])],
  providers: [CitiesService],
  controllers: [CitiesController],
  exports: [TypeOrmModule],
})
export class CitiesModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Leitura do catálogo é pública (vitrine/cadastro); escrita exige token.
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: 'cities', method: RequestMethod.GET },
        { path: 'cities/(.*)', method: RequestMethod.GET },
      )
      .forRoutes(CitiesController);
  }
}
