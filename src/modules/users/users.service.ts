import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GenericCreateResponse } from '../../common/interfaces/generic-response';
import { hashPassword } from '../../common/helpers/crypto';
import { CLIENT_PROFILE } from '../../common/access/profiles';
import { Profile } from '../profiles/entities/profile.entity';
import { User } from './entities/user.entity';
import { ParamsUserDto } from './dto/find-user-dto';
import { CreateUserDto } from './dto/create-user.dto';
import { InternalUpdateUser } from './dto/update-user.dto';

/** Colunas que nunca saem pela listagem, mesmo se pedidas no `select`. */
const SECRET_COLUMNS = ['password', 'security_code'];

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
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.security_code'])
      .where('user.email = :email', { email })
      .getOne();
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

  async update(id: number, updateUserDto: InternalUpdateUser): Promise<void> {
    const data = {
      ...updateUserDto,
      ...(updateUserDto.password && {
        password: await hashPassword(updateUserDto.password),
      }),
      updated_at: new Date(),
    };

    const response = await this.userRepository.update({ id }, data);
    if (response?.affected === 0) return null;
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
