import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Profile } from '../../profiles/entities/profile.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn({
    name: 'id',
    type: 'int',
  })
  id: number;

  @Column({
    name: 'name',
    type: 'varchar',
    length: 300,
  })
  name: string;

  @Column({
    name: 'birthdate',
    type: 'date',
  })
  birthdate: Date;

  @Column({
    name: 'phone',
    type: 'varchar',
    length: 50,
  })
  phone: string;

  @Column({
    name: 'tax_id',
    type: 'varchar',
    length: 50,
  })
  tax_id: string;

  @Column({
    name: 'email',
    type: 'varchar',
    length: 150,
    unique: true,
  })
  email: string;

  @Column({
    name: 'password',
    type: 'varchar',
    length: 300,
    select: false,
  })
  password: string;

  @Column({
    name: 'photo',
    type: 'varchar',
    length: 300,
    nullable: true,
  })
  photo?: string;

  @Column({
    name: 'security_code',
    type: 'varchar',
    length: 6,
    nullable: true,
    select: false,
  })
  security_code?: string;

  /** Quando o código atual foi enviado: vale por 30 min e limita reenvios. */
  @Column({
    name: 'security_code_sent_at',
    type: 'datetime',
    nullable: true,
    select: false,
  })
  security_code_sent_at?: Date | null;

  /** Tentativas gastas com o código atual (zera a cada código novo). */
  @Column({
    name: 'security_code_attempts',
    type: 'int',
    default: 0,
    select: false,
  })
  security_code_attempts?: number;

  /** Senhas erradas seguidas desde o último login certo (ou bloqueio). */
  @Column({
    name: 'failed_login_attempts',
    type: 'int',
    default: 0,
    select: false,
  })
  failed_login_attempts?: number;

  /** Até quando o login está bloqueado por senhas erradas. */
  @Column({
    name: 'locked_until',
    type: 'datetime',
    nullable: true,
    select: false,
  })
  locked_until?: Date | null;

  /**
   * Versão das sessões: vai no token e sobe ao trocar a senha ou sair de todos
   * os aparelhos. Token com versão antiga deixa de valer.
   */
  @Column({
    name: 'token_version',
    type: 'int',
    default: 0,
    select: false,
  })
  token_version?: number;

  @Column({
    name: 'is_active',
    type: 'boolean',
    default: true,
  })
  is_active: boolean;

  @Column({
    name: 'is_verified',
    type: 'boolean',
    default: false,
  })
  is_verified: boolean;

  @Column({
    name: 'is_deleted',
    type: 'boolean',
    default: false,
  })
  is_deleted: boolean;

  @Column({
    name: 'created_at',
    type: 'datetime',
    nullable: true,
  })
  created_at?: Date;

  @Column({
    name: 'updated_at',
    type: 'datetime',
    nullable: true,
  })
  updated_at?: Date;

  @Column({
    name: 'deleted_at',
    type: 'datetime',
    nullable: true,
  })
  deleted_at?: Date;

  @Column({
    name: 'address_id',
    type: 'int',
    nullable: true,
  })
  address_id?: number;

  @Column({
    name: 'profile_id',
    type: 'int',
    nullable: true,
  })
  profile_id?: number;

  /** Perfil de acesso: as features ativas dele decidem as rotas liberadas. */
  @ManyToOne(() => Profile, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'profile_id' })
  profile?: Profile;

  constructor(user?: Partial<User>) {
    this.id = user?.id;
    this.name = user?.name;
    this.birthdate = user?.birthdate;
    this.phone = user?.phone;
    this.tax_id = user?.tax_id;
    this.email = user?.email;
    this.password = user?.password;
    this.security_code = user?.security_code;
    this.security_code_sent_at = user?.security_code_sent_at;
    this.security_code_attempts = user?.security_code_attempts;
    this.failed_login_attempts = user?.failed_login_attempts;
    this.locked_until = user?.locked_until;
    this.token_version = user?.token_version;
    this.address_id = user?.address_id;
    this.profile_id = user?.profile_id;
  }
}
