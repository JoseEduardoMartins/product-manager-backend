import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, Length } from 'class-validator';

/** Reenvio do código de confirmação e pedido de redefinição de senha. */
export class EmailAuthDto {
  @ApiProperty({ required: true })
  @IsEmail()
  @Length(0, 150)
  email: string;
}
