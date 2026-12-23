import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';

/** Identifica uma rota do mesmo jeito que a tabela `feature` (baseurl + route + method). */
export type RouteKey = { baseurl: string; route: string; method: string };

const normalize = (path: unknown): string => {
  const value = Array.isArray(path) ? path[0] : path;
  return typeof value === 'string' ? value.replace(/^\/+|\/+$/g, '') : '';
};

export const routeKeyOf = (controller: object, handler: object): RouteKey => ({
  baseurl: normalize(Reflect.getMetadata(PATH_METADATA, controller)),
  route: normalize(Reflect.getMetadata(PATH_METADATA, handler)),
  method: RequestMethod[Reflect.getMetadata(METHOD_METADATA, handler) ?? 0],
});

export const sameRoute = (a: RouteKey, b: RouteKey): boolean =>
  normalize(a.baseurl) === normalize(b.baseurl) &&
  normalize(a.route) === normalize(b.route) &&
  a.method?.toUpperCase() === b.method?.toUpperCase();

/** Nome único da feature de uma rota, ex.: `PATCH /products/:id`. */
export const featureNameOf = ({ baseurl, route, method }: RouteKey): string =>
  `${method} /${[baseurl, route].filter(Boolean).join('/')}`;
