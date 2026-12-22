import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthMiddleware } from '../../common/middlewares/auth.middleware';
import { CountriesController } from './countries.controller';
import { CountriesService } from './countries.service';
import { Country } from './entities/country.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Country])],
  providers: [CountriesService],
  controllers: [CountriesController],
  exports: [TypeOrmModule],
})
export class CountriesModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Leitura do catálogo é pública (vitrine/cadastro); escrita exige token.
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: 'countries', method: RequestMethod.GET },
        { path: 'countries/(.*)', method: RequestMethod.GET },
      )
      .forRoutes(CountriesController);
  }
}
