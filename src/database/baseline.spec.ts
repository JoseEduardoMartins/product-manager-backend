import { DataSource } from 'typeorm';
import { baseline } from './baseline';

const build = ({ hasTable = true, done = [] as unknown[] } = {}) => {
  const runner = {
    hasTable: jest.fn().mockResolvedValue(hasTable),
    query: jest.fn(async (sql: string) =>
      sql.startsWith('SELECT') ? done : undefined,
    ),
    release: jest.fn(),
  };
  const dataSource = {
    migrations: [
      { name: 'AddThing1798200000000' },
      { name: 'InitialSchema1798110460703' },
    ],
    createQueryRunner: () => runner,
  } as unknown as DataSource;
  return { runner, dataSource };
};

describe('migration:baseline', () => {
  it('banco criado pelo synchronize: marca só a migration inicial', async () => {
    const { runner, dataSource } = build();

    const result = await baseline(dataSource);

    expect(result).toEqual({
      message: 'InitialSchema1798110460703 marcada como aplicada.',
      hasSchema: true,
    });
    expect(runner.query).toHaveBeenCalledWith(
      'INSERT INTO `migrations` (`timestamp`, `name`) VALUES (?, ?)',
      [1798110460703, 'InitialSchema1798110460703'],
    );
    expect(runner.release).toHaveBeenCalled();
  });

  it('rodar de novo não duplica', async () => {
    const { runner, dataSource } = build({ done: [{ 1: 1 }] });

    const result = await baseline(dataSource);

    expect(result.message).toBe(
      'InitialSchema1798110460703 já estava marcada.',
    );
    expect(runner.query).not.toHaveBeenCalledWith(
      expect.stringContaining('INSERT'),
      expect.anything(),
    );
  });

  it('banco vazio: não marca nada (as migrations criam tudo)', async () => {
    const { runner, dataSource } = build({ hasTable: false });

    const result = await baseline(dataSource);

    expect(result.hasSchema).toBe(false);
    expect(runner.query).not.toHaveBeenCalled();
    expect(runner.release).toHaveBeenCalled();
  });
});
