import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request, Response } from 'express';
import { AuthMiddleware } from './auth.middleware';

describe('AuthMiddleware', () => {
  const jwtService = new JwtService({ secret: 'segredo-de-teste' });
  const middleware = new AuthMiddleware(jwtService);
  const res = {} as Response;

  it('aceita token válido no header e preenche req.user', async () => {
    const token = await jwtService.signAsync({ sub: 5, email: 'a@b.com' });
    const req = { headers: { token }, cookies: {} } as unknown as Request;
    const next = jest.fn();

    await middleware.use(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(req.user).toEqual({ id: 5, email: 'a@b.com' });
  });

  it('aceita Bearer e cookie', async () => {
    const token = await jwtService.signAsync({ sub: 1, email: 'a@b.com' });
    const next = jest.fn();

    await middleware.use(
      { headers: { authorization: `Bearer ${token}` } } as unknown as Request,
      res,
      next,
    );
    await middleware.use(
      { headers: {}, cookies: { token } } as unknown as Request,
      res,
      next,
    );

    expect(next).toHaveBeenCalledTimes(2);
  });

  it('401 sem token', async () => {
    await expect(
      middleware.use({ headers: {}, cookies: {} } as Request, res, jest.fn()),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('401 com token assinado por outro segredo (antes só decodificava)', async () => {
    const forged = await new JwtService({ secret: 'outro' }).signAsync({
      sub: 1,
      email: 'a@b.com',
    });

    await expect(
      middleware.use(
        { headers: { token: forged }, cookies: {} } as unknown as Request,
        res,
        jest.fn(),
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
});
