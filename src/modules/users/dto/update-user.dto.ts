import { ApiProperty, OmitType, PartialType } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';
import { CreateUserDto } from './create-user.dto';

/**
 * Telefone, CPF e e-mail ficam sem o @Unique do cadastro: aqui o valor atual
 * do próprio usuário não é conflito. O UsersService confere contra os outros.
 */
export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, [
    'security_code',
    'phone',
    'tax_id',
    'email',
  ] as const),
) {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(0, 50)
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @Length(0, 50)
  tax_id?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  @Length(0, 150)
  email?: string;
}

/** Campos que só o próprio sistema altera (confirmação de e-mail etc.). */
export type InternalUpdateUser = UpdateUserDto & {
  is_verified?: boolean;
  security_code?: string | null;
  security_code_sent_at?: Date | null;
  security_code_attempts?: number;
  failed_login_attempts?: number;
  locked_until?: Date | null;
};
