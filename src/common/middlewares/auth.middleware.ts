import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request, Response, NextFunction } from 'express';

type TokenPayload = { sub: number; email: string; ver?: number };

const extractToken = (req: Request): string | undefined => {
  const header = req.headers.token;
  if (typeof header === 'string' && header) return header;

  const authorization = req.headers.authorization;
  if (authorization?.startsWith('Bearer ')) return authorization.slice(7);

  return req.cookies?.token;
};

@Injectable()
export class AuthMiddleware implements NestMiddleware {
  constructor(private jwtService: JwtService) {}

  async use(req: Request, _res: Response, next: NextFunction): Promise<void> {
    const token = extractToken(req);

    if (!token)
      throw new UnauthorizedException({
        message: 'Token must be provided for this request',
        token: 'TOKEN_NOT_PROVIDED',
      });

    let payload: TokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<TokenPayload>(token);
    } catch {
      throw new UnauthorizedException({
        message: 'Invalid or expired token',
        token: 'TOKEN_INVALID',
      });
    }

    req.user = {
      id: Number(payload.sub),
      email: payload.email,
      tokenVersion: Number(payload.ver ?? 0),
    };
    next();
  }
}
