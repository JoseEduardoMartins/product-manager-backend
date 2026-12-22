import { Controller, Get, Post } from '@nestjs/common';
import { featureNameOf, routeKeyOf, sameRoute } from './route-key';

@Controller('/products/')
class TestController {
  @Get()
  find() {}

  @Post(':id/images')
  upload() {}
}

describe('route-key', () => {
  it('lê baseurl, route e método do controller/handler', () => {
    expect(routeKeyOf(TestController, TestController.prototype.find)).toEqual({
      baseurl: 'products',
      route: '',
      method: 'GET',
    });
    expect(routeKeyOf(TestController, TestController.prototype.upload)).toEqual(
      { baseurl: 'products', route: ':id/images', method: 'POST' },
    );
  });

  it('compara ignorando barras e caixa do método', () => {
    expect(
      sameRoute(
        { baseurl: '/products', route: '/:id/', method: 'patch' },
        { baseurl: 'products', route: ':id', method: 'PATCH' },
      ),
    ).toBe(true);
    expect(
      sameRoute(
        { baseurl: 'products', route: ':id', method: 'PATCH' },
        { baseurl: 'products', route: '', method: 'PATCH' },
      ),
    ).toBe(false);
  });

  it('gera o nome da feature', () => {
    expect(
      featureNameOf({ baseurl: 'products', route: ':id', method: 'PATCH' }),
    ).toBe('PATCH /products/:id');
    expect(
      featureNameOf({ baseurl: 'products', route: '', method: 'GET' }),
    ).toBe('GET /products');
  });
});
