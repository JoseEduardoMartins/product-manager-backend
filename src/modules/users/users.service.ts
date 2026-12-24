import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { GenericCreateResponse } from '../../common/interfaces/generic-response';
import { hashPassword } from '../../common/helpers/crypto';
import { CLIENT_PROFILE } from '../../common/access/profiles';
import { Profile } from '../profiles/entities/profile.entity';
import { User } from './entities/user.entity';
import { ParamsUserDto } from './dto/find-user-dto';
import { CreateUserDto } from './dto/create-user.dto';
import { InternalUpdateUser } from './dto/update-user.dto';

/** Colunas que nunca saem pela listagem, mesmo se pedidas no `select`. */
/** Colunas que não podem repetir entre contas. */
const UNIQUE_COLUMNS = ['phone', 'tax_id', 'email'] as const;

const SECRET_COLUMNS = [
  'password',
  'security_code',
  'security_code_sent_at',
  'security_code_attempts',
  'failed_login_attempts',
  'locked_until',
  'token_version',
];

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Profile)
    private profileRepository: Repository<Profile>,
  ) {}

  find(paramsUserDto?: ParamsUserDto): Promise<User[]> {
    const select = Array.isArray(paramsUserDto?.select)
      ? (paramsUserDto.select as string[]).filter(
          (column) => !SECRET_COLUMNS.includes(column),
        )
      : paramsUserDto?.select;

    return this.userRepository.find({
      ...paramsUserDto,
      select,
    } as ParamsUserDto);
  }

  findOne(id: number): Promise<User> {
    return this.userRepository.findOne({
      where: { id },
      relations: { profile: true },
    });
  }

  /** Perfil de quem se cadastra sozinho (ou é criado sem perfil): "cliente". */
  private async defaultProfileId(): Promise<number | undefined> {
    const profile = await this.profileRepository.findOne({
      select: ['id'],
      where: { name: CLIENT_PROFILE },
    });
    return profile?.id;
  }

  /** Usuário com senha e código de confirmação, só para o fluxo de autenticação. */
  findByEmailWithSecrets(email: string): Promise<User | null> {
    return this.withSecrets().where('user.email = :email', { email }).getOne();
  }

  /** Igual ao de cima, pelo id (ex.: troca de senha de quem está logado). */
  findByIdWithSecrets(id: number): Promise<User | null> {
    return this.withSecrets().where('user.id = :id', { id }).getOne();
  }

  private withSecrets() {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect([
        'user.password',
        'user.security_code',
        'user.security_code_sent_at',
        'user.security_code_attempts',
        'user.failed_login_attempts',
        'user.locked_until',
        'user.token_version',
      ]);
  }

  /**
   * Gasta uma tentativa do código atual, de forma atômica: `false` quando
   * já não sobra nenhuma (requisições em paralelo não passam do limite).
   */
  async consumeCodeAttempt(id: number, max: number): Promise<boolean> {
    const { affected } = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ security_code_attempts: () => 'security_code_attempts + 1' })
      .where('id = :id', { id })
      .andWhere('security_code_attempts < :max', { max })
      .execute();
    return affected > 0;
  }

  /**
   * Conta uma senha errada; ao chegar em `max` bloqueia até `lockUntil` e zera
   * o contador. Os dois UPDATEs são atômicos: logins em paralelo não escapam.
   * Devolve `true` quando esta tentativa bloqueou a conta.
   */
  async registerFailedLogin(
    id: number,
    max: number,
    lockUntil: Date,
  ): Promise<boolean> {
    await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ failed_login_attempts: () => 'failed_login_attempts + 1' })
      .where('id = :id', { id })
      .execute();

    const { affected } = await this.userRepository
      .createQueryBuilder()
      .update(User)
      .set({ failed_login_attempts: 0, locked_until: lockUntil })
      .where('id = :id', { id })
      .andWhere('failed_login_attempts >= :max', { max })
      .execute();

    return affected > 0;
  }

  async create(createUserDto: CreateUserDto): Promise<GenericCreateResponse> {
    const data = {
      ...createUserDto,
      password: await hashPassword(createUserDto.password),
      profile_id: createUserDto.profile_id ?? (await this.defaultProfileId()),
      is_active: true,
      is_verified: false,
      is_deleted: false,
      created_at: new Date(),
      updated_at: new Date(),
    };

    const user = this.userRepository.create(data);
    const response = await this.userRepository.save(user);
    return { id: response.id };
  }

  /**
   * Senha nova derruba as sessões abertas (sobe `token_version`). Só o rehash
   * da mesma senha (md5 → bcrypt no login) passa `keepSessions`.
   */
  async update(
    id: number,
    updateUserDto: InternalUpdateUser,
    { keepSessions = false } = {},
  ): Promise<void> {
    await this.assertUniqueForOthers(id, updateUserDto);

    const data = {
      ...updateUserDto,
      ...(updateUserDto.password && {
        password: await hashPassword(updateUserDto.password),
        ...(!keepSessions && { token_version: () => 'token_version + 1' }),
      }),
      updated_at: new Date(),
    };

    const response = await this.userRepository.update({ id }, data);
    if (response?.affected === 0) return null;
  }

  /** Telefone/CPF/e-mail já usado por OUTRA conta: 400 (o próprio não conta). */
  private async assertUniqueForOthers(
    id: number,
    data: InternalUpdateUser,
  ): Promise<void> {
    for (const column of UNIQUE_COLUMNS) {
      const value = data[column];
      if (value === undefined || value === null) continue;

      const taken = await this.userRepository.findOne({
        select: ['id'],
        where: { [column]: value, id: Not(id) },
      });
      if (taken) throw new BadRequestException([`${value} já está em uso.`]);
    }
  }

  /** Derruba todas as sessões abertas da conta ("sair de todos os aparelhos"). */
  async revokeSessions(id: number): Promise<void> {
    await this.userRepository.increment({ id }, 'token_version', 1);
  }

  /** Versão atual das sessões, para assinar um token novo. */
  async tokenVersionOf(id: number): Promise<number> {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .select(['user.id', 'user.token_version'])
      .where('user.id = :id', { id })
      .getOne();
    return user?.token_version ?? 0;
  }

  async remove(id: number): Promise<void> {
    const data = {
      is_active: false,
      is_deleted: true,
      deleted_at: new Date(),
    };

    const response = await this.userRepository.update({ id }, data);
    if (response?.affected === 0) return null;
  }
}
