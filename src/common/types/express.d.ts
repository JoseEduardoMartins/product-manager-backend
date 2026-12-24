import 'express';

declare module 'express' {
  interface Request {
    user?: {
      id: number;
      email: string;
      /** Versão das sessões gravada no token (`ver`); token antigo = 0. */
      tokenVersion?: number;
      /** Nome do perfil de acesso, preenchido pelo PermissionsGuard. */
      profile?: string;
      /** 'all' = tem a feature da rota; 'own' = só os próprios dados (@OwnScope). */
      scope?: 'all' | 'own';
    };
  }
}
