import { Controller, Delete, Get, Patch, Post, Put } from '@nestjs/common';
import { ApiOperation } from '@nestjs/swagger';
import { discoverRoutes, isClientRoute } from './routes';

@Controller('products')
class ProductsTestController {
  @ApiOperation({ description: 'Listagem de produtos.' })
  @Get()
  find() {}

  @Patch(':id')
  update() {}

  @Put(':id')
  replace() {}

  helper() {}
}

@Controller('users')
class UsersTestController {
  @Post()
  create() {}

  @Delete(':id')
  remove() {}
}

@Controller('auth')
class AuthTestController {
  @Post('login')
  login() {}
}

describe('seed/routes', () => {
  const routes = discoverRoutes([
    ProductsTestController,
    UsersTestController,
    AuthTestController,
  ]);

  it('descobre as rotas dos controllers com descrição do Swagger', () => {
    expect(routes).toEqual([
      {
        baseurl: 'products',
        route: '',
        method: 'GET',
        description: 'Listagem de produtos.',
      },
      { baseurl: 'products', route: ':id', method: 'PATCH' },
      { baseurl: 'users', route: '', method: 'POST' },
      { baseurl: 'users', route: ':id', method: 'DELETE' },
    ]);
  });

  it('ignora métodos fora do enum (PUT), helpers e o controller de auth', () => {
    expect(routes.some(({ method }) => method === 'PUT')).toBe(false);
    expect(routes.some(({ baseurl }) => baseurl === 'auth')).toBe(false);
  });

  it('cliente só recebe leitura do catálogo', () => {
    expect(routes.filter(isClientRoute)).toEqual([
      expect.objectContaining({ baseurl: 'products', method: 'GET' }),
    ]);
  });
});
