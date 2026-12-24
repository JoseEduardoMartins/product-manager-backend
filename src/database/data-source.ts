import 'dotenv/config';
import { join } from 'path';
import { DataSource, DataSourceOptions } from 'typeorm';
import databaseConfig from '../config/database.config';

type DatabaseConfig = ReturnType<typeof databaseConfig>;

// ts-node (CLI) lê .ts; a API compilada lê .js. Nunca os .d.ts do build.
const EXT = __filename.endsWith('.ts') ? 'ts' : 'js';

/**
 * Conexão usada pela API (TypeOrmModule) e pelo CLI do TypeORM
 * (`npm run migration:*`). Caminhos relativos a este arquivo, então valem
 * tanto em src (ts-node) quanto em dist (node).
 */
export const buildDataSourceOptions = (
  db: DatabaseConfig = databaseConfig(),
): DataSourceOptions => ({
  type: db.type as 'mysql',
  host: db.host,
  port: db.port,
  database: db.name,
  username: db.username,
  password: db.userpassword,
  entities: [join(__dirname, '..', '**', `*.entity.${EXT}`)],
  migrations: [join(__dirname, 'migrations', `*.${EXT}`)],
  migrationsTableName: 'migrations',
  synchronize: db.synchronize,
  migrationsRun: db.migrationsRun,
});

export default new DataSource(buildDataSourceOptions());
