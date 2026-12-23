import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateUserDto } from './create-user.dto';

export class UpdateUserDto extends PartialType(
  OmitType(CreateUserDto, ['security_code'] as const),
) {}

/** Campos que só o próprio sistema altera (confirmação de e-mail etc.). */
export type InternalUpdateUser = UpdateUserDto & {
  is_verified?: boolean;
  security_code?: string | null;
  security_code_sent_at?: Date | null;
  security_code_attempts?: number;
  failed_login_attempts?: number;
  locked_until?: Date | null;
};
