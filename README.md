# Product Manager — API

API em NestJS 10 + TypeORM + MySQL para o catálogo de produtos (empresas, categorias,
produtos), usuários e endereços. Documentação Swagger em `http://localhost:3000/api`.

## Rodando localmente

```bash
nvm use                      # Node 16 (.nvmrc)
npm install
cp .env.example .env         # ajuste segredos se quiser
docker compose up -d         # MySQL 8 em localhost:3313
npm run migration:run        # cria as tabelas
npm run seed                 # features, perfis admin/cliente e o usuário admin
npm run start:dev            # API em http://localhost:3000
```

O seed cria o admin `admin@productmanager.com` / `admin12345` (troque com
`SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`). Ele compila o projeto, então rode-o com o
banco no ar e as migrations aplicadas.

## Banco de dados e migrations

O schema vem das migrations em `src/database/migrations`, não mais do `synchronize`.
A conexão fica em `src/database/data-source.ts`, usada pela API e pelo CLI do TypeORM.

- A API roda as migrations pendentes ao subir (`DATABASE_MIGRATIONS_RUN=true`, padrão).
  Para rodar só por fora (num passo de deploy, por exemplo), use `false` e
  `npm run migration:run`.
- `DATABASE_SYNCHRONIZE` agora é `false` por padrão. `true` só para rascunho local: ele
  altera as tabelas direto das entidades e pode apagar colunas com dados.

```bash
npm run migration:show                                    # aplicadas [X] e pendentes [ ]
npm run migration:run                                     # aplica as pendentes
npm run migration:revert                                  # desfaz a última
npm run migration:generate -- src/database/migrations/AddAlgo   # diff entidades × banco
npm run migration:create -- src/database/migrations/AjusteManual # migration vazia
```

Mudou uma entidade? Gere a migration, confira o SQL e commite os dois juntos.

### Banco que já existia (criado pelo `synchronize`)

As tabelas já estão lá, então a migration inicial falharia. Marque-a como aplicada uma vez:

```bash
npm run migration:baseline
```

O comando cria a tabela `migrations`, registra só a `InitialSchema` (sem executar o SQL) e
avisa se o banco tiver diferenças em relação às entidades. Banco vazio não precisa disso:
`migration:run` cria tudo. Rodar de novo não duplica nada.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `APP_PORT` | Porta da API (padrão 3000) |
| `APP_KEY` | Chave antiga do hash md5 — só para migrar senhas no login |
| `FRONTEND_URL` | Origem(ns) liberadas no CORS, separadas por vírgula |
| `TRUST_PROXY` | `trust proxy` do Express. Atrás de proxy/load balancer use `1`, senão o limite por IP conta todos como o IP do proxy. Vazio = desligado |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | Assinatura e validade do token |
| `DATABASE_*` | Conexão MySQL |
| `DATABASE_MIGRATIONS_RUN` | Roda as migrations pendentes ao subir a API (padrão `true`) |
| `DATABASE_SYNCHRONIZE` | Cria/altera tabelas direto das entidades (padrão `false`; só rascunho local) |
| `MAIL_*` | SMTP do e-mail de confirmação de cadastro |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | Usuário admin criado pelo `npm run seed` |

## Autenticação

1. `POST /auth/register` cria o usuário e envia um código de 6 dígitos por e-mail.
2. `POST /auth/confirm` com `email` + `security_code` verifica a conta.
3. `POST /auth/login` devolve `{ token, user }` e grava o cookie httpOnly `token`.
4. Rotas protegidas aceitam o token no header `token`, em `Authorization: Bearer` ou no cookie.
5. `GET /auth/me` devolve o usuário logado; `POST /auth/logout` apaga o cookie.

### Códigos por e-mail (confirmação e senha esquecida)

| Rota | Para quê |
| --- | --- |
| `POST /auth/resend-code` | `{ email }` — novo código de confirmação para conta ainda não confirmada |
| `POST /auth/forgot-password` | `{ email }` — código para redefinir a senha (só conta confirmada e ativa) |
| `POST /auth/reset-password` | `{ email, security_code, password }` — senha nova (8+ caracteres) |

- As duas primeiras respondem `204` sempre, exista o e-mail ou não, para não revelar quem tem conta.
- Um código vale **30 minutos** e **5 tentativas** (contadas de forma atômica no banco); depois
  disso só um código novo resolve. Pedir outro invalida o anterior.
- Entre um envio e outro para o mesmo e-mail é preciso esperar **60 segundos** (o pedido dentro
  do intervalo é ignorado, com a mesma resposta `204`).
- Código errado, vencido ou esgotado: `401 Invalid email or code`. O código do cadastro não
  serve para trocar a senha (a redefinição exige conta confirmada).

### Sessões abertas

| Rota | Para quê |
| --- | --- |
| `POST /auth/change-password` | Logado. `{ current_password, password }` — troca a própria senha e devolve `{ token }` novo (o cookie também é trocado) |
| `POST /auth/logout-all` | Logado. Encerra a sessão em todos os aparelhos, inclusive neste (`204`) |

- O token leva a versão das sessões da conta (`ver`, coluna `token_version`). Trocar ou redefinir
  a senha e o `logout-all` sobem essa versão, e todo token anterior passa a receber
  `401 TOKEN_REVOKED`. Token emitido antes dessa mudança conta como versão 0, então continua
  valendo até a primeira troca de senha.
- Senha atual errada responde `400 Current password is incorrect` (e não `401`, para não deslogar
  quem está na tela). Senha nova igual à atual: `400`.
- O próprio usuário não troca a senha por `PATCH /users/:id` (`400`, porque ali não se pede a
  senha atual). Quem tem a feature da rota (admin) ainda pode definir a senha de outra conta, e
  isso também derruba as sessões dela.

### Limite de tentativas

- **Por conta:** 5 senhas erradas seguidas bloqueiam o login da conta por **15 minutos**
  (`429` com `retry_after` e o header `Retry-After`, em segundos). Durante o bloqueio nem a
  senha certa entra. Login certo zera o contador; redefinir a senha também tira o bloqueio.
- **Por IP, por minuto, em cada rota:** `login` 10, `register` 5, `confirm` e
  `reset-password` e `change-password` 10, `resend-code` e `forgot-password` 5 (`429 Too many
  requests, try again later`). `me`, `logout` e `logout-all` ficam de fora. Os números estão em `src/modules/auth/auth-throttle.ts`.
- A contagem por IP fica na memória do processo: reinicia com a API e, com mais de uma
  instância, cada uma conta a sua parte (para isso seria preciso um storage compartilhado,
  como Redis). Atrás de proxy, configure `TRUST_PROXY`.

Leitura do catálogo (`GET` em products, categories, countries, state, cities) é pública.

## Perfis de acesso

Cada usuário tem um perfil (`user.profile_id`) e cada perfil, uma lista de features. Uma
feature é uma rota: `method` + `baseurl` (caminho do controller) + `route` (caminho do
handler, vazio na raiz), por exemplo `PATCH` + `products` + `:id`.

- Em toda rota autenticada o `PermissionsGuard` (guard global) procura uma feature **ativa**
  do perfil **ativo** do usuário que bata com a rota chamada. Sem ela: `403`
  `{ "permission": "FEATURE_NOT_ALLOWED" }`. Token de conta removida ou desativada: `401`.
- Rotas públicas (sem o `AuthMiddleware`) não passam pela checagem.
- Rotas com `@OwnScope()` (`/auth/me`, `/users/:id`, `/address`, `/cart`, `/orders`) aceitam qualquer logado
  para os **próprios** dados. Quem tem a feature da rota (o admin) mexe nos de qualquer um:
  o guard deixa `req.user.scope` como `'all'` ou `'own'` para o controller decidir.
- Só quem tem a feature de `PATCH /users/:id` altera o `profile_id` de alguém.

| Perfil | O que pode |
| --- | --- |
| `admin` | Todas as rotas: catálogo, perfis, features, usuários e endereços de todos |
| `cliente` | Ler o catálogo (inclusive empresas e setores), a própria conta, os próprios endereços, o próprio carrinho e os próprios pedidos |

`POST /auth/register` (e `POST /users` sem `profile_id`) cria o usuário como `cliente`.
O `npm run seed` gera uma feature para cada rota dos controllers e é idempotente: depois de
criar rotas novas, rode-o de novo para dar ao admin as features novas (ele só acrescenta,
nunca remove o que foi ligado à mão). Usuários sem perfil viram `cliente`.

Rota nova que o cliente deve usar nos próprios dados (ex.: carrinho) leva `@OwnScope()`
(`src/common/access/own-scope.decorator.ts`) e filtra por `req.user.id` quando
`req.user.scope === 'own'`. Para liberar uma rota inteira a outro perfil, ligue a feature
dela ao perfil em `PATCH /profiles/:id`.

## Carrinho e pedidos

Rotas protegidas e sempre do usuário logado, admin inclusive (item ou pedido de outro usuário
responde 404). Levam `@OwnScope()`, então qualquer perfil logado usa o próprio carrinho.

| Rota | Para quê |
| --- | --- |
| `GET /cart` | Itens (com o produto) e total |
| `GET /cart/count` | `{ count }`: soma das quantidades, para o ícone do carrinho |
| `POST /cart/items` | `{ product_id, quantity }` — soma se o produto já estiver no carrinho |
| `PATCH /cart/items/:id` | `{ quantity }` (1 a 99) |
| `DELETE /cart/items/:id` / `DELETE /cart` | Remove um item / esvazia |
| `POST /orders` | Finaliza o carrinho em pedido |
| `GET /orders` / `GET /orders/:id` | Pedidos com itens e endereço |
| `PATCH /orders/:id/cancel` | Cancela o pedido enquanto está `pending` (409 nos demais status) |

O carrinho guarda o preço do momento em que o item entrou; só aceita produto ativo e não
removido. Para finalizar é preciso ter endereço (`user.address_id`, usado como entrega) e
todos os produtos disponíveis. Se algum preço mudou, o carrinho é atualizado e a API responde
409 para o cliente revisar o total antes de finalizar de novo.

## Favoritos

Rotas protegidas e sempre do usuário logado (`@OwnScope()`, qualquer perfil).

| Rota | Para quê |
| --- | --- |
| `GET /favorites` | Favoritos com o produto, mais recentes primeiro (inclui os que ficaram indisponíveis) |
| `GET /favorites/ids` | `{ product_ids }` — para marcar o coração na vitrine |
| `POST /favorites` | `{ product_id }` — só produto ativo; favoritar de novo não duplica |
| `DELETE /favorites/:productId` | Tira dos favoritos (404 se não era favorito) |

## Scripts

```bash
npm test          # testes unitários
npm run seed      # features/perfis/admin (idempotente)
npm run migration:show
npm run lint
npm run build
```
