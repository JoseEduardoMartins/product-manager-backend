import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { User } from '../users/entities/user.entity';
import { UsersService } from '../users/users.service';
import { Address } from '../address/entities/address.entity';
import { Profile } from '../profiles/entities/profile.entity';
import { AddressService } from '../address/address.service';
import { MailService } from '../mail/mail.service';
import { SecurityCodeService } from './security-code.service';
import { AuthThrottlerModule } from './auth-throttle';
import { AuthMiddleware } from '../../common/middlewares/auth.middleware';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Address, Profile]),
    AuthThrottlerModule,
    JwtModule.registerAsync({
      global: true,
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('app.jwtSecret'),
        signOptions: {
          expiresIn: configService.get<string>('app.jwtExpiresIn'),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [UsersService, AddressService, MailService, SecurityCodeService],
  exports: [TypeOrmModule],
})
export class AuthModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply(AuthMiddleware)
      .forRoutes(
        { path: 'auth/me', method: RequestMethod.GET },
        { path: 'auth/change-password', method: RequestMethod.POST },
        { path: 'auth/logout-all', method: RequestMethod.POST },
      );
  }
}
