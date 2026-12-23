# Product Manager — API

API em NestJS 10 + TypeORM + MySQL para o catálogo de produtos (empresas, categorias,
produtos), usuários e endereços. Documentação Swagger em `http://localhost:3000/api`.

## Rodando localmente

```bash
nvm use                      # Node 16 (.nvmrc)
npm install
cp .env.example .env         # ajuste segredos se quiser
docker compose up -d         # MySQL 8 em localhost:3313
npm run start:dev            # API em http://localhost:3000
```

Com `DATABASE_SYNCHRONIZE=true` o TypeORM cria as tabelas a partir das entidades.
Em produção use `false` e gerencie o schema por migrations.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `APP_PORT` | Porta da API (padrão 3000) |
| `APP_KEY` | Chave antiga do hash md5 — só para migrar senhas no login |
| `FRONTEND_URL` | Origem(ns) liberadas no CORS, separadas por vírgula |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | Assinatura e validade do token |
| `DATABASE_*` | Conexão MySQL e `DATABASE_SYNCHRONIZE` |
| `MAIL_*` | SMTP do e-mail de confirmação de cadastro |

## Autenticação

1. `POST /auth/register` cria o usuário e envia um código de 6 dígitos por e-mail.
2. `POST /auth/confirm` com `email` + `security_code` verifica a conta.
3. `POST /auth/login` devolve `{ token, user }` e grava o cookie httpOnly `token`.
4. Rotas protegidas aceitam o token no header `token`, em `Authorization: Bearer` ou no cookie.
5. `GET /auth/me` devolve o usuário logado; `POST /auth/logout` apaga o cookie.

Leitura do catálogo (`GET` em products, categories, countries, state, cities) é pública.

## Scripts

```bash
npm test          # testes unitários
npm run lint
npm run build
```
