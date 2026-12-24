import { AsyncLocalStorage } from 'async_hooks';
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Request } from 'express';
import { Observable } from 'rxjs';

type RequestContext = { method: string; params: Record<string, string> };

/**
 * Método e parâmetros da rota da requisição atual, para quem não recebe o
 * `Request` (ex.: validators do class-validator, que rodam dentro do pipe).
 */
export const requestContext = new AsyncLocalStorage<RequestContext>();

/** Id do registro sendo editado (`PATCH`/`PUT .../:id`), se houver. */
export const editedRecordId = (): number | undefined => {
  const context = requestContext.getStore();
  if (!context || !['PATCH', 'PUT'].includes(context.method)) return;
  const id = Number(context.params.id);
  return Number.isInteger(id) ? id : undefined;
};

/**
 * Interceptors rodam antes dos pipes: abrir o contexto aqui faz a validação
 * do corpo enxergar a rota. A inscrição acontece dentro do `run` para o
 * contexto acompanhar o pipe e o handler.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();

    const request = context.switchToHttp().getRequest<Request>();
    const store = { method: request.method, params: request.params ?? {} };

    return new Observable((subscriber) =>
      requestContext.run(store, () => next.handle().subscribe(subscriber)),
    );
  }
}
