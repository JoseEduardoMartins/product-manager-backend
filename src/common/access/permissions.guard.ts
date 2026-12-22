import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { Repository } from 'typeorm';
import { User } from '../../modules/users/entities/user.entity';
import { OWN_SCOPE_KEY } from './own-scope.decorator';
import { routeKeyOf, sameRoute } from './route-key';

/**
 * Confere o perfil do usuário logado contra a rota chamada (método + caminho).
 * Roda depois do AuthMiddleware: rota sem `req.user` é pública e passa direto.
 */
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    if (!request.user) return true;

    const user = await this.userRepository.findOne({
      where: { id: request.user.id },
      relations: { profile: { features: true } },
    });

    // Token ainda válido de conta removida/desativada não entra mais.
    if (!user || user.is_deleted || !user.is_active)
      throw new UnauthorizedException({
        message: 'User not found or inactive',
        token: 'USER_INACTIVE',
      });

    const route = routeKeyOf(context.getClass(), context.getHandler());
    const profile = user.profile?.is_active ? user.profile : undefined;
    const allowed = (profile?.features ?? []).some(
      (feature) => feature.is_active && sameRoute(feature, route),
    );

    request.user.profile = user.profile?.name;

    if (allowed) {
      request.user.scope = 'all';
      return true;
    }

    const ownScope = this.reflector.getAllAndOverride<boolean>(OWN_SCOPE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (ownScope) {
      request.user.scope = 'own';
      return true;
    }

    throw new ForbiddenException({
      message: 'Seu perfil não tem acesso a esta funcionalidade',
      permission: 'FEATURE_NOT_ALLOWED',
    });
  }
}
