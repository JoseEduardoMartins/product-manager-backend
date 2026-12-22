import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DiscoveryService } from '@nestjs/core';
import { DataSource, IsNull, Repository } from 'typeorm';
import { ADMIN_PROFILE, CLIENT_PROFILE } from '../common/access/profiles';
import { featureNameOf } from '../common/access/route-key';
import { hashPassword } from '../common/helpers/crypto';
import { Feature } from '../modules/features/entities/feature.entity';
import { Profile } from '../modules/profiles/entities/profile.entity';
import { User } from '../modules/users/entities/user.entity';
import { DiscoveredRoute, discoverRoutes, isClientRoute } from './routes';

const DEFAULT_ADMIN_EMAIL = 'admin@productmanager.com';
const DEFAULT_ADMIN_PASSWORD = 'admin12345';

/**
 * Idempotente: pode rodar de novo a cada rota nova. Cria o que falta e
 * nunca remove features de perfis (o que o admin ligou na mão fica).
 */
@Injectable()
export class SeedService {
  private readonly logger = new Logger(SeedService.name);
  private readonly features: Repository<Feature>;
  private readonly profiles: Repository<Profile>;
  private readonly users: Repository<User>;

  constructor(
    private readonly discovery: DiscoveryService,
    private readonly config: ConfigService,
    dataSource: DataSource,
  ) {
    this.features = dataSource.getRepository(Feature);
    this.profiles = dataSource.getRepository(Profile);
    this.users = dataSource.getRepository(User);
  }

  async run(): Promise<void> {
    const routes = discoverRoutes(
      this.discovery
        .getControllers()
        .map(({ metatype }) => metatype as new () => unknown)
        .filter(Boolean),
    );

    const features = await this.upsertFeatures(routes);
    const admin = await this.grant(ADMIN_PROFILE, features);
    const client = await this.grant(
      CLIENT_PROFILE,
      features.filter(isClientRoute),
    );

    const { affected } = await this.users.update(
      { profile_id: IsNull() },
      { profile_id: client.id },
    );
    if (affected)
      this.logger.log(`${affected} usuário(s) sem perfil viraram "cliente"`);

    await this.ensureAdminUser(admin);
  }

  private async upsertFeatures(routes: DiscoveredRoute[]): Promise<Feature[]> {
    const result: Feature[] = [];
    let created = 0;

    for (const route of routes) {
      const name = featureNameOf(route);
      const existing = await this.features.findOne({ where: { name } });

      if (existing) {
        result.push(existing);
        continue;
      }

      result.push(
        await this.features.save(
          this.features.create({
            ...route,
            name,
            is_active: true,
            created_at: new Date(),
            updated_at: new Date(),
          }),
        ),
      );
      created++;
    }

    this.logger.log(`${routes.length} rotas, ${created} feature(s) nova(s)`);
    return result;
  }

  /** Cria o perfil se faltar e acrescenta as features que ele ainda não tem. */
  private async grant(name: string, features: Feature[]): Promise<Profile> {
    const profile =
      (await this.profiles.findOne({
        where: { name },
        relations: { features: true },
      })) ?? this.profiles.create({ name, is_active: true, features: [] });

    const current = new Set((profile.features ?? []).map(({ id }) => id));
    const missing = features.filter(({ id }) => !current.has(id));

    profile.features = [...(profile.features ?? []), ...missing];
    const saved = await this.profiles.save(profile);

    this.logger.log(
      `Perfil "${name}": ${profile.features.length} feature(s), ${missing.length} nova(s)`,
    );
    return saved;
  }

  private async ensureAdminUser(admin: Profile): Promise<void> {
    const email =
      this.config.get<string>('SEED_ADMIN_EMAIL') ?? DEFAULT_ADMIN_EMAIL;
    const password =
      this.config.get<string>('SEED_ADMIN_PASSWORD') ?? DEFAULT_ADMIN_PASSWORD;

    const existing = await this.users.findOne({ where: { email } });

    if (existing) {
      await this.users.update(existing.id, { profile_id: admin.id });
      this.logger.log(`Usuário ${email} já existe: perfil "admin" garantido`);
      return;
    }

    await this.users.save(
      this.users.create({
        name: 'Administrador',
        email,
        password: await hashPassword(password),
        // String 'YYYY-MM-DD' como nos DTOs: um Date viraria 31/12 em UTC-3.
        birthdate: '1990-01-01' as unknown as Date,
        phone: '-',
        tax_id: '-',
        profile_id: admin.id,
        is_active: true,
        is_verified: true,
        is_deleted: false,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );

    this.logger.log(`Usuário admin criado: ${email}`);
    if (password === DEFAULT_ADMIN_PASSWORD)
      this.logger.warn(
        'Senha padrão do admin em uso: defina SEED_ADMIN_PASSWORD fora do ambiente local',
      );
  }
}
