import { SetMetadata } from '@nestjs/common';

export const OWN_SCOPE_KEY = 'access:own-scope';

/**
 * Rota que qualquer usuário logado pode chamar para os PRÓPRIOS dados.
 * Quem tem a feature da rota recebe `req.user.scope = 'all'` (pode mexer nos dados
 * de outros); os demais recebem `'own'` e o controller restringe ao `req.user.id`.
 */
export const OwnScope = () => SetMetadata(OWN_SCOPE_KEY, true);
