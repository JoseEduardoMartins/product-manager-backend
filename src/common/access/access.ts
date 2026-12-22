import { Request } from 'express';

/** true quando o perfil tem a feature da rota (admin), não só acesso aos próprios dados. */
export const canManageOthers = (request: Request): boolean =>
  request.user?.scope === 'all';
