import { PATH_METADATA } from '@nestjs/common/constants';
import { DECORATORS } from '@nestjs/swagger/dist/constants';
import { RouteKey, routeKeyOf } from '../common/access/route-key';

export type DiscoveredRoute = RouteKey & { description?: string };

/** Métodos que a coluna `feature.method` aceita. */
const SUPPORTED_METHODS = ['GET', 'POST', 'PATCH', 'DELETE'];

/** Controllers que não passam pelo guard de perfil (login, cadastro...). */
const IGNORED_BASEURLS = ['auth'];

/** Leitura do catálogo: o que o perfil "cliente" recebe. */
export const CATALOG_BASEURLS = [
  'products',
  'categories',
  'companies',
  'sectors',
  'countries',
  'state',
  'cities',
];

/** Toda rota HTTP dos controllers, no formato da tabela `feature`. */
export const discoverRoutes = (
  controllers: (new (...args: never[]) => unknown)[],
): DiscoveredRoute[] =>
  controllers.flatMap((controller) =>
    Object.getOwnPropertyNames(controller.prototype)
      // O construtor é o próprio controller: carrega o PATH do @Controller.
      .filter((name) => name !== 'constructor')
      .map((name) => controller.prototype[name])
      .filter(
        (handler) =>
          typeof handler === 'function' &&
          Reflect.getMetadata(PATH_METADATA, handler) !== undefined,
      )
      .map((handler) => {
        const description = Reflect.getMetadata(
          DECORATORS.API_OPERATION,
          handler,
        )?.description;
        return {
          ...routeKeyOf(controller, handler),
          ...(description && { description }),
        };
      })
      .filter(
        ({ baseurl, method }) =>
          SUPPORTED_METHODS.includes(method) &&
          !IGNORED_BASEURLS.includes(baseurl),
      ),
  );

export const isClientRoute = ({ baseurl, method }: RouteKey): boolean =>
  method === 'GET' && CATALOG_BASEURLS.includes(baseurl);
