import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from './data-source';

/**
 * `npm run migration:baseline`: para banco que já existia, criado pelo
 * `synchronize`. Marca a migration inicial como aplicada (sem rodar o SQL,
 * porque as tabelas já estão lá). Daí em diante, só `migration:run`.
 */
const timestampOf = (name = ''): number =>
  Number(name.match(/(\d{13})$/)?.[1] ?? Infinity);

type BaselineResult = { message: string; hasSchema: boolean };

export const baseline = async (
  dataSource: DataSource,
): Promise<BaselineResult> => {
  // A mais antiga pelo timestamp do nome (não pela ordem alfabética).
  const [initial] = [...dataSource.migrations].sort(
    (a, b) => timestampOf(a.name) - timestampOf(b.name),
  );
  if (!initial?.name) throw new Error('Nenhuma migration encontrada');

  const runner = dataSource.createQueryRunner();
  try {
    if (!(await runner.hasTable('user')))
      return {
        message: 'Banco vazio: nada a marcar. Rode `npm run migration:run`.',
        hasSchema: false,
      };

    // Mesmo formato da tabela que o TypeORM cria para MySQL.
    await runner.query(
      'CREATE TABLE IF NOT EXISTS `migrations` (`id` int NOT NULL AUTO_INCREMENT, `timestamp` bigint NOT NULL, `name` varchar(255) NOT NULL, PRIMARY KEY (`id`)) ENGINE=InnoDB',
    );

    const done = await runner.query(
      'SELECT 1 FROM `migrations` WHERE `name` = ?',
      [initial.name],
    );
    if (done.length)
      return { message: `${initial.name} já estava marcada.`, hasSchema: true };

    await runner.query(
      'INSERT INTO `migrations` (`timestamp`, `name`) VALUES (?, ?)',
      [timestampOf(initial.name), initial.name],
    );
    return {
      message: `${initial.name} marcada como aplicada.`,
      hasSchema: true,
    };
  } finally {
    await runner.release();
  }
};

/** Diferenças entre o banco e as entidades (0 = igual). */
const pendingSchemaChanges = async (dataSource: DataSource) =>
  (await dataSource.driver.createSchemaBuilder().log()).upQueries.length;

if (require.main === module) {
  const dataSource = new DataSource({
    ...buildDataSourceOptions(),
    synchronize: false,
    migrationsRun: false,
  });

  dataSource
    .initialize()
    .then(async () => {
      const { message, hasSchema } = await baseline(dataSource);
      console.log(message);
      if (!hasSchema) return;

      const changes = await pendingSchemaChanges(dataSource);
      if (changes)
        console.warn(
          `Atenção: o banco tem ${changes} diferença(s) em relação às entidades. ` +
            'Confira com `npm run migration:generate -- src/database/migrations/Diff`.',
        );
    })
    .catch((error) => {
      console.error(error);
      process.exitCode = 1;
    })
    .finally(() => dataSource.destroy());
}
