import { registerAs } from '@nestjs/config';

export default registerAs('database', () => ({
  type: process.env.DATABASE_TYPE || 'mysql',
  host: process.env.DATABASE_HOST || 'localhost',
  port: Number(process.env.DATABASE_PORT) || 3306,
  name: process.env.DATABASE_NAME || 'product_manager',
  username: process.env.DATABASE_USERNAME || 'root',
  userpassword: process.env.DATABASE_USERPASSWORD || 'root',
  // Cria/altera tabelas direto das entidades, sem migration. Só para rascunho
  // local: pode apagar colunas e dados. O schema oficial vem das migrations.
  synchronize: process.env.DATABASE_SYNCHRONIZE === 'true',
  // Roda as migrations pendentes ao subir a API.
  migrationsRun: (process.env.DATABASE_MIGRATIONS_RUN ?? 'true') === 'true',
}));
