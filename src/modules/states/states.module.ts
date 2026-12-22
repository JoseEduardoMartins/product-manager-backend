import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthMiddleware } from '../../common/middlewares/auth.middleware';
import { State } from './entities/state.entity';
import { StateController } from './states.controller';
import { StateService } from './states.service';

@Module({
  imports: [TypeOrmModule.forFeature([State])],
  providers: [StateService],
  controllers: [StateController],
  exports: [TypeOrmModule],
})
export class StatesModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Leitura do catálogo é pública (vitrine/cadastro); escrita exige token.
    consumer
      .apply(AuthMiddleware)
      .exclude(
        { path: 'state', method: RequestMethod.GET },
        { path: 'state/(.*)', method: RequestMethod.GET },
      )
      .forRoutes(StateController);
  }
}
